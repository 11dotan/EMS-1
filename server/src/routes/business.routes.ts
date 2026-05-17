import { Router } from 'express';
import {
  getMyBusiness,
  createBusiness, createBusinessAsAdmin,
  getBusinesses, getBusinessById, updateBusiness, deleteBusiness,
  getBusinessEmployees, updateBusinessUser,
} from '../controllers/business.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';

const router = Router();

router.use(requireAuth);
router.get('/mine', getMyBusiness);
router.post('/admin', requireRole('SYSTEM_OWNER'), createBusinessAsAdmin);
router.post('/', requireRole('BUSINESS_OWNER'), createBusiness);
router.get('/', requireRole('SYSTEM_OWNER', 'BUSINESS_OWNER'), getBusinesses);
router.get('/:id', requireRole('SYSTEM_OWNER', 'BUSINESS_OWNER'), getBusinessById);
router.patch('/:id', requireRole('SYSTEM_OWNER', 'BUSINESS_OWNER'), updateBusiness);
router.delete('/:id', requireRole('SYSTEM_OWNER'), deleteBusiness);
router.get('/:id/employees', requireRole('SYSTEM_OWNER'), getBusinessEmployees);
router.patch('/:id/users/:userId', requireRole('SYSTEM_OWNER'), updateBusinessUser);

export default router;
