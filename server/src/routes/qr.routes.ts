import { Router } from 'express';
import { generate, getToken, clockByToken } from '../controllers/qr.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';

const router = Router();

router.use(requireAuth);

router.get('/', requireRole('BUSINESS_OWNER'), getToken);
router.post('/generate', requireRole('BUSINESS_OWNER'), generate);
router.post('/clock/:token', requireRole('EMPLOYEE'), clockByToken);

export default router;
