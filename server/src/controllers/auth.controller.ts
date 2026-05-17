import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { AuthRequest } from '../middleware/auth.middleware';

const toUserDTO = (user: InstanceType<typeof User>) => ({
  id: user._id,
  fullName: user.fullName,
  email: user.email,
  role: user.role,
  businessId: user.businessId ? String(user.businessId) : undefined,
  employeeRole: user.employeeRole,
  phone: user.phone,
});

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { fullName, email, password, role, phone } = req.body;
    if (!fullName || !email || !password || !role) {
      res.status(400).json({ message: 'fullName, email, password, and role are required' });
      return;
    }
    if (role === 'SYSTEM_OWNER') {
      res.status(403).json({ message: 'Cannot self-register as SYSTEM_OWNER' });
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
    const user = await User.create({ fullName, email, password: hashed, role, phone });
    const accessToken = signAccessToken({ userId: String(user._id), role: user.role });
    const refreshToken = signRefreshToken({ userId: String(user._id), role: user.role });
    res.status(201).json({ accessToken, refreshToken, user: toUserDTO(user) });
  } catch (err) {
    console.error('register error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ message: 'Email and password are required' });
      return;
    }
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user || !user.isActive) {
      res.status(401).json({ message: 'Invalid credentials' });
      return;
    }
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      res.status(401).json({ message: 'Invalid credentials' });
      return;
    }
    const accessToken = signAccessToken({ userId: String(user._id), role: user.role });
    const refreshToken = signRefreshToken({ userId: String(user._id), role: user.role });
    res.json({ accessToken, refreshToken, user: toUserDTO(user) });
  } catch (err) {
    console.error('login error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const me = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user?.userId).select('-password');
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }
    res.json(user);
  } catch (err) {
    console.error('me error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const refresh = (req: Request, res: Response): void => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    res.status(400).json({ message: 'Refresh token required' });
    return;
  }
  try {
    const payload = verifyRefreshToken(refreshToken);
    const accessToken = signAccessToken({ userId: payload.userId, role: payload.role });
    res.json({ accessToken });
  } catch {
    res.status(401).json({ message: 'Invalid or expired refresh token' });
  }
};

export const logout = (_req: Request, res: Response): void => {
  res.json({ message: 'Logged out successfully' });
};

export const updateProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user!.userId);
    if (!user) { res.status(404).json({ message: 'User not found' }); return; }

    const { fullName, currentPassword, newPassword, phone } = req.body;

    if (fullName !== undefined) {
      if (!fullName.trim()) { res.status(400).json({ message: 'Name cannot be empty' }); return; }
      user.fullName = fullName.trim();
    }

    if (phone !== undefined) {
      user.phone = phone.trim() || undefined;
    }

    if (newPassword !== undefined) {
      if (!currentPassword) { res.status(400).json({ message: 'Current password is required' }); return; }
      const match = await bcrypt.compare(currentPassword, user.password);
      if (!match) { res.status(400).json({ message: 'Current password is incorrect' }); return; }
      if (newPassword.length < 6) { res.status(400).json({ message: 'New password must be at least 6 characters' }); return; }
      user.password = await bcrypt.hash(newPassword, 10);
    }

    await user.save();
    res.json(toUserDTO(user));
  } catch (err) {
    console.error('updateProfile error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const savePushToken = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { pushToken } = req.body;
    if (!pushToken) { res.status(400).json({ message: 'pushToken is required' }); return; }
    await User.findByIdAndUpdate(req.user!.userId, { pushToken });
    res.json({ message: 'Push token saved' });
  } catch (err) {
    console.error('savePushToken error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
