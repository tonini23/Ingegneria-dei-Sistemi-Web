import { CookieOptions, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { RowDataPacket } from 'mysql2';
import { config } from './config';
import { pool } from './db';

export type RuoloUtente = 'user' | 'admin';

export interface Utente {
    Id: number;
    Nome: string;      
    Cognome: string;   
    Matricola: number; 
    Email: string;
    Ruolo: RuoloUtente;
    token_version?: number;
}

// Claims minimi firmati nel JWT 
export interface SessionPayload {
    Id: number;
    Ruolo: RuoloUtente;
    tv: number; // token_version per invalidazione immediata lato server
}

const COOKIE_NAME = 'studibo_token';
const JWT_ISSUER = 'studibo';
const SESSION_DURATION_MS = 2 * 60 * 60 * 1000; // 2 ore

const getBaseCookieOptions = (): CookieOptions => ({
    httpOnly: true,
    secure: config.isProduction, // In produzione il cookie viaggia solo su HTTPS
    sameSite: 'strict',
    path: '/',
});

export const SetUtente = (
    req: Request,
    res: Response,
    utente: Pick<Utente, 'Id' | 'Ruolo' | 'token_version'>
) => {
    const payload: SessionPayload = {
        Id: utente.Id,
        Ruolo: utente.Ruolo === 'admin' ? 'admin' : 'user',
        tv: utente.token_version ?? 0,
    };

    const accessToken = jwt.sign(payload, config.jwtSecret, {
        algorithm: 'HS256',
        expiresIn: '2h',
        issuer: JWT_ISSUER,
    });

    res.cookie(COOKIE_NAME, accessToken, {
        ...getBaseCookieOptions(),
        maxAge: SESSION_DURATION_MS,
    });
};

export const GetUtente = (req: Request, res: Response): SessionPayload | null => {
    const accessToken = req.cookies?.[COOKIE_NAME];
    if (!accessToken || typeof accessToken !== 'string') return null;

    try {
        const decoded = jwt.verify(accessToken, config.jwtSecret, {
            algorithms: ['HS256'],
            issuer: JWT_ISSUER,
        }) as Partial<SessionPayload>;

        if (
            typeof decoded.Id !== 'number' ||
            (decoded.Ruolo !== 'user' && decoded.Ruolo !== 'admin') ||
            typeof decoded.tv !== 'number'
        ) {
            return null;
        }

        return {
            Id: decoded.Id,
            Ruolo: decoded.Ruolo,
            tv: decoded.tv,
        };
    } catch {
        return null;
    }
};

// Verifica anche contro il DB che l'utente esista ancora e che token_version corrisponda
// (revoca immediata su logout, cambio password/email, cambio ruolo o eliminazione account)
export const GetUtenteVerificato = async (
    req: Request,
    res: Response
): Promise<Utente | null> => {
    const session = GetUtente(req, res);
    if (!session) return null;

    try {
        const [rows] = await pool
            .promise()
            .execute<RowDataPacket[]>(
                'SELECT Id, Nome, Cognome, Matricola, Email, Ruolo, token_version FROM utenti WHERE Id = ? LIMIT 1',
                [session.Id]
            );

        if (!Array.isArray(rows) || rows.length === 0) {
            UnsetUtente(req, res);
            return null;
        }

        const utente = rows[0] as Utente;
        if ((utente.token_version ?? 0) !== session.tv) {
            UnsetUtente(req, res);
            return null;
        }

        return utente;
    } catch {
        // Fail-closed: in caso di errore DB, negare l'autenticazione
        return null;
    }
};

// Funzione per rimuovere il cookie di autenticazione con il tasto logout
export const UnsetUtente = (req: Request, res: Response) => {
    res.clearCookie(COOKIE_NAME, getBaseCookieOptions());
};
