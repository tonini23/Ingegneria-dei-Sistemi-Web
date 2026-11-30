import { NextFunction, Request, Response } from 'express';
import { GetUtenteVerificato, Utente } from '../utils/auth';

declare global {
    namespace Express {
        interface Request {
            utente?: Utente;
        }
    }
}

// Middleware di autenticazione (Deny-by-Default): verifica JWT + stato utente e token_version sul DB
export const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
    const utente = await GetUtenteVerificato(req, res);
    if (!utente) {
        res.status(401).json({ message: 'Autenticazione richiesta.' });
        return;
    }

    req.utente = utente;
    next();
};

// Middleware RBAC verticale: consente l'accesso solo agli amministratori (A01:2025)
export const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
    if (!req.utente || req.utente.Ruolo !== 'admin') {
        res.status(403).json({ message: 'Accesso riservato agli amministratori.' });
        return;
    }

    next();
};

// Controllo Anti-IDOR orizzontale + bypass admin 
export const isOwnerOrAdmin = (utente: Utente, ownerId: number): boolean => {
    return utente.Id === ownerId || utente.Ruolo === 'admin';
};
