import { Request, Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../utils/db';
import { GetUtenteVerificato, SetUtente, UnsetUtente, Utente } from '../utils/auth';
import { getPasswordValidationErrors, hashPassword, verifyDummyPassword, verifyPassword } from '../utils/password';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

export const registrazione = async (req: Request, res: Response) => {
    try {
        if (await GetUtenteVerificato(req, res)) {
            res.status(401).json({ message: 'Questa operazione richiede il logout' });
            return;
        }

        const { nome, cognome, matricola, email, password } = req.body ?? {};
        const emailNorm = typeof email === 'string' ? email.trim().toLowerCase() : '';

        // Policy robustezza password lato server (A07:2025)
        const passwordErrors = getPasswordValidationErrors(password);
        if (passwordErrors.length > 0) {
            res.status(400).json({
                message: `Password troppo debole: deve contenere ${passwordErrors.join(', ')}.`,
            });
            return;
        }

        // Controllo duplicati con messaggio generico (anti User Enumeration)
        const [esistenti] = await pool
            .promise()
            .execute<RowDataPacket[]>(
                'SELECT Id FROM utenti WHERE Email = ? OR Matricola = ? LIMIT 1',
                [emailNorm, matricola]
            );

        if (esistenti.length > 0) {
            res.status(400).json({ message: 'Impossibile completare la registrazione con i dati forniti.' });
            return;
        }

        // Hashing Argon2id (A04:2025) e Ruolo fissato a 'user' (anti Mass Assignment)
        const passwordHash = await hashPassword(password);
        const [insert] = await pool
            .promise()
            .execute<ResultSetHeader>(
                'INSERT INTO utenti (Nome, Cognome, Matricola, Email, Password, Ruolo) VALUES (?, ?, ?, ?, ?, ?)',
                [nome, cognome, matricola, emailNorm, passwordHash, 'user']
            );

        // Seleziona solo i campi pubblici 
        const [rows] = await pool
            .promise()
            .execute<RowDataPacket[]>(
                'SELECT Id, Nome, Cognome, Matricola, Email, Ruolo, token_version FROM utenti WHERE Id = ?',
                [insert.insertId]
            );
        const newUtente = rows[0] as Utente;

        SetUtente(req, res, newUtente);
        const { token_version, ...utentePubblico } = newUtente;
        res.status(201).json({ message: 'Utente registrato con successo', utente: utentePubblico });
    } catch (err: any) {
        if (err?.code === 'ER_DUP_ENTRY') {
            res.status(400).json({ message: 'Impossibile completare la registrazione con i dati forniti.' });
            return;
        }
        console.error('Errore registrazione:', err);
        res.status(500).json({ message: 'Errore interno del server' });
    }
};

export const login = async (req: Request, res: Response) => {
    try {
        if (await GetUtenteVerificato(req, res)) {
            res.status(401).json({ message: 'Questa operazione richiede il logout' });
            return;
        }

        const { email, password } = req.body ?? {};
        const emailNorm = typeof email === 'string' ? email.trim().toLowerCase() : '';

        const [results] = await pool
            .promise()
            .execute<RowDataPacket[]>(
                'SELECT Id, Password, Ruolo, token_version, failed_login_attempts, locked_until FROM utenti WHERE Email = ? LIMIT 1',
                [emailNorm]
            );

        const utenteData = results[0];

        // Verifica dummy per tempo di risposta costante
        const isLocked = utenteData?.locked_until && new Date(utenteData.locked_until) > new Date();
        if (!utenteData || isLocked) {
            await verifyDummyPassword(password);
            res.status(401).json({ message: 'Email o password non validi' });
            return;
        }

        // Verifica password (Argon2id + supporto migrazione da vecchi hash bcrypt)
        const { valid, needsRehash } = await verifyPassword(password, utenteData.Password);
        if (!valid) {
            const tentativi = (utenteData.failed_login_attempts ?? 0) + 1;
            const sqlLock =
                tentativi >= MAX_FAILED_ATTEMPTS
                    ? 'UPDATE utenti SET failed_login_attempts = ?, locked_until = DATE_ADD(NOW(), INTERVAL ? MINUTE) WHERE Id = ?'
                    : 'UPDATE utenti SET failed_login_attempts = ? WHERE Id = ?';
            const params =
                tentativi >= MAX_FAILED_ATTEMPTS
                    ? [tentativi, LOCKOUT_MINUTES, utenteData.Id]
                    : [tentativi, utenteData.Id];

            await pool.promise().execute(sqlLock, params);
            res.status(401).json({ message: 'Email o password non validi' });
            return;
        }

        // Login riuscito: azzera lockout e migra ad Argon2id se l'hash era ancora bcrypt
        if (needsRehash) {
            const argonHash = await hashPassword(password);
            await pool
                .promise()
                .execute(
                    'UPDATE utenti SET Password = ?, failed_login_attempts = 0, locked_until = NULL WHERE Id = ?',
                    [argonHash, utenteData.Id]
                );
        } else {
            await pool
                .promise()
                .execute(
                    'UPDATE utenti SET failed_login_attempts = 0, locked_until = NULL WHERE Id = ?',
                    [utenteData.Id]
                );
        }

        SetUtente(req, res, {
            Id: utenteData.Id,
            Ruolo: utenteData.Ruolo,
            token_version: utenteData.token_version,
        });
        res.json({ message: 'Login effettuato con successo' });
    } catch (err) {
        console.error('Errore login:', err);
        res.status(500).json({ message: 'Errore interno del server' });
    }
};

export const logout = async (req: Request, res: Response) => {
    try {
        const utente = await GetUtenteVerificato(req, res);
        if (!utente) {
            res.status(401).json({ message: 'Questa operazione richiede il login' });
            return;
        }

        // Incrementa token_version sul DB: revoca immediata del JWT lato server
        await pool
            .promise()
            .execute('UPDATE utenti SET token_version = token_version + 1 WHERE Id = ?', [utente.Id]);

        UnsetUtente(req, res);
        res.json({ message: 'Logout effettuato con successo' });
    } catch (err) {
        console.error('Errore logout:', err);
        res.status(500).json({ message: 'Errore interno del server' });
    }
};

export const getProfile = async (req: Request, res: Response) => {
    try {
        // Recupera i dati decodificati dal cookie
        const utente = await GetUtenteVerificato(req, res);
        
        // Se il cookie non c'è o è scaduto, restituisci errore 401
        if (!utente) {
            res.status(401).json({ message: 'Nessun utente loggato' });
            return;
        }

        const { token_version, ...utentePubblico } = utente;
        // Restituisci l'oggetto utente (che contiene Id, Nome, ecc.)
        res.json(utentePubblico);
    } catch (err) {
        console.error('Errore recupero profilo:', err);
        res.status(500).json({ message: 'Errore interno del server' });
    }
};

export const updateUtente = async (req: Request, res: Response) => {
    try {
        const utenteLoggato = await GetUtenteVerificato(req, res);
        if (!utenteLoggato) {
            res.status(401).json({ message: 'Autenticazione richiesta.' });
            return;
        }

        const targetId = Number(req.params.id);
        if (utenteLoggato.Id !== targetId && utenteLoggato.Ruolo !== 'admin') {
            res.status(403).json({ message: 'Non autorizzato a modificare questo profilo.' });
            return;
        }

        const { Nome, Cognome, Email, currentPassword } = req.body ?? {};
        const emailNorm = typeof Email === 'string' ? Email.trim().toLowerCase() : '';

        const [rows] = await pool
            .promise()
            .execute<RowDataPacket[]>(
                'SELECT Id, Email, Password, Ruolo, token_version FROM utenti WHERE Id = ? LIMIT 1',
                [targetId]
            );
        const target = rows[0];
        if (!target) {
            res.status(404).json({ message: 'Utente non trovato.' });
            return;
        }

        const emailChanged = emailNorm !== target.Email.toLowerCase();

        // Verifica password attuale prima di modificare un dato sensibile come l'email (A07:2025)
        if (emailChanged && utenteLoggato.Id === targetId) {
            const { valid } = await verifyPassword(currentPassword, target.Password);
            if (!valid) {
                res.status(401).json({ message: "Password attuale richiesta o non corretta per cambiare l'email." });
                return;
            }
        }

        const newTokenVersion = emailChanged ? (target.token_version ?? 0) + 1 : target.token_version ?? 0;

        await pool
            .promise()
            .execute(
                'UPDATE utenti SET Nome = ?, Cognome = ?, Email = ?, token_version = ? WHERE Id = ?',
                [Nome, Cognome, emailNorm, newTokenVersion, targetId]
            );

        // Se è cambiata l'email dell'utente loggato, rigenera il cookie con la nuova token_version
        if (emailChanged && utenteLoggato.Id === targetId) {
            SetUtente(req, res, { Id: target.Id, Ruolo: target.Ruolo, token_version: newTokenVersion });
        }

        res.json({ message: 'Profilo aggiornato con successo!' });
    } catch (err: any) {
        if (err?.code === 'ER_DUP_ENTRY') {
            res.status(400).json({ message: 'Impossibile aggiornare il profilo con i dati forniti.' });
            return;
        }
        console.error('Errore aggiornamento utente:', err);
        res.status(500).json({ message: "Errore durante l'aggiornamento del profilo." });
    }
};
