import { Router } from 'express';
import {
  createDeveloper,
  deleteDeveloper,
  getDevelopers,
  updateDeveloper,
} from '../controllers/developerController.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticateToken);
router.get('/', getDevelopers);
router.post('/', authorizeRoles('admin', 'manager'), createDeveloper);
router.put('/:id', authorizeRoles('admin', 'manager'), updateDeveloper);
router.delete('/:id', authorizeRoles('admin'), deleteDeveloper);

export default router;
