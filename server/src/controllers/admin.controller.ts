import { Response } from 'express';
import Business from '../models/Business';
import User from '../models/User';
import Attendance from '../models/Attendance';
import { AuthRequest } from '../middleware/auth.middleware';

export const getStats = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const [businesses, businessOwners, employees, activeEmployees, clockedInNow] = await Promise.all([
      Business.countDocuments(),
      User.countDocuments({ role: 'BUSINESS_OWNER' }),
      User.countDocuments({ role: 'EMPLOYEE' }),
      User.countDocuments({ role: 'EMPLOYEE', isActive: true }),
      Attendance.countDocuments({ status: 'active' }),
    ]);

    res.json({ businesses, businessOwners, employees, activeEmployees, clockedInNow });
  } catch (err) {
    console.error('getStats error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
