import { Response } from 'express';
import Attendance from '../models/Attendance';
import User from '../models/User';
import { AuthRequest } from '../middleware/auth.middleware';
import { clockToggle } from '../utils/clockToggle';
import { asyncHandler } from '../utils/asyncHandler';

const todayString = () => new Date().toISOString().split('T')[0];
const MONTH_RE = /^\d{4}-\d{2}$/;

export const clock = asyncHandler<AuthRequest>(async (req, res) => {
  const user = await User.findById(req.user!.userId).select('businessId');
  if (!user?.businessId) {
    res.status(400).json({ message: 'You are not assigned to a business' });
    return;
  }
  const result = await clockToggle(req.user!.userId, user.businessId);
  res.status(result.action === 'clocked_in' ? 201 : 200).json(result);
});

export const getMyStatus = asyncHandler<AuthRequest>(async (req, res) => {
  const record = await Attendance.findOne({
    employeeId: req.user!.userId,
    date: todayString(),
  });
  res.json(record ?? null);
});

export const getToday = asyncHandler<AuthRequest>(async (req, res) => {
  const owner = await User.findById(req.user!.userId).select('businessId');
  if (!owner?.businessId) { res.json([]); return; }

  const records = await Attendance.find({
    businessId: owner.businessId,
    date: todayString(),
  })
    .populate('employeeId', 'fullName employeeRole')
    .sort({ createdAt: 1 });

  res.json(records);
});

export const getMyMonthly = asyncHandler<AuthRequest>(async (req, res) => {
  const month = (req.query.month as string) || new Date().toISOString().slice(0, 7);
  if (!MONTH_RE.test(month)) { res.status(400).json({ message: 'Invalid month format. Use YYYY-MM.' }); return; }
  const records = await Attendance.find({
    employeeId: req.user!.userId,
    date: { $regex: `^${month}` },
  });
  const totalMinutes = records.reduce((sum, r) => sum + r.totalMinutes, 0);
  const daysWorked = records.filter((r) => r.totalMinutes > 0).length;
  res.json({ month, totalMinutes, daysWorked });
});

export const getMyHistory = asyncHandler<AuthRequest>(async (req, res) => {
  const month = (req.query.month as string) || new Date().toISOString().slice(0, 7);
  if (!MONTH_RE.test(month)) { res.status(400).json({ message: 'Invalid month format. Use YYYY-MM.' }); return; }
  const records = await Attendance.find({
    employeeId: req.user!.userId,
    date: { $regex: `^${month}` },
  }).sort({ date: -1 });
  res.json(records);
});

export const getByEmployee = asyncHandler<AuthRequest>(async (req, res) => {
  const owner = await User.findById(req.user!.userId).select('businessId');
  if (!owner?.businessId) { res.json([]); return; }

  const records = await Attendance.find({
    employeeId: req.params.id,
    businessId: owner.businessId,
  })
    .sort({ date: -1 })
    .limit(30);

  res.json(records);
});
