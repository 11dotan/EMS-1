import { Response } from 'express';
import Schedule from '../models/Schedule';
import ShiftTemplate from '../models/ShiftTemplate';
import User from '../models/User';
import { AuthRequest } from '../middleware/auth.middleware';
import { sendPush } from '../utils/pushNotification';

const getOwnerBusinessId = async (userId: string) => {
  const owner = await User.findById(userId).select('businessId');
  return owner?.businessId ?? null;
};

const addDays = (dateStr: string, days: number): string => {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

// BUSINESS_OWNER: create a shift
export const createShift = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const businessId = await getOwnerBusinessId(req.user!.userId);
    if (!businessId) {
      res.status(400).json({ message: 'No business found' });
      return;
    }

    const { employeeId, date, startTime, endTime, role } = req.body;
    if (!employeeId || !date || !startTime || !endTime) {
      res.status(400).json({ message: 'employeeId, date, startTime, and endTime are required' });
      return;
    }

    const shift = await Schedule.create({ employeeId, businessId, date, startTime, endTime, role });

    const employee = await User.findById(employeeId).select('pushToken');
    if (employee?.pushToken) {
      sendPush(employee.pushToken, 'New Shift Scheduled', `${date} · ${startTime}–${endTime}${role ? ` (${role})` : ''}`);
    }

    res.status(201).json(shift);
  } catch (err) {
    console.error('createShift error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// BUSINESS_OWNER: get all shifts for a full week (Sun–Sat)
export const getByWeek = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const businessId = await getOwnerBusinessId(req.user!.userId);
    if (!businessId) { res.json([]); return; }

    const start = (req.query.start as string) || new Date().toISOString().split('T')[0];
    const end = addDays(start, 6);

    const shifts = await Schedule.find({
      businessId,
      date: { $gte: start, $lte: end },
    })
      .populate('employeeId', 'fullName employeeRole')
      .populate('templateId', 'name dayOfWeek')
      .sort({ date: 1, startTime: 1 });

    res.json(shifts);
  } catch (err) {
    console.error('getByWeek error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// BUSINESS_OWNER: update a shift's time / role
export const updateShift = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const businessId = await getOwnerBusinessId(req.user!.userId);
    if (!businessId) { res.status(403).json({ message: 'Forbidden' }); return; }

    const { startTime, endTime, role } = req.body;
    const shift = await Schedule.findOneAndUpdate(
      { _id: req.params.id, businessId },
      { startTime, endTime, role },
      { new: true }
    ).populate('employeeId', 'fullName employeeRole');

    if (!shift) {
      res.status(404).json({ message: 'Shift not found' });
      return;
    }

    const empId = typeof shift.employeeId === 'object' ? (shift.employeeId as any)._id : shift.employeeId;
    const employee = await User.findById(empId).select('pushToken');
    if (employee?.pushToken) {
      sendPush(employee.pushToken, 'Shift Updated', `${shift.date} · ${shift.startTime}–${shift.endTime}${shift.role ? ` (${shift.role})` : ''}`);
    }

    res.json(shift);
  } catch (err) {
    console.error('updateShift error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// EMPLOYEE: get their upcoming shifts (today onwards)
export const getMyShifts = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const shifts = await Schedule.find({
      employeeId: req.user!.userId,
      date: { $gte: today },
    })
      .sort({ date: 1, startTime: 1 })
      .limit(30);

    res.json(shifts);
  } catch (err) {
    console.error('getMyShifts error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// BUSINESS_OWNER: assign an employee to a template for a specific week
export const assignEmployee = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const businessId = await getOwnerBusinessId(req.user!.userId);
    if (!businessId) { res.status(403).json({ message: 'Forbidden' }); return; }

    const { templateId, weekStart, employeeId } = req.body;
    if (!templateId || !weekStart || !employeeId) {
      res.status(400).json({ message: 'templateId, weekStart, and employeeId are required' });
      return;
    }

    const template = await ShiftTemplate.findOne({ _id: templateId, businessId });
    if (!template) { res.status(404).json({ message: 'Template not found' }); return; }

    const date = addDays(weekStart, template.dayOfWeek);

    const shift = await Schedule.findOneAndUpdate(
      { employeeId, date, templateId },
      { $set: { employeeId, businessId, templateId, date, startTime: template.startTime, endTime: template.endTime, role: template.name } },
      { upsert: true, new: true }
    ).populate('employeeId', 'fullName employeeRole');

    // Fire-and-forget push notification
    const employee = await User.findById(employeeId).select('pushToken fullName');
    if (employee?.pushToken) {
      const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][template.dayOfWeek];
      sendPush(employee.pushToken, 'New Shift Assigned', `${template.name} on ${dayName} ${date} (${template.startTime}–${template.endTime})`);
    }

    res.status(201).json(shift);
  } catch (err) {
    console.error('assignEmployee error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// BUSINESS_OWNER: delete a shift
export const deleteShift = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const businessId = await getOwnerBusinessId(req.user!.userId);
    if (!businessId) { res.status(403).json({ message: 'Forbidden' }); return; }

    const shift = await Schedule.findOneAndDelete({ _id: req.params.id, businessId });
    if (!shift) {
      res.status(404).json({ message: 'Shift not found' });
      return;
    }

    const empId = typeof shift.employeeId === 'object' ? (shift.employeeId as any)._id : shift.employeeId;
    const employee = await User.findById(empId).select('pushToken');
    if (employee?.pushToken) {
      sendPush(employee.pushToken, 'Shift Cancelled', `Your shift on ${shift.date} (${shift.startTime}–${shift.endTime}) has been removed.`);
    }

    res.json({ message: 'Shift deleted' });
  } catch (err) {
    console.error('deleteShift error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
