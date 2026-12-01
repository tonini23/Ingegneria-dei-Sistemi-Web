import express from 'express';
import * as authController from '../controllers/authController';
import { requireAuth } from '../middleware/authMiddleware';
import { issueCsrfToken } from '../middleware/csrfMiddleware';
import { accountUpdateRateLimiter, loginRateLimiter, registerRateLimiter} from '../middleware/rateLimiter';

const router = express.Router();

// Endpoint per ottenere il token CSRF (Double Submit Cookie)
router.get('/api/auth/csrf-token', (_req, res) => {
    const csrfToken = issueCsrfToken(res);
    res.json({ csrfToken });
});

// Rotte di autenticazione
router.post('/api/auth/registrazione', registerRateLimiter, authController.registrazione);
router.post('/api/auth/login', loginRateLimiter, authController.login);
router.post('/api/auth/logout', requireAuth, authController.logout);
router.get('/api/auth/utente', requireAuth, authController.getProfile);
router.put('/api/utenti/:id', requireAuth, accountUpdateRateLimiter, authController.updateUtente);

export { router as authRouter };
