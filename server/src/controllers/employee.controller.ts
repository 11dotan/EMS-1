import { Response } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User';
import { AuthRequest } from '../middleware/auth.middleware';
import { asyncHandler } from '../utils/asyncHandler';

const getOwnerBusinessId = async (userId: string): Promise<string | null> => {
  const user = await User.findById(userId).select('businessId');
  return user?.businessId ? String(user.businessId) : null;
};

export const createEmployee = asyncHandler<AuthRequest>(async (req, res) => {
  const businessId = await getOwnerBusinessId(req.user!.userId);
  if (!businessId) {
    res.status(400).json({ message: 'Create a business first before adding employees' });
    return;
  }
  const { fullName, email, password, employeeRole, phone, hourlyRate } = req.body;
  if (!fullName || !email || !password) {
    res.status(400).json({ message: 'fullName, email, and password are required' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ message: 'Password must be at least 6 characters' });
    return;
  }
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    res.status(409).json({ message: 'Email already in use' });
    return;
  }
  const hashed = await bcrypt.hash(password, 10);
  const employee = await User.create({
    fullName,
    email: email.toLowerCase(),
    password: hashed,
    role: 'EMPLOYEE',
    businessId,
    employeeRole,
    phone,
    hourlyRate: hourlyRate !== undefined && hourlyRate !== '' ? Number(hourlyRate) : undefined,
  });
  res.status(201).json({
    _id: employee._id,
    fullName: employee.fullName,
    email: employee.email,
    role: employee.role,
    employeeRole: employee.employeeRole,
    phone: employee.phone,
    hourlyRate: employee.hourlyRate,
    isActive: employee.isActive,
    businessId: employee.businessId,
    createdAt: employee.createdAt,
  });
});

export const getEmployees = asyncHandler<AuthRequest>(async (req, res) => {
  const businessId = await getOwnerBusinessId(req.user!.userId);
  if (!businessId) { res.json([]); return; }
  const employees = await User.find({ businessId, role: 'EMPLOYEE' })
    .select('-password')
    .sort({ createdAt: -1 });
  res.json(employees);
});

export const updateEmployee = asyncHandler<AuthRequest>(async (req, res) => {
  const businessId = await getOwnerBusinessId(req.user!.userId);
  if (!businessId) { res.status(400).json({ message: 'No business found' }); return; }

  const employee = await User.findById(req.params.id);
  if (!employee || String(employee.businessId) !== businessId) {
    res.status(404).json({ message: 'Employee not found' });
    return;
  }

  const { fullName, email, employeeRole, phone, isActive, password, hourlyRate } = req.body;

  if (email !== undefined && email.toLowerCase() !== employee.email) {
    const taken = await User.findOne({ email: email.toLowerCase(), _id: { $ne: employee._id } });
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
  if (fullName !== undefined) updates.fullName = fullName;
  if (email !== undefined) updates.email = email.toLowerCase();
  if (employeeRole !== undefined) updates.employeeRole = employeeRole;
  if (phone !== undefined) updates.phone = phone;
  if (isActive !== undefined) updates.isActive = isActive;
  if (password) updates.password = await bcrypt.hash(password, 10);
  if (hourlyRate !== undefined) updates.hourlyRate = hourlyRate === '' ? undefined : Number(hourlyRate);

  const updated = await User.findByIdAndUpdate(req.params.id, updates, { new: true }).select('-password');
  res.json(updated);
});

export const deleteEmployee = asyncHandler<AuthRequest>(async (req, res) => {
  const businessId = await getOwnerBusinessId(req.user!.userId);
  if (!businessId) { res.status(400).json({ message: 'No business found' }); return; }

  const employee = await User.findById(req.params.id);
  if (!employee || String(employee.businessId) !== businessId) {
    res.status(404).json({ message: 'Employee not found' });
    return;
  }

  await User.findByIdAndUpdate(req.params.id, { isActive: false });
  res.json({ message: 'Employee deactivated' });
});
