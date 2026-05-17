import { Router } from 'express';
import { getStats } from '../controllers/admin.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';

const router = Router();

router.use(requireAuth);
router.use(requireRole('SYSTEM_OWNER'));

router.get('/stats', getStats);

export default router;
