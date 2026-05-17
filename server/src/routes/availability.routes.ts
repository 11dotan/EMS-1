import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { submitAvailability, getMyAvailability, getWeekAvailability } from '../controllers/availability.controller';

const router = Router();

router.use(requireAuth);

router.put('/',    requireRole('EMPLOYEE'),        submitAvailability);
router.get('/me',  requireRole('EMPLOYEE'),        getMyAvailability);
router.get('/',    requireRole('BUSINESS_OWNER'),  getWeekAvailability);

export default router;
