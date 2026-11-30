require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

async function check() {
  await mongoose.connect(process.env.MONGODB_URI);
  const users = await User.find().select('email role isActive');
  console.log('Users in database:');
  users.forEach(u => console.log(`  ${u.email} | ${u.role} | active: ${u.isActive}`));
  await mongoose.disconnect();
}
check();