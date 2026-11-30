import express from 'express';
import * as serviziController from '../controllers/serviziController';
import { requireAuth } from '../middleware/authMiddleware';

const router = express.Router();

router.post('/api/upload', requireAuth, serviziController.uploadFile);
router.get('/api/upload/:id', requireAuth, serviziController.downloadFile);
router.post('/api/servizi/esterno', requireAuth, serviziController.chiamaServizioEsterno);

export { router as serviziRouter };
