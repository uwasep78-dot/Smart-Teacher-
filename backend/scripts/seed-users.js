require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');

const run = async () => {
  await connectDB();

  // Admin user
  const adminEmail = 'admin@school.edu';
  let admin = await User.findOne({ email: adminEmail });
  if (admin) {
    admin.role = 'admin';
    admin.isActive = true;
    await admin.save({ validateBeforeSave: false });
    console.log(`Admin already exists: ${adminEmail} / Admin@123`);
  } else {
    admin = await User.create({
      email: adminEmail,
      password: 'Admin@123',
      role: 'admin'
    });
    console.log(`Created admin: ${adminEmail} / Admin@123`);
  }

  // Teacher user
  const teacherEmail = 'teacher@school.edu';
  let teacher = await User.findOne({ email: teacherEmail });
  if (teacher) {
    teacher.role = 'teacher';
    teacher.isActive = true;
    await teacher.save({ validateBeforeSave: false });
    console.log(`Teacher already exists: ${teacherEmail} / Teacher@123`);
  } else {
    teacher = await User.create({
      email: teacherEmail,
      password: 'Teacher@123',
      role: 'teacher'
    });
    console.log(`Created teacher: ${teacherEmail} / Teacher@123`);
  }

  console.log('\n--- Login Credentials ---');
  console.log('Admin:    admin@school.edu    / Admin@123');
  console.log('Teacher:  teacher@school.edu  / Teacher@123');

  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error('Seed failed:', error);
  await mongoose.disconnect();
  process.exit(1);
});