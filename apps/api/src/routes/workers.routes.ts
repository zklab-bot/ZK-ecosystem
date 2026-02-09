import { Router } from 'express';
import { WorkersController } from '../controllers/workers.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { executionLimiter } from '../middlewares/rate-limiter.middleware';
import { validate } from '../middlewares/validation.middleware';
import {
  createWorkerSchema,
  updateWorkerSchema,
  executeWorkerSchema,
} from '../validators/worker.validator';

const router = Router();
const workersController = new WorkersController();

// All routes require authentication
router.use(authenticate);

router.get('/', workersController.list.bind(workersController));
router.get('/:id', workersController.getById.bind(workersController));
router.post(
  '/',
  validate(createWorkerSchema),
  workersController.create.bind(workersController)
);
router.patch(
  '/:id',
  validate(updateWorkerSchema),
  workersController.update.bind(workersController)
);
router.delete('/:id', workersController.delete.bind(workersController));

// Execute worker (rate limited)
router.post(
  '/execute',
  executionLimiter,
  validate(executeWorkerSchema),
  workersController.execute.bind(workersController)
);

export default router;
