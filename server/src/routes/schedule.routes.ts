import { Router } from 'express';
import { createShift, getByWeek, updateShift, getMyShifts, deleteShift, assignEmployee } from '../controllers/schedule.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';

const router = Router();

router.use(requireAuth);

router.post('/', requireRole('BUSINESS_OWNER'), createShift);
router.get('/week', requireRole('BUSINESS_OWNER'), getByWeek);
router.patch('/:id', requireRole('BUSINESS_OWNER'), updateShift);
router.get('/me', requireRole('EMPLOYEE'), getMyShifts);
router.post('/assign', requireRole('BUSINESS_OWNER'), assignEmployee);
router.delete('/:id', requireRole('BUSINESS_OWNER'), deleteShift);

export default router;
