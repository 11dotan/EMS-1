import { Router } from 'express';
import { register, login, me, refresh, logout, updateProfile, savePushToken } from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth.middleware';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', requireAuth, me);
router.post('/refresh', refresh);
router.post('/logout', requireAuth, logout);
router.patch('/profile', requireAuth, updateProfile);
router.post('/push-token', requireAuth, savePushToken);

export default router;
