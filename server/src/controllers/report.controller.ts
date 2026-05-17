import { Response } from 'express';
import Attendance from '../models/Attendance';
import User from '../models/User';
import { AuthRequest } from '../middleware/auth.middleware';

const MONTH_RE = /^\d{4}-\d{2}$/;

export const dailyReport = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    let businessId: string | undefined;

    if (req.user!.role === 'SYSTEM_OWNER') {
      businessId = req.query.businessId as string | undefined;
      if (!businessId) {
        res.json({ date: '', attendance: [], absent: [], summary: { totalEmployees: 0, present: 0, absent: 0, totalMinutes: 0 } });
        return;
      }
    } else {
      const owner = await User.findById(req.user!.userId).select('businessId');
      if (!owner?.businessId) {
        res.json({ date: '', attendance: [], absent: [], summary: { totalEmployees: 0, present: 0, absent: 0, totalMinutes: 0 } });
        return;
      }
      businessId = String(owner.businessId);
    }

    const date = (req.query.date as string) || new Date().toISOString().split('T')[0];

    const [attendance, allEmployees] = await Promise.all([
      Attendance.find({ businessId, date })
        .populate('employeeId', 'fullName employeeRole')
        .sort({ clockIn: 1 }),
      User.find({ businessId, role: 'EMPLOYEE', isActive: true })
        .select('fullName employeeRole'),
    ]);

    const presentIds = new Set(
      attendance.map((a) =>
        typeof a.employeeId === 'object' ? String((a.employeeId as { _id: unknown })._id) : String(a.employeeId)
      )
    );
    const absent = allEmployees.filter((e) => !presentIds.has(String(e._id)));
    const totalMinutes = attendance.reduce((sum, a) => sum + a.totalMinutes, 0);

    res.json({
      date,
      attendance,
      absent,
      summary: {
        totalEmployees: allEmployees.length,
        present: attendance.length,
        absent: absent.length,
        totalMinutes,
      },
    });
  } catch (err) {
    console.error('dailyReport error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const monthlyReport = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    let businessId: string | undefined;

    if (req.user!.role === 'SYSTEM_OWNER') {
      businessId = req.query.businessId as string | undefined;
      if (!businessId) {
        res.json({ month: '', employees: [] });
        return;
      }
    } else {
      const owner = await User.findById(req.user!.userId).select('businessId');
      if (!owner?.businessId) {
        res.json({ month: '', businessName: '', employees: [] });
        return;
      }
      businessId = String(owner.businessId);
    }

    const month = (req.query.month as string) || new Date().toISOString().slice(0, 7);
    if (!MONTH_RE.test(month)) { res.status(400).json({ message: 'Invalid month format. Use YYYY-MM.' }); return; }

    const [attendance, business] = await Promise.all([
      Attendance.find({
        businessId,
        date: { $regex: `^${month}` },
        status: 'completed',
      }).populate('employeeId', 'fullName employeeRole'),
      (await import('../models/Business')).default.findById(businessId).select('name'),
    ]);

    interface EmployeeSummary {
      employee: { _id: string; fullName: string; employeeRole?: string };
      daysWorked: number;
      totalMinutes: number;
    }

    const map: Record<string, EmployeeSummary> = {};

    for (const record of attendance) {
      const emp = record.employeeId as unknown as { _id: unknown; fullName: string; employeeRole?: string };
      const id = String(emp._id);
      if (!map[id]) {
        map[id] = { employee: { _id: id, fullName: emp.fullName, employeeRole: emp.employeeRole }, daysWorked: 0, totalMinutes: 0 };
      }
      map[id].daysWorked++;
      map[id].totalMinutes += record.totalMinutes;
    }

    const employees = Object.values(map).sort((a, b) => b.totalMinutes - a.totalMinutes);

    res.json({ month, businessName: business?.name ?? '', employees });
  } catch (err) {
    console.error('monthlyReport error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
