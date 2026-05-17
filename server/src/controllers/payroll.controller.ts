import { Response } from 'express';
import Attendance from '../models/Attendance';
import Business from '../models/Business';
import User from '../models/User';
import { AuthRequest } from '../middleware/auth.middleware';
import { asyncHandler } from '../utils/asyncHandler';

const MONTH_RE = /^\d{4}-\d{2}$/;

// ─── Israeli overtime tiers ───────────────────────────────────────────────────
// Hour 1 – standardDayHours  → 100%
// Next 1 hour (standardDayHours+1) → 125%
// Beyond that                       → 150%
const calcDayOvertime = (totalMinutes: number, standardDayMinutes: number) => {
  const regularMins = Math.min(totalMinutes, standardDayMinutes);
  const ot125Mins   = Math.max(0, Math.min(totalMinutes - standardDayMinutes, 60));
  const ot150Mins   = Math.max(0, totalMinutes - standardDayMinutes - 60);
  return { regularMins, ot125Mins, ot150Mins };
};

export const getPayroll = asyncHandler<AuthRequest>(async (req, res) => {
  const owner = await User.findById(req.user!.userId).select('businessId');
  if (!owner?.businessId) {
    res.json({ month: '', standardDayHours: 8, workWeekDays: 6, employees: [], totalPay: 0 });
    return;
  }

  const month = (req.query.month as string) || new Date().toISOString().slice(0, 7);
  if (!MONTH_RE.test(month)) {
    res.status(400).json({ message: 'Invalid month format. Use YYYY-MM.' });
    return;
  }

  const businessId = String(owner.businessId);

  const [business, records, employees] = await Promise.all([
    Business.findById(businessId).select('name standardDayHours workWeekDays'),
    Attendance.find({ businessId, date: { $regex: `^${month}` } }),
    User.find({ businessId, role: 'EMPLOYEE' }).select('fullName employeeRole hourlyRate isActive'),
  ]);

  const standardDayHours  = business?.standardDayHours  ?? 8;
  const workWeekDays      = business?.workWeekDays       ?? 6;
  const standardDayMins   = standardDayHours * 60;

  interface EmployeePayRow {
    employeeId:     string;
    fullName:       string;
    employeeRole?:  string;
    hourlyRate?:    number;
    isActive:       boolean;
    daysWorked:     number;
    regularMins:    number;
    ot125Mins:      number;
    ot150Mins:      number;
    totalMinutes:   number;
    regularPay:     number | null;
    ot125Pay:       number | null;
    ot150Pay:       number | null;
    pay:            number | null;
  }

  const map: Record<string, EmployeePayRow> = {};

  for (const emp of employees) {
    map[String(emp._id)] = {
      employeeId:   String(emp._id),
      fullName:     emp.fullName,
      employeeRole: emp.employeeRole,
      hourlyRate:   emp.hourlyRate,
      isActive:     emp.isActive,
      daysWorked:   0,
      regularMins:  0,
      ot125Mins:    0,
      ot150Mins:    0,
      totalMinutes: 0,
      regularPay:   null,
      ot125Pay:     null,
      ot150Pay:     null,
      pay:          null,
    };
  }

  // Accumulate per-day overtime across all attendance records
  for (const rec of records) {
    const id = String(rec.employeeId);
    if (!map[id]) continue;
    const { regularMins, ot125Mins, ot150Mins } = calcDayOvertime(rec.totalMinutes, standardDayMins);
    map[id].totalMinutes  += rec.totalMinutes;
    map[id].regularMins   += regularMins;
    map[id].ot125Mins     += ot125Mins;
    map[id].ot150Mins     += ot150Mins;
    if (rec.totalMinutes > 0) map[id].daysWorked++;
  }

  // Calculate pay for employees with a rate
  for (const row of Object.values(map)) {
    if (row.hourlyRate == null) continue;
    const ratePerMin = row.hourlyRate / 60;
    row.regularPay = parseFloat((row.regularMins  * ratePerMin).toFixed(2));
    row.ot125Pay   = parseFloat((row.ot125Mins    * ratePerMin * 1.25).toFixed(2));
    row.ot150Pay   = parseFloat((row.ot150Mins    * ratePerMin * 1.5).toFixed(2));
    row.pay        = parseFloat((row.regularPay + row.ot125Pay + row.ot150Pay).toFixed(2));
  }

  const result   = Object.values(map).sort((a, b) => b.totalMinutes - a.totalMinutes);
  const totalPay = parseFloat(result.reduce((s, r) => s + (r.pay ?? 0), 0).toFixed(2));

  res.json({ month, businessName: business?.name ?? '', standardDayHours, workWeekDays, employees: result, totalPay });
});
