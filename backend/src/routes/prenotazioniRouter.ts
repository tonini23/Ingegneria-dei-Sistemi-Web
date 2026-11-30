import express from 'express';
import * as prenotazioniController from '../controllers/prenotazioniController';
import { requireAuth } from '../middleware/authMiddleware';

const router = express.Router();

// Rotte prenotazioni protette da autenticazione
router.get('/api/prenotazioni/:id', requireAuth, prenotazioniController.allPrenotazioni);
router.post('/api/prenotazioni', requireAuth, prenotazioniController.addPrenotazione);
router.put('/api/prenotazioni/:id/prenota', requireAuth, prenotazioniController.prenotaLezione);
router.delete('/api/prenotazioni/:id', requireAuth, prenotazioniController.deletePrenotazione);

// Ricerca disponibilità pubbliche (accessibile anche a Guest; se loggati esclude le proprie)
router.get('/api/disponibilita/cerca', prenotazioniController.cercaDisponibilita);

export { router as prenotazioniRouter };
