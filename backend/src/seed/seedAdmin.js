import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import { getOrCreateSettings } from '../routes/settingsRoutes.js';

/**
 * Production-safe bootstrap: creates the initial owner account and default
 * shop settings only if missing, without touching any existing records.
 */
export async function ensureInitialOwnerAndSettings() {
  const userCount = await User.countDocuments();
  let createdAdmin = false;

  if (userCount === 0) {
    const email = (process.env.ADMIN_EMAIL || 'owner@shivammobile.in').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || 'Admin@123';
    const name = (process.env.ADMIN_NAME || 'Shivam Sharma').trim();

    const passwordHash = await User.hashPassword(password);
    await User.create({
      name,
      email,
      passwordHash,
      role: 'owner',
    });
    createdAdmin = true;
    console.log(`Initial owner account created: ${email}`);
  } else {
    const owners = await User.find({}, 'email name').lean();
    console.log(`Owner account(s) found: ${owners.map((o) => o.email).join(', ')}`);
  }

  await getOrCreateSettings();
  return { createdAdmin };
}

const isDirectRun = process.argv[1]?.endsWith('seedAdmin.js');
if (isDirectRun) {
  connectDB()
    .then(() => ensureInitialOwnerAndSettings())
    .then(async ({ createdAdmin }) => {
      if (!createdAdmin) {
        console.log('Owner account already exists — skipped creation.');
      }
      console.log('Admin bootstrap check completed.');
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Admin seed failed:', err);
      await mongoose.disconnect();
      process.exit(1);
    });
}
