import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { getTemplates, createTemplate, updateTemplate, deleteTemplate } from '../controllers/shiftTemplate.controller';

const router = Router();

router.use(requireAuth);

router.get('/',       getTemplates);                                    // BUSINESS_OWNER | EMPLOYEE
router.post('/',      requireRole('BUSINESS_OWNER'), createTemplate);
router.patch('/:id',  requireRole('BUSINESS_OWNER'), updateTemplate);
router.delete('/:id', requireRole('BUSINESS_OWNER'), deleteTemplate);

export default router;
