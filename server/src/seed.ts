import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User';
import Business from './models/Business';
import Attendance from './models/Attendance';
import Schedule from './models/Schedule';
import ShiftTemplate from './models/ShiftTemplate';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const upsertUser = async (
  email: string,
  password: string,
  fullName: string,
  role: string,
  extra: Record<string, unknown> = {},
) => {
  const hashed = await bcrypt.hash(password, 10);
  const existing = await User.findOne({ email });
  if (existing) {
    await User.findByIdAndUpdate(existing._id, { password: hashed, isActive: true, role, fullName, ...extra });
    console.log(`  ✓ reset    ${email} / ${password}`);
    return existing._id as mongoose.Types.ObjectId;
  }
  const user = await User.create({ fullName, email, password: hashed, role, isActive: true, ...extra });
  console.log(`  ✓ created  ${email} / ${password}`);
  return user._id as mongoose.Types.ObjectId;
};

// Returns work days (Mon–Sat, skip Sunday) up to maxDay
const workDays = (year: number, month: number, maxDay?: number): string[] => {
  const days: string[] = [];
  const last = maxDay ?? new Date(year, month, 0).getDate();
  for (let d = 1; d <= last; d++) {
    const dow = new Date(year, month - 1, d).getDay();
    if (dow >= 1 && dow <= 6) {
      days.push(`${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
  }
  return days;
};

const makeRecord = (
  employeeId: mongoose.Types.ObjectId,
  businessId: mongoose.Types.ObjectId,
  date: string,
  totalMinutes: number,
) => {
  const [y, m, d] = date.split('-').map(Number);
  const clockIn  = new Date(y, m - 1, d, 8, 0, 0);
  const clockOut = new Date(clockIn.getTime() + totalMinutes * 60_000);
  return { employeeId, businessId, date, sessions: [{ clockIn, clockOut, minutes: totalMinutes }], totalMinutes, status: 'completed' as const };
};

// ─── Seed ─────────────────────────────────────────────────────────────────────

const seed = async () => {
  await mongoose.connect(process.env.MONGO_URI as string);
  console.log('Connected to MongoDB\n');

  // ── Users ──────────────────────────────────────────────────────────────────
  console.log('── Users ──────────────────────');
  await upsertUser('admin@ems.com', 'admin123', 'System Admin', 'SYSTEM_OWNER');
  const ownerId = await upsertUser('owner@ems.com', 'owner123', 'Roni Friedman', 'BUSINESS_OWNER');

  // ── Business ───────────────────────────────────────────────────────────────
  console.log('\n── Business ───────────────────');
  let business = await Business.findOne({ ownerId });
  if (!business) {
    business = await Business.create({
      name: 'The Golden Fork',
      ownerId,
      address: '14 Rothschild Blvd, Tel Aviv',
      workingHours: { open: '08:00', close: '23:00' },
      workWeekDays: 6,
      standardDayHours: 8,
    });
    console.log('  ✓ created  The Golden Fork');
  } else {
    await Business.findByIdAndUpdate(business._id, {
      name: 'The Golden Fork',
      address: '14 Rothschild Blvd, Tel Aviv',
      workingHours: { open: '08:00', close: '23:00' },
      workWeekDays: 6,
      standardDayHours: 8,
    });
    console.log('  ✓ updated  The Golden Fork');
  }
  await User.findByIdAndUpdate(ownerId, { businessId: business._id });
  const bId = business._id as mongoose.Types.ObjectId;

  // ── Employees ──────────────────────────────────────────────────────────────
  console.log('\n── Employees ──────────────────');
  const employeeDefs = [
    { email: 'yael@ems.com',   name: 'Yael Cohen',      role: 'Waitress',   rate: 15,   pw: 'emp123' },
    { email: 'david@ems.com',  name: 'David Levi',       role: 'Cook',       rate: 20,   pw: 'emp123' },
    { email: 'tamar@ems.com',  name: 'Tamar Ben-David',  role: 'Cashier',    rate: 14,   pw: 'emp123' },
    { email: 'avi@ems.com',    name: 'Avi Mizrahi',      role: 'Bartender',  rate: 16,   pw: 'emp123' },
    { email: 'maya@ems.com',   name: 'Maya Goldstein',   role: 'Manager',    rate: 28,   pw: 'emp123' },
    { email: 'noam@ems.com',   name: 'Noam Shapira',     role: 'Waiter',     rate: 15,   pw: 'emp123' },
  ];

  const empIds: mongoose.Types.ObjectId[] = [];
  for (const e of employeeDefs) {
    const id = await upsertUser(e.email, e.pw, e.name, 'EMPLOYEE', {
      businessId: bId,
      employeeRole: e.role,
      hourlyRate: e.rate,
    });
    empIds.push(id);
  }

  // ── Attendance ─────────────────────────────────────────────────────────────
  console.log('\n── Attendance ─────────────────');
  await Attendance.deleteMany({ businessId: bId });

  // Daily-minutes patterns per employee (cycles through work days)
  // 0 = absent, <480 = short day, 480 = 8h, 540 = 9h (1h OT 125%), 600 = 10h (1h 125% + 1h 150%)
  const patterns: number[][] = [
    [480, 480, 540, 480, 480, 480, 480, 0,   480, 540, 480, 480],  // Yael: steady, some OT
    [540, 600, 480, 600, 540, 600, 480, 540, 660, 480, 600, 540],  // David: cook = long hours
    [480, 480,   0, 480, 360, 480, 480,   0, 480, 480, 360, 480],  // Tamar: part-time feel
    [480, 480, 540, 480, 480, 480, 540, 480, 480, 540, 480, 480],  // Avi: regular with some OT
    [540, 480, 600, 540, 660, 480, 600, 540, 480, 660, 540, 600],  // Maya: manager hours
    [480, 480, 480, 540, 480,   0, 480, 480, 480, 540, 480, 480],  // Noam: solid regular
  ];

  const attendanceDocs: object[] = [];
  const months = [
    { year: 2026, month: 4, maxDay: undefined },   // all of April
    { year: 2026, month: 5, maxDay: 16 },           // May 1–16
  ];

  for (const { year, month, maxDay } of months) {
    const days = workDays(year, month, maxDay);
    for (let ei = 0; ei < empIds.length; ei++) {
      const pat = patterns[ei];
      days.forEach((date, di) => {
        const mins = pat[di % pat.length];
        if (mins > 0) attendanceDocs.push(makeRecord(empIds[ei], bId, date, mins));
      });
    }
  }

  await Attendance.insertMany(attendanceDocs);
  console.log(`  ✓ inserted ${attendanceDocs.length} attendance records`);

  // ── Shift Templates ────────────────────────────────────────────────────────
  console.log('\n── Shift Templates ────────────');
  await ShiftTemplate.deleteMany({ businessId: bId });

  const templateDefs = [
    // Morning shifts Mon–Sat
    { dayOfWeek: 1, name: 'Morning', startTime: '08:00', endTime: '16:00' },
    { dayOfWeek: 2, name: 'Morning', startTime: '08:00', endTime: '16:00' },
    { dayOfWeek: 3, name: 'Morning', startTime: '08:00', endTime: '16:00' },
    { dayOfWeek: 4, name: 'Morning', startTime: '08:00', endTime: '16:00' },
    { dayOfWeek: 5, name: 'Morning', startTime: '08:00', endTime: '16:00' },
    { dayOfWeek: 6, name: 'Morning', startTime: '09:00', endTime: '17:00' },
    // Evening shifts Mon–Fri
    { dayOfWeek: 1, name: 'Evening', startTime: '15:00', endTime: '23:00' },
    { dayOfWeek: 2, name: 'Evening', startTime: '15:00', endTime: '23:00' },
    { dayOfWeek: 3, name: 'Evening', startTime: '15:00', endTime: '23:00' },
    { dayOfWeek: 4, name: 'Evening', startTime: '15:00', endTime: '23:00' },
    { dayOfWeek: 5, name: 'Evening', startTime: '15:00', endTime: '23:00' },
  ];

  const templates = await ShiftTemplate.insertMany(
    templateDefs.map((t) => ({ ...t, businessId: bId, isActive: true })),
  );
  console.log(`  ✓ inserted ${templates.length} shift templates`);

  // ── Scheduled Shifts (this week + next) ───────────────────────────────────
  console.log('\n── Scheduled Shifts ───────────');
  await Schedule.deleteMany({ businessId: bId });

  // Week of May 18–24 (Mon–Sun) and May 25–31
  const shiftAssignments = [
    // [date, startTime, endTime, role, empIdx]
    // Week 1 (May 19–24)
    ['2026-05-19', '08:00', '16:00', 'Morning', 0],  // Yael Mon
    ['2026-05-19', '15:00', '23:00', 'Evening', 3],  // Avi Mon
    ['2026-05-20', '08:00', '16:00', 'Morning', 1],  // David Tue
    ['2026-05-20', '15:00', '23:00', 'Evening', 5],  // Noam Tue
    ['2026-05-21', '08:00', '16:00', 'Morning', 2],  // Tamar Wed
    ['2026-05-21', '08:00', '16:00', 'Morning', 4],  // Maya Wed
    ['2026-05-21', '15:00', '23:00', 'Evening', 0],  // Yael Wed
    ['2026-05-22', '08:00', '16:00', 'Morning', 1],  // David Thu
    ['2026-05-22', '15:00', '23:00', 'Evening', 3],  // Avi Thu
    ['2026-05-23', '08:00', '16:00', 'Morning', 5],  // Noam Fri
    ['2026-05-23', '15:00', '23:00', 'Evening', 2],  // Tamar Fri
    ['2026-05-24', '09:00', '17:00', 'Morning', 0],  // Yael Sat
    ['2026-05-24', '09:00', '17:00', 'Morning', 1],  // David Sat
    // Week 2 (May 26–31)
    ['2026-05-26', '08:00', '16:00', 'Morning', 4],  // Maya Mon
    ['2026-05-26', '15:00', '23:00', 'Evening', 5],  // Noam Mon
    ['2026-05-27', '08:00', '16:00', 'Morning', 0],  // Yael Tue
    ['2026-05-27', '15:00', '23:00', 'Evening', 1],  // David Tue
    ['2026-05-28', '08:00', '16:00', 'Morning', 3],  // Avi Wed
    ['2026-05-28', '15:00', '23:00', 'Evening', 2],  // Tamar Wed
    ['2026-05-29', '08:00', '16:00', 'Morning', 5],  // Noam Thu
    ['2026-05-29', '08:00', '16:00', 'Morning', 4],  // Maya Thu
    ['2026-05-30', '08:00', '16:00', 'Morning', 0],  // Yael Fri
    ['2026-05-30', '15:00', '23:00', 'Evening', 3],  // Avi Fri
    ['2026-05-31', '09:00', '17:00', 'Morning', 1],  // David Sat
    ['2026-05-31', '09:00', '17:00', 'Morning', 5],  // Noam Sat
  ];

  await Schedule.insertMany(
    shiftAssignments.map(([date, startTime, endTime, role, ei]) => ({
      employeeId: empIds[ei as number],
      businessId: bId,
      date,
      startTime,
      endTime,
      role,
    })),
  );
  console.log(`  ✓ inserted ${shiftAssignments.length} scheduled shifts`);

  console.log('\n✅ Seed complete.\n');
  console.log('  owner@ems.com   / owner123');
  console.log('  admin@ems.com   / admin123');
  console.log('  yael@ems.com    / emp123   (Waitress,  $15/hr)');
  console.log('  david@ems.com   / emp123   (Cook,      $20/hr)');
  console.log('  tamar@ems.com   / emp123   (Cashier,   $14/hr)');
  console.log('  avi@ems.com     / emp123   (Bartender, $16/hr)');
  console.log('  maya@ems.com    / emp123   (Manager,   $28/hr)');
  console.log('  noam@ems.com    / emp123   (Waiter,    $15/hr)\n');

  await mongoose.disconnect();
};

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
