import { Router } from 'express';
import {
  getDashboard,
  getRecommendations,
  getWorkload,
} from '../controllers/analyticsController.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/dashboard', authenticateToken, getDashboard);
router.get('/workload', authenticateToken, getWorkload);
router.get('/recommendations', authenticateToken, authorizeRoles('admin', 'manager'), getRecommendations);

export default router;
