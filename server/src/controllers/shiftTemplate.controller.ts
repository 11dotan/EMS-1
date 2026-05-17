import { Response } from 'express';
import ShiftTemplate from '../models/ShiftTemplate';
import User from '../models/User';
import { AuthRequest } from '../middleware/auth.middleware';

const getBusinessId = async (userId: string) => {
  const u = await User.findById(userId).select('businessId');
  return u?.businessId ?? null;
};

// BUSINESS_OWNER or EMPLOYEE: get all active templates for the business
export const getTemplates = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const businessId = await getBusinessId(req.user!.userId);
    if (!businessId) { res.json([]); return; }

    const templates = await ShiftTemplate.find({ businessId, isActive: true })
      .sort({ dayOfWeek: 1, startTime: 1 });

    res.json(templates);
  } catch (err) {
    console.error('getTemplates error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// BUSINESS_OWNER: create a shift template
export const createTemplate = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const businessId = await getBusinessId(req.user!.userId);
    if (!businessId) { res.status(400).json({ message: 'No business found' }); return; }

    const { dayOfWeek, name, startTime, endTime } = req.body;
    if (dayOfWeek == null || !name || !startTime || !endTime) {
      res.status(400).json({ message: 'dayOfWeek, name, startTime, and endTime are required' });
      return;
    }
    if (dayOfWeek < 0 || dayOfWeek > 6) {
      res.status(400).json({ message: 'dayOfWeek must be 0 (Sun) – 6 (Sat)' });
      return;
    }

    const template = await ShiftTemplate.create({ businessId, dayOfWeek, name, startTime, endTime });
    res.status(201).json(template);
  } catch (err) {
    console.error('createTemplate error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// BUSINESS_OWNER: update a shift template
export const updateTemplate = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const businessId = await getBusinessId(req.user!.userId);
    if (!businessId) { res.status(403).json({ message: 'Forbidden' }); return; }

    const { name, startTime, endTime, isActive } = req.body;
    const template = await ShiftTemplate.findOneAndUpdate(
      { _id: req.params.id, businessId },
      { ...(name !== undefined && { name }), ...(startTime !== undefined && { startTime }), ...(endTime !== undefined && { endTime }), ...(isActive !== undefined && { isActive }) },
      { new: true }
    );

    if (!template) { res.status(404).json({ message: 'Template not found' }); return; }
    res.json(template);
  } catch (err) {
    console.error('updateTemplate error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// BUSINESS_OWNER: delete a shift template
export const deleteTemplate = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const businessId = await getBusinessId(req.user!.userId);
    if (!businessId) { res.status(403).json({ message: 'Forbidden' }); return; }

    const template = await ShiftTemplate.findOneAndDelete({ _id: req.params.id, businessId });
    if (!template) { res.status(404).json({ message: 'Template not found' }); return; }

    res.json({ message: 'Template deleted' });
  } catch (err) {
    console.error('deleteTemplate error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
