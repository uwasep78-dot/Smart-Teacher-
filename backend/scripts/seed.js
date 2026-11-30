/**
 * Seeds only the real starting data needed to operate the school:
 * one headteacher account, departments, and school settings.
 * No teachers, attendance, leave or notification records are created.
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Department = require('../models/Department');
const SchoolSettings = require('../models/SchoolSettings');

const departments = [
  { name: 'Mathematics', code: 'MATH', description: 'Algebra, geometry and calculus' },
  { name: 'Science', code: 'SCI', description: 'Physics, chemistry and biology' },
  { name: 'Languages', code: 'LANG', description: 'English and world languages' },
  { name: 'Humanities', code: 'HUM', description: 'History, geography and civics' }
];

const run = async () => {
  await connectDB();

  const email = 'admin@school.edu';
  let admin = await User.findOne({ email });
  if (admin) {
    admin.role = 'admin';
    admin.isActive = true;
    await admin.save({ validateBeforeSave: false });
    console.log(`Headteacher already exists: ${email}`);
  } else {
    admin = await User.create({
      email,
      password: 'Admin@123',
      role: 'admin'
    });
    console.log(`Created headteacher: ${email} / Admin@123`);
  }

  for (const department of departments) {
    await Department.findOneAndUpdate(
      { code: department.code },
      { $setOnInsert: department },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }
  console.log(`Departments ready: ${departments.map((department) => department.code).join(', ')}`);

  let settings = await SchoolSettings.findOne();
  if (!settings) {
    settings = await SchoolSettings.create({
      schoolName: 'Springfield High School',
      schoolCode: 'SHS001',
      address: '12 School Lane',
      phone: '+1 (555) 010-1000',
      email: 'office@school.edu',
      timezone: 'UTC',
      workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      morningSession: { startTime: '08:00', endTime: '12:00', gracePeriod: 10, closingTime: '09:30' },
      afternoonSession: { startTime: '13:00', endTime: '17:00', gracePeriod: 10, closingTime: '14:30' },
      academicYear: { label: '2026/2027', startDate: '2026-09-01', endDate: '2027-06-30' },
      geofence: {
        enabled: false,
        label: 'Springfield High School - Main Campus',
        latitude: 40.7128,
        longitude: -74.0060,
        radiusMeters: 250
      }
    });
    console.log('School settings created');
  } else {
    console.log('School settings already exist');
  }

  console.log('\nSeed complete. No fake teachers or attendance records were created.');
  console.log(`Headteacher login: ${email} / Admin@123`);
  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error('Seed failed:', error);
  await mongoose.disconnect();
  process.exit(1);
});
