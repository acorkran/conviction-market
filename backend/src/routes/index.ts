import { Router } from 'express';
import stakerRoutes from './staker';
import marketRoutes from './market';
import dashboardRoutes from './dashboard';
import healthRoutes from './health';

const router = Router();

// Mount route modules
router.use('/staker', stakerRoutes);
router.use('/market', marketRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/health', healthRoutes);

export default router;
