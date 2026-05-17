import { Router } from 'express';
import { clock, getMyStatus, getMyMonthly, getMyHistory, getToday, getByEmployee } from '../controllers/attendance.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';

const router = Router();

router.use(requireAuth);

router.post('/clock', requireRole('EMPLOYEE'), clock);
router.get('/status', requireRole('EMPLOYEE'), getMyStatus);
router.get('/my-month', requireRole('EMPLOYEE'), getMyMonthly);
router.get('/my-history', requireRole('EMPLOYEE'), getMyHistory);
router.get('/today', requireRole('BUSINESS_OWNER'), getToday);
router.get('/employee/:id', requireRole('BUSINESS_OWNER'), getByEmployee);

export default router;
