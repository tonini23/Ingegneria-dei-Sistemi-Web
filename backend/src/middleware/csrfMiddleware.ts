import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { config } from '../utils/config';
import { logSecurityEvent } from '../utils/logger';

export const CSRF_COOKIE_NAME = 'studibo_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const ALLOWED_ORIGINS = new Set([
    config.frontendOrigin,
    `http://localhost:${config.port}`,
    `http://127.0.0.1:${config.port}`,
]);

export const issueCsrfToken = (res: Response): string => {
    const token = crypto.randomBytes(32).toString('hex');
    res.cookie(CSRF_COOKIE_NAME, token, {
        httpOnly: false, // Deve essere leggibile dal frontend per inviarlo nell'header X-CSRF-Token
        secure: config.isProduction,
        sameSite: 'strict',
        path: '/',
    });
    return token;
};

// Protezione CSRF: Double Submit Cookie (confronto timing-safe) + verifica Origin (A02:2025)
export const csrfProtection = (req: Request, res: Response, next: NextFunction) => {
    if (SAFE_METHODS.has(req.method)) {
        if (!req.cookies?.[CSRF_COOKIE_NAME]) {
            issueCsrfToken(res);
        }
        next();
        return;
    }

    // Verifica Origin (se presente nella richiesta browser)
    const origin = req.headers.origin;
    if (origin && !ALLOWED_ORIGINS.has(origin)) {
        logSecurityEvent({
            eventType: 'CSRF_BLOCKED',
            outcome: 'ALERT',
            req,
            details: `Origin non autorizzata: ${origin}`,
        });
        res.status(403).json({ message: 'Richiesta cross-site non consentita.' });
        return;
    }

    // Verifica Double Submit Cookie 
    const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
    const headerToken = req.headers[CSRF_HEADER_NAME];

    if (typeof cookieToken !== 'string' || typeof headerToken !== 'string' || !cookieToken) {
        logSecurityEvent({
            eventType: 'CSRF_BLOCKED',
            outcome: 'BLOCKED',
            req,
            details: 'Token CSRF mancante',
        });
        res.status(403).json({ message: 'Token CSRF mancante o non valido.' });
        return;
    }

    const cookieBuf = Buffer.from(cookieToken);
    const headerBuf = Buffer.from(headerToken);
    if (cookieBuf.length !== headerBuf.length || !crypto.timingSafeEqual(cookieBuf, headerBuf)) {
        logSecurityEvent({
            eventType: 'CSRF_BLOCKED',
            outcome: 'ALERT',
            req,
            details: 'Token CSRF non corrispondente',
        });
        res.status(403).json({ message: 'Token CSRF mancante o non valido.' });
        return;
    }

    next();
};
