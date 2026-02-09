import { Router } from 'express';
import { ExecutionsController } from '../controllers/executions.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();
const executionsController = new ExecutionsController();

router.use(authenticate);

router.get('/', executionsController.list.bind(executionsController));
router.get('/:id', executionsController.getById.bind(executionsController));
router.get('/:id/results', executionsController.getResults.bind(executionsController));
router.post('/:id/cancel', executionsController.cancel.bind(executionsController));

export default router;
