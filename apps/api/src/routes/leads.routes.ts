import { Router } from 'express';
import { LeadsController } from '../controllers/leads.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();
const leadsController = new LeadsController();

router.use(authenticate);

router.get('/', leadsController.list.bind(leadsController));
router.get('/export', leadsController.exportCsv.bind(leadsController));
router.get('/:id', leadsController.getById.bind(leadsController));
router.patch('/:id', leadsController.update.bind(leadsController));
router.delete('/:id', leadsController.delete.bind(leadsController));

export default router;
