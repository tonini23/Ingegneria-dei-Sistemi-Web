import express from 'express';
import * as utentiController from '../controllers/utentiController';
import { requireAdmin, requireAuth } from '../middleware/authMiddleware';

const router = express.Router();

router.get('/api/utenti', utentiController.getAllUtenti);
router.get('/api/admin/utenti', requireAuth, requireAdmin, utentiController.getAdminUtenti);
router.put('/api/admin/utenti/:id/ruolo', requireAuth, requireAdmin, utentiController.updateRuoloUtente);
router.delete('/api/admin/utenti/:id', requireAuth, requireAdmin, utentiController.deleteUtente);

export { router as utentiRouter };