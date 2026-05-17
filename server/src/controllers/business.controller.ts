import { Response } from 'express';
import bcrypt from 'bcryptjs';
import Business from '../models/Business';
import User from '../models/User';
import { AuthRequest } from '../middleware/auth.middleware';
import mongoose from 'mongoose';

export const getMyBusiness = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user!.userId).select('businessId');
    if (!user?.businessId) {
      res.status(404).json({ message: 'Not assigned to a business' });
      return;
    }
    const business = await Business.findById(user.businessId);
    if (!business) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    res.json(business);
  } catch (err) {
    console.error('getMyBusiness error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const createBusiness = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, address, workingHours } = req.body;
    if (!name || !String(name).trim()) {
      res.status(400).json({ message: 'Business name is required' });
      return;
    }
    const existing = await Business.findOne({ ownerId: req.user!.userId });
    if (existing) {
      res.status(409).json({ message: 'You already have a business' });
      return;
    }
    const business = await Business.create({
      name: String(name).trim(),
      address,
      workingHours,
      ownerId: req.user!.userId,
    });
    await User.findByIdAndUpdate(req.user!.userId, { businessId: business._id });
    res.status(201).json(business);
  } catch (err) {
    console.error('createBusiness error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const getBusinesses = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.user!.role === 'SYSTEM_OWNER') {
      const businesses = await Business.find().populate('ownerId', 'fullName email');
      res.json(businesses);
      return;
    }
    const business = await Business.findOne({ ownerId: req.user!.userId });
    res.json(business ? [business] : []);
  } catch (err) {
    console.error('getBusinesses error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const getBusinessById = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const business = await Business.findById(req.params.id);
    if (!business) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    // BUSINESS_OWNER can only view their own business
    if (req.user!.role !== 'SYSTEM_OWNER' && String(business.ownerId) !== req.user!.userId) {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }
    res.json(business);
  } catch (err) {
    console.error('getBusinessById error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// SYSTEM_OWNER: create a business + its owner account in one step
// If ownerEmail already exists as BUSINESS_OWNER → link to it (ownerName/ownerPassword ignored)
// If ownerEmail doesn't exist → create the account (ownerName + ownerPassword required)
export const createBusinessAsAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, address, ownerEmail, ownerName, ownerPassword } = req.body;
    if (!name?.trim())       { res.status(400).json({ message: 'Business name is required' }); return; }
    if (!ownerEmail?.trim()) { res.status(400).json({ message: 'Owner email is required' }); return; }

    const email = ownerEmail.trim().toLowerCase();
    let owner = await User.findOne({ email });

    if (!owner) {
      // Create the owner account
      if (!ownerName?.trim())   { res.status(400).json({ message: 'Owner name is required for a new account' }); return; }
      if (!ownerPassword || ownerPassword.length < 6) {
        res.status(400).json({ message: 'Owner password must be at least 6 characters' }); return;
      }
      const hashed = await bcrypt.hash(ownerPassword, 10);
      owner = await User.create({ fullName: ownerName.trim(), email, password: hashed, role: 'BUSINESS_OWNER' });
    } else if (owner.role !== 'BUSINESS_OWNER') {
      res.status(409).json({ message: 'That email belongs to a non-Business-Owner account' }); return;
    }

    const existing = await Business.findOne({ ownerId: owner._id });
    if (existing) {
      res.status(409).json({ message: `${owner.fullName} already owns a business` }); return;
    }

    const business = await Business.create({ name: name.trim(), address, ownerId: owner._id });
    await User.findByIdAndUpdate(owner._id, { businessId: business._id });
    res.status(201).json(business);
  } catch (err) {
    console.error('createBusinessAsAdmin error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const updateBusiness = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const business = await Business.findById(req.params.id);
    if (!business) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    if (req.user!.role !== 'SYSTEM_OWNER' && String(business.ownerId) !== req.user!.userId) {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }
    const { name, address, workingHours, workWeekDays, standardDayHours } = req.body;
    const patch: Record<string, unknown> = {};
    if (name               !== undefined) patch.name               = name;
    if (address            !== undefined) patch.address            = address;
    if (workingHours       !== undefined) patch.workingHours       = workingHours;
    if (workWeekDays       !== undefined) patch.workWeekDays       = Number(workWeekDays);
    if (standardDayHours   !== undefined) patch.standardDayHours   = Number(standardDayHours);
    const updated = await Business.findByIdAndUpdate(req.params.id, patch, { new: true });
    if (!updated) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    res.json(updated);
  } catch (err) {
    console.error('updateBusiness error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const deleteBusiness = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const business = await Business.findById(req.params.id);
    if (!business) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    // Clear businessId from owner and all employees
    await User.updateMany(
      { businessId: business._id },
      { $unset: { businessId: '' } },
    );
    await Business.findByIdAndDelete(req.params.id);
    res.json({ message: 'Business deleted' });
  } catch (err) {
    console.error('deleteBusiness error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const getBusinessEmployees = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const business = await Business.findById(req.params.id);
    if (!business) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }
    const employees = await User.find({ businessId: req.params.id, role: 'EMPLOYEE' })
      .select('-password')
      .sort({ createdAt: -1 });
    res.json(employees);
  } catch (err) {
    console.error('getBusinessEmployees error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const updateBusinessUser = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id: businessId, userId } = req.params;

    const business = await Business.findById(businessId);
    if (!business) {
      res.status(404).json({ message: 'Business not found' });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    const isOwner = String(business.ownerId) === String(user._id);
    const isEmployee =
      user.businessId &&
      String(user.businessId) === businessId &&
      user.role === 'EMPLOYEE';

    if (!isOwner && !isEmployee) {
      res.status(403).json({ message: 'User does not belong to this business' });
      return;
    }

    const { fullName, email, password, employeeRole, phone } = req.body;

    if (email !== undefined) {
      const taken = await User.findOne({
        email: email.toLowerCase(),
        _id: { $ne: new mongoose.Types.ObjectId(userId) },
      });
      if (taken) {
        res.status(409).json({ message: 'Email already in use' });
        return;
      }
    }

    if (password !== undefined && password !== '' && password.length < 6) {
      res.status(400).json({ message: 'Password must be at least 6 characters' });
      return;
    }

    const updates: Record<string, unknown> = {};
    if (fullName)              updates.fullName     = String(fullName).trim();
    if (email)                 updates.email        = String(email).trim().toLowerCase();
    if (employeeRole !== undefined) updates.employeeRole = employeeRole;
    if (phone !== undefined)   updates.phone        = phone;
    if (password)              updates.password     = await bcrypt.hash(password, 10);

    const updated = await User.findByIdAndUpdate(userId, updates, { new: true }).select('-password');
    res.json(updated);
  } catch (err) {
    console.error('updateBusinessUser error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
