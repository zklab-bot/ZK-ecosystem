import { Router } from 'express';
import authRoutes from './auth.routes';
import workersRoutes from './workers.routes';
import executionsRoutes from './executions.routes';
import leadsRoutes from './leads.routes';
import webhooksRoutes from './webhooks.routes';
import { apiLimiter } from '../middlewares/rate-limiter.middleware';

const router = Router();

// Apply general rate limiter to all API routes
router.use(apiLimiter);

// Route groups
router.use('/auth', authRoutes);
router.use('/workers', workersRoutes);
router.use('/executions', executionsRoutes);
router.use('/leads', leadsRoutes);
router.use('/webhooks', webhooksRoutes);

export default router;
