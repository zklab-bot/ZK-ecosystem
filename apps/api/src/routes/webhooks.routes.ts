import { Router } from 'express';
import { WebhooksController } from '../controllers/webhooks.controller';
import { webhookLimiter } from '../middlewares/rate-limiter.middleware';

const router = Router();
const webhooksController = new WebhooksController();

// Webhooks are NOT authenticated via JWT - they use their own validation
// Rate limited to prevent abuse
router.use(webhookLimiter);

router.post(
  '/worker-status',
  webhooksController.workerStatus.bind(webhooksController)
);

router.post(
  '/lead-enrichment',
  webhooksController.leadEnrichment.bind(webhooksController)
);

router.post(
  '/heartbeat',
  webhooksController.heartbeat.bind(webhooksController)
);

export default router;
