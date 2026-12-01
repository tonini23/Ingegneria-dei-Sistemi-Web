import { NextFunction, Request, Response } from 'express';
import { logSecurityEvent } from '../utils/logger';

// Gestione 404 uniforme in JSON (evita risposte HTML non intenzionali)
export const notFoundHandler = (req: Request, res: Response) => {
    res.status(404).json({ message: 'Risorsa non trovata.' });
};

// Middleware globale gestione errori (A10:2025 - CWE-209: mai esporre stack trace o dettagli interni al client)
export const globalErrorHandler = (
    err: any,
    req: Request,
    res: Response,
    _next: NextFunction
) => {
    if (err?.type === 'entity.too.large') {
        res.status(413).json({ message: 'Dimensione della richiesta superiore al limite consentito.' });
        return;
    }

    if (err instanceof SyntaxError && 'body' in err) {
        res.status(400).json({ message: 'Formato JSON non valido.' });
        return;
    }

    if (err?.message === 'CORS_ORIGIN_DENIED') {
        logSecurityEvent({
            eventType: 'CORS_BLOCKED',
            outcome: 'BLOCKED',
            req,
            details: 'Richiesta da origin non consentita',
        });
        res.status(403).json({ message: 'Origine non autorizzata.' });
        return;
    }

    console.error('Errore non gestito:', err);
    logSecurityEvent({
        eventType: 'UNHANDLED_ERROR',
        outcome: 'FAILURE',
        req,
        details: err?.code || 'Internal server error',
    });

    res.status(500).json({ message: 'Errore interno del server.' });
};
