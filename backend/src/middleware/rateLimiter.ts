import rateLimit from 'express-rate-limit';
import { logSecurityEvent } from '../utils/logger';

// Rate limiter generale su tutte le API (protezione anti-DoS / abuso)
export const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 150,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
        logSecurityEvent({
            eventType: 'RATE_LIMIT_EXCEEDED',
            outcome: 'BLOCKED',
            req,
            details: 'Superato limite generale API',
        });
        res.status(429).json({ message: 'Troppe richieste. Riprova tra qualche minuto.' });
    },
});

// Protezione Brute Force su /api/auth/login (A07:2025)
export const loginRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minuti
    max: 10, // max 10 tentativi per IP nella finestra
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
        logSecurityEvent({
            eventType: 'LOGIN_RATE_LIMITED',
            outcome: 'ALERT',
            req,
            details: 'Superato limite tentativi login per IP',
        });
        res.status(429).json({ message: 'Troppi tentativi di accesso. Riprova tra 15 minuti.' });
    },
});

// Protezione contro abusi e spam su /api/auth/registrazione
export const registerRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
        logSecurityEvent({
            eventType: 'REGISTER_RATE_LIMITED',
            outcome: 'BLOCKED',
            req,
            details: 'Superato limite registrazioni per IP',
        });
        res.status(429).json({ message: 'Troppe richieste di registrazione. Riprova più tardi.' });
    },
});

// Protezione su aggiornamento profilo
export const accountUpdateRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: 'Troppe richieste di modifica account. Riprova più tardi.',
    },
});
