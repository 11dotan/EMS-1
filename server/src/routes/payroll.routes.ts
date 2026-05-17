import { Router } from 'express';
import { getPayroll } from '../controllers/payroll.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';

const router = Router();

router.use(requireAuth);
router.get('/', requireRole('BUSINESS_OWNER'), getPayroll);

export default router;
