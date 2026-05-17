import { Router } from 'express';
import { dailyReport, monthlyReport } from '../controllers/report.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';

const router = Router();

router.use(requireAuth);
router.use(requireRole('BUSINESS_OWNER', 'SYSTEM_OWNER'));

router.get('/daily', dailyReport);
router.get('/monthly', monthlyReport);

export default router;
