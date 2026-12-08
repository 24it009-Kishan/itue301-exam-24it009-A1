const assert = require('assert');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

process.env.JWT_SECRET = 'swiftparcel_unit_test_secret';

const { app } = require('../server');
const Customer = require('../models/Customer');
const Hub = require('../models/Hub');
const Parcel = require('../models/Parcel');
const { calculateCharge } = require('../utils/chargeCalculator');
const { generateTrackingId } = require('../utils/trackingId');
const { hubCache, HUBS_CACHE_KEY } = require('../config/cache');
const parcelEvents = require('../events/parcelEvents');

const runUnitChecks = async () => {
  console.log('--- Running SwiftParcel Offline Backend Verification ---');

  // 1. Charge calculator checks
  assert.strictEqual(calculateCharge(2.5, 'standard'), 100);
  assert.strictEqual(calculateCharge(2.5, 'express'), 150);
  assert.strictEqual(calculateCharge(1.25, 'express'), 113); // (50 + 25)*1.5 = 112.5 -> 113
  assert.strictEqual(calculateCharge(0.1, 'standard'), 52);

  // 2. Tracking ID uniqueness & format
  const t1 = generateTrackingId();
  const t2 = generateTrackingId();
  assert.ok(t1.startsWith('SP-'));
  assert.notStrictEqual(t1, t2);

  // 3. Mongoose Schema Validations (Customer, Hub, Parcel)
  const validCustomer = new Customer({
    name: 'Kishan',
    email: 'KISHAN@EXAMPLE.COM',
    password: 'hashedpassword123',
  });
  assert.strictEqual(validCustomer.validateSync(), undefined);
  assert.strictEqual(validCustomer.role, 'customer');
  assert.strictEqual(validCustomer.email, 'kishan@example.com');
  assert.strictEqual(Customer.schema.path('password').options.select, false);

  const badHub = new Hub({ name: 'Test Hub', city: 'Surat', pincode: '12345' });
  const badHubErr = badHub.validateSync();
  assert.ok(badHubErr && badHubErr.errors.pincode);

  const goodHub = new Hub({ name: 'Test Hub', city: 'Surat', pincode: '395003' });
  assert.strictEqual(goodHub.validateSync(), undefined);
  assert.strictEqual(goodHub.isOperational, true);

  const badParcel = new Parcel({
    trackingId: 'SP-TEST-1',
    customerId: new mongoose.Types.ObjectId(),
    originHubId: new mongoose.Types.ObjectId(),
    destinationCity: 'Mumbai',
    weightKg: 35,
    serviceType: 'standard',
    charge: 100,
  });
  const badParcelErr = badParcel.validateSync();
  assert.ok(badParcelErr && badParcelErr.errors.weightKg);

  // Verify compound index definition on Parcel schema
  const schemaIndexes = Parcel.schema.indexes();
  assert.ok(
    schemaIndexes.some(([fields]) => fields.customerId === 1 && fields.createdAt === -1),
    'Compound index { customerId: 1, createdAt: -1 } must be defined'
  );

  // 4. bcrypt + JWT (1h expiry, id & role payload)
  const hash = await bcrypt.hash('secret123', 10);
  assert.strictEqual(await bcrypt.compare('secret123', hash), true);
  assert.strictEqual(await bcrypt.compare('wrong', hash), false);
  const token = jwt.sign({ id: '65f000000000000000000001', role: 'customer' }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  assert.strictEqual(decoded.role, 'customer');
  assert.strictEqual(decoded.exp - decoded.iat, 3600);

  // 5. Express app HTTP middleware checks (health, 404, 401, 403, validateParcel 400)
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  try {
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.strictEqual(healthRes.status, 200);

    const notFoundRes = await fetch(`${baseUrl}/does-not-exist`);
    assert.strictEqual(notFoundRes.status, 404);

    const unauthRes = await fetch(`${baseUrl}/parcels/my`);
    assert.strictEqual(unauthRes.status, 401);

    const forbiddenRes = await fetch(`${baseUrl}/parcels/65f000000000000000000001/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: 'in-transit' }),
    });
    assert.strictEqual(forbiddenRes.status, 403);

    const badParcelBodyRes = await fetch(`${baseUrl}/parcels`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        originHubId: 'invalid-id',
        destinationCity: 'A',
        weightKg: 50,
        serviceType: 'drone',
      }),
    });
    assert.strictEqual(badParcelBodyRes.status, 400);
    const badParcelJson = await badParcelBodyRes.json();
    assert.strictEqual(badParcelJson.errors.length, 4);

    // 6. node-cache TTL & invalidation check
    hubCache.set(HUBS_CACHE_KEY, [{ name: 'Sample Hub' }]);
    assert.strictEqual(hubCache.get(HUBS_CACHE_KEY).length, 1);
    hubCache.del(HUBS_CACHE_KEY);
    assert.strictEqual(hubCache.get(HUBS_CACHE_KEY), undefined);

    // 7. EventEmitter async non-blocking 2s notification check
    const logs = [];
    const origLog = console.log;
    console.log = (...args) => {
      logs.push(args.join(' '));
      origLog(...args);
    };

    const emitStart = performance.now();
    parcelEvents.emit('parcel-booked', {
      trackingId: 'SP-20261208-TEST01',
      destinationCity: 'Mumbai',
      customerEmail: 'kishan@example.com',
    });
    const emitElapsed = performance.now() - emitStart;
    assert.ok(emitElapsed < 100, 'Event emission must be non-blocking');
    assert.ok(logs.some((l) => l.includes('[NOTIFY] start')));
    assert.ok(!logs.some((l) => l.includes('[NOTIFY] done')));

    await new Promise((r) => setTimeout(r, 2200));
    console.log = origLog;
    assert.ok(logs.some((l) => l.includes('[NOTIFY] done')));

    console.log('=== ALL OFFLINE BACKEND VERIFICATION CHECKS PASSED ===');
  } finally {
    server.close();
  }
};

runUnitChecks().catch((err) => {
  console.error('UNIT CHECK FAILED:', err);
  process.exit(1);
});
