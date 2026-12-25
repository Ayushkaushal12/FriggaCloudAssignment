import { Router } from 'express';
import {
  createTask,
  deleteTask,
  getTasks,
  updateTask,
} from '../controllers/taskController.js';
import {
  authenticateToken,
  authorizeRoles,
  authorizeTaskUpdate,
  requireTaskAccess,
} from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticateToken);
router.get('/', getTasks);
router.post('/', authorizeRoles('admin', 'manager'), createTask);
router.put('/:id', requireTaskAccess, authorizeTaskUpdate, updateTask);
router.delete('/:id', authorizeRoles('admin', 'manager'), deleteTask);

export default router;
