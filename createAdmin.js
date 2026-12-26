require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('./models/User');

async function main() {
  const name = String(process.env.ADMIN_NAME || 'REYA MART Administrator').trim();
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');

  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is missing in .env');
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) throw new Error('Set a valid ADMIN_EMAIL in .env');
  if (password.length < 12) throw new Error('ADMIN_PASSWORD must be at least 12 characters.');

  await mongoose.connect(process.env.MONGODB_URI);
  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role === 'admin') {
      console.log(`Admin account already exists for ${email}. No password was changed.`);
      return;
    }
    throw new Error('This email belongs to a customer account. Choose a different ADMIN_EMAIL; this script will not promote an existing customer.');
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  await User.create({ name, email, password: hashedPassword, role: 'admin' });
  console.log(`Admin account created for ${email}.`);
}

main()
  .catch(error => {
    console.error('Admin setup failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState) await mongoose.disconnect();
  });
