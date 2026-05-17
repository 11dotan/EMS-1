import { Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import User from '../models/User';
import QrCode from '../models/QrCode';
import { AuthRequest } from '../middleware/auth.middleware';
import { clockToggle } from '../utils/clockToggle';

// BUSINESS_OWNER: create or replace the business QR token
export const generate = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const owner = await User.findById(req.user!.userId).select('businessId');
    if (!owner?.businessId) {
      res.status(400).json({ message: 'No business found' });
      return;
    }

    const token = uuidv4();
    const qr = await QrCode.findOneAndUpdate(
      { businessId: owner.businessId },
      { token, isActive: true },
      { upsert: true, new: true }
    );

    res.json({ token: qr.token });
  } catch (err) {
    console.error('generate qr error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// BUSINESS_OWNER: get the current QR token (if one exists)
export const getToken = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const owner = await User.findById(req.user!.userId).select('businessId');
    if (!owner?.businessId) { res.json({ token: null }); return; }

    const qr = await QrCode.findOne({ businessId: owner.businessId, isActive: true });
    res.json({ token: qr?.token ?? null });
  } catch (err) {
    console.error('getToken error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// EMPLOYEE: clock in/out via scanned QR token
export const clockByToken = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const qr = await QrCode.findOne({ token: req.params.token, isActive: true });
    if (!qr) {
      res.status(404).json({ message: 'Invalid or inactive QR code' });
      return;
    }

    const employee = await User.findById(req.user!.userId).select('businessId');
    if (!employee?.businessId) {
      res.status(400).json({ message: 'You are not assigned to a business' });
      return;
    }

    if (String(employee.businessId) !== String(qr.businessId)) {
      res.status(403).json({ message: 'This QR code belongs to a different business' });
      return;
    }

    const result = await clockToggle(req.user!.userId, qr.businessId);
    res.status(result.action === 'clocked_in' ? 201 : 200).json(result);
  } catch (err) {
    console.error('clockByToken error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
