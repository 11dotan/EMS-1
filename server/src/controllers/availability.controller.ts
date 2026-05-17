import { Response } from 'express';
import Availability, { AvailabilityStatus } from '../models/Availability';
import ShiftTemplate from '../models/ShiftTemplate';
import User from '../models/User';
import { AuthRequest } from '../middleware/auth.middleware';

const getOwnerBusinessId = async (userId: string) => {
  const u = await User.findById(userId).select('businessId');
  return u?.businessId ?? null;
};

// EMPLOYEE: bulk upsert availability for a week
// body: { weekStart: 'YYYY-MM-DD', submissions: [{ templateId, status }] }
export const submitAvailability = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { userId } = req.user!;
    const { weekStart, submissions } = req.body;

    if (!weekStart || !Array.isArray(submissions) || submissions.length === 0) {
      res.status(400).json({ message: 'weekStart and submissions[] are required' });
      return;
    }

    const user = await User.findById(userId).select('businessId');
    if (!user?.businessId) {
      res.status(400).json({ message: 'No business assigned to this employee' });
      return;
    }

    // Validate all submitted templateIds belong to the employee's business
    const templateIds = submissions.map((s: { templateId: string }) => s.templateId);
    const validCount = await ShiftTemplate.countDocuments({ _id: { $in: templateIds }, businessId: user.businessId });
    if (validCount !== templateIds.length) {
      res.status(400).json({ message: 'One or more invalid template IDs' });
      return;
    }

    const ops = submissions.map(({ templateId, status }: { templateId: string; status: AvailabilityStatus }) => ({
      updateOne: {
        filter: { employeeId: userId, templateId, weekStart },
        update: { $set: { status, businessId: user.businessId! } },
        upsert: true,
      },
    }));

    await Availability.bulkWrite(ops);
    res.json({ message: 'Availability submitted' });
  } catch (err) {
    console.error('submitAvailability error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// EMPLOYEE: get my availability for a given week
export const getMyAvailability = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { userId } = req.user!;
    const { weekStart } = req.query;

    if (!weekStart) { res.status(400).json({ message: 'weekStart query param required' }); return; }

    const records = await Availability.find({ employeeId: userId, weekStart: weekStart as string });
    res.json(records);
  } catch (err) {
    console.error('getMyAvailability error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// BUSINESS_OWNER: get all employees' availability for a given week
export const getWeekAvailability = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const businessId = await getOwnerBusinessId(req.user!.userId);
    if (!businessId) { res.json([]); return; }

    const { weekStart } = req.query;
    if (!weekStart) { res.status(400).json({ message: 'weekStart query param required' }); return; }

    const records = await Availability.find({ businessId, weekStart: weekStart as string })
      .populate('employeeId', 'fullName employeeRole');

    res.json(records);
  } catch (err) {
    console.error('getWeekAvailability error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
