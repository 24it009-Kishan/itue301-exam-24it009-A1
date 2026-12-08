const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

const assert = require('assert');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const { app } = require('../server');
const { seedHubs } = require('../config/seedHubs');
const { hubCache, HUBS_CACHE_KEY } = require('../config/cache');
const Customer = require('../models/Customer');
const Parcel = require('../models/Parcel');

const request = async (baseUrl, endpoint, options = {}) => {
  const start = performance.now();
  const res = await fetch(`${baseUrl}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const elapsedMs = performance.now() - start;
  const data = await res.json();
  return { status: res.status, headers: res.headers, data, elapsedMs };
};

const runTests = async () => {
  if (!process.env.MONGO_URI) {
    console.error('ERROR: Set MONGO_URI in .env before running live MongoDB integration tests.');
    process.exit(1);
  }
  if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = 'swiftparcel_integration_test_secret';
  }

  await mongoose.connect(process.env.MONGO_URI);
  await seedHubs();

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const suffix = Date.now();
  const createdCustomerEmails = [];
  const createdParcelIds = [];

  try {
    console.log('--- Running SwiftParcel Live MongoDB Integration Tests ---');

    // 1. Register Customer A (role escalation attempt must be ignored)
    const emailA = `test_cust_a_${suffix}@example.com`;
    const emailB = `test_cust_b_${suffix}@example.com`;
    const agentEmail = `test_agent_${suffix}@swiftparcel.com`;
    createdCustomerEmails.push(emailA, emailB, agentEmail);

    const regA = await request(baseUrl, '/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Test Customer A',
        email: emailA,
        password: 'password123',
        role: 'agent',
      }),
    });
    assert.strictEqual(regA.status, 201);
    assert.strictEqual(regA.data.customer.role, 'customer');
    assert.strictEqual(regA.data.customer.password, undefined);

    const decodedA = jwt.verify(regA.data.token, process.env.JWT_SECRET);
    assert.strictEqual(decodedA.exp - decodedA.iat, 3600);

    // 2. Duplicate email -> 409
    const dupReg = await request(baseUrl, '/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'Dup', email: emailA, password: 'password123' }),
    });
    assert.strictEqual(dupReg.status, 409);

    // 3. Register Customer B + create Agent user
    const regB = await request(baseUrl, '/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'Test Customer B', email: emailB, password: 'password123' }),
    });
    assert.strictEqual(regB.status, 201);

    const agentHash = await bcrypt.hash('agent123', 10);
    await Customer.create({
      name: 'Test Agent',
      email: agentEmail,
      password: agentHash,
      role: 'agent',
    });
    const loginAgent = await request(baseUrl, '/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: agentEmail, password: 'agent123' }),
    });
    assert.strictEqual(loginAgent.status, 200);
    const agentToken = loginAgent.data.token;
    const tokenA = regA.data.token;
    const tokenB = regB.data.token;

    // 4. Hubs caching: 3 MISS + 3 HIT timings
    const missTimes = [];
    const hitTimes = [];
    for (let i = 0; i < 3; i++) {
      hubCache.del(HUBS_CACHE_KEY);
      const res = await request(baseUrl, '/hubs');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers.get('x-cache'), 'MISS');
      missTimes.push(res.elapsedMs);
    }
    for (let i = 0; i < 3; i++) {
      const res = await request(baseUrl, '/hubs');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers.get('x-cache'), 'HIT');
      hitTimes.push(res.elapsedMs);
    }

    const hubsRes = await request(baseUrl, '/hubs');
    const operationalHub = hubsRes.data.hubs.find((h) => h.isOperational);
    const closedHub = hubsRes.data.hubs.find((h) => !h.isOperational);
    assert.ok(operationalHub && closedHub);

    // 5. Cache invalidation on PATCH /hubs/:id
    const patchHub = await request(baseUrl, `/hubs/${closedHub._id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${agentToken}` },
      body: JSON.stringify({ isOperational: false }),
    });
    assert.strictEqual(patchHub.status, 200);
    const afterInvalidation = await request(baseUrl, '/hubs');
    assert.strictEqual(afterInvalidation.headers.get('x-cache'), 'MISS');

    // 6. Reject booking from non-operational hub
    const closedBook = await request(baseUrl, '/parcels', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        originHubId: closedHub._id,
        destinationCity: 'Mumbai',
        weightKg: 2,
        serviceType: 'standard',
      }),
    });
    assert.strictEqual(closedBook.status, 400);

    // 7. Book parcel & verify server charge calculation + ownership cancel + status sequence
    const bookRes = await request(baseUrl, '/parcels', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        originHubId: operationalHub._id,
        destinationCity: 'Mumbai',
        weightKg: 2.5,
        serviceType: 'express',
        charge: 1,
      }),
    });
    assert.strictEqual(bookRes.status, 201);
    assert.strictEqual(bookRes.data.parcel.charge, 150);
    const parcelId = bookRes.data.parcel._id;
    createdParcelIds.push(parcelId);

    const cancelByB = await request(baseUrl, `/parcels/${parcelId}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.strictEqual(cancelByB.status, 403);

    const skipStatus = await request(baseUrl, `/parcels/${parcelId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${agentToken}` },
      body: JSON.stringify({ status: 'delivered' }),
    });
    assert.strictEqual(skipStatus.status, 400);

    for (const nextStatus of ['in-transit', 'out-for-delivery', 'delivered']) {
      const res = await request(baseUrl, `/parcels/${parcelId}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${agentToken}` },
        body: JSON.stringify({ status: nextStatus }),
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.parcel.status, nextStatus);
    }

    await new Promise((r) => setTimeout(r, 2200));

    const avgMiss = missTimes.reduce((a, b) => a + b, 0) / missTimes.length;
    const avgHit = hitTimes.reduce((a, b) => a + b, 0) / hitTimes.length;
    console.log('=== ALL LIVE MONGODB INTEGRATION TESTS PASSED ===');
    console.log(`Cache MISS (ms): ${missTimes.map((t) => t.toFixed(2)).join(', ')} | Avg: ${avgMiss.toFixed(2)} ms`);
    console.log(`Cache HIT  (ms): ${hitTimes.map((t) => t.toFixed(2)).join(', ')} | Avg: ${avgHit.toFixed(2)} ms`);
  } finally {
    if (createdParcelIds.length > 0) {
      await Parcel.deleteMany({ _id: { $in: createdParcelIds } });
    }
    if (createdCustomerEmails.length > 0) {
      await Customer.deleteMany({ email: { $in: createdCustomerEmails } });
    }
    server.close();
    await mongoose.disconnect();
  }
};

runTests().catch((err) => {
  console.error('INTEGRATION TEST FAILED:', err);
  process.exit(1);
});
