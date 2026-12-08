const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

const mongoose = require('mongoose');
const Customer = require('../models/Customer');

const email = process.argv[2];

if (!email) {
  console.error('Usage: node scripts/makeAgent.js <user-email>');
  process.exit(1);
}

const promoteToAgent = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const customer = await Customer.findOneAndUpdate(
    { email: email.toLowerCase().trim() },
    { role: 'agent' },
    { new: true }
  );

  if (!customer) {
    console.error(`No user found with email: ${email}`);
    process.exit(1);
  }

  console.log(`Updated ${customer.email} (${customer.name}) to role: ${customer.role}`);
  await mongoose.disconnect();
};

promoteToAgent().catch((err) => {
  console.error('Failed to promote user:', err.message);
  process.exit(1);
});
