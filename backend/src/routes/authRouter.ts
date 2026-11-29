import express from 'express';
import * as authController from '../controllers/authController';
import { accountUpdateRateLimiter, loginRateLimiter, registerRateLimiter} from '../middleware/rateLimiter';

const router = express.Router();

// Rotte di autenticazione
router.post('/api/auth/registrazione', registerRateLimiter, authController.registrazione);
router.post('/api/auth/login', loginRateLimiter, authController.login);
router.post('/api/auth/logout', authController.logout);
router.get('/api/auth/utente', authController.getProfile);
router.put('/api/utenti/:id', accountUpdateRateLimiter, authController.updateUtente);

export { router as authRouter };