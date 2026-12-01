import { Request, Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../utils/db';
import { logSecurityEvent } from '../utils/logger';
import { formatZodError, positiveIntIdSchema, updateRuoloSchema} from '../utils/validation';

// Principio del minimo privilegio + LIMIT (A01/A05:2025)
export const getAllUtenti = async (req: Request, res: Response) => {
    try {
        const sql = `
            SELECT DISTINCT u.Id, u.Nome, u.Cognome
            FROM utenti u
            INNER JOIN prenotazioni p ON p.id_tutor = u.Id
            WHERE p.id_studente IS NULL
            LIMIT 100
        `;
        const [results] = await pool.promise().execute<RowDataPacket[]>(sql);
        res.json(results);
    } catch (error) {
        console.error('Errore recupero utenti:', error);
        res.status(500).json({ message: 'Errore del server' });
    }
};

// Endpoint amministrativi (protetti da requireAuth + requireAdmin + Prepared Statements)
export const getAdminUtenti = async (req: Request, res: Response) => {
    try {
        const sql = 'SELECT Id, Nome, Cognome, Matricola, Email, Ruolo FROM utenti LIMIT 100';
        const [results] = await pool.promise().execute<RowDataPacket[]>(sql);
        res.json(results);
    } catch (error) {
        console.error('Errore recupero utenti admin:', error);
        res.status(500).json({ message: 'Errore del server' });
    }
};

export const updateRuoloUtente = async (req: Request, res: Response) => {
    try {
        const parsedId = positiveIntIdSchema.safeParse(req.params.id);
        if (!parsedId.success) {
            res.status(400).json({ message: formatZodError(parsedId.error) });
            return;
        }

        // Validazione allow-list sul ruolo ('user' | 'admin') - A05:2025
        const parsedBody = updateRuoloSchema.safeParse(req.body ?? {});
        if (!parsedBody.success) {
            res.status(400).json({ message: formatZodError(parsedBody.error) });
            return;
        }

        const targetId = parsedId.data;
        const { ruolo } = parsedBody.data;

        if (req.utente && req.utente.Id === targetId && ruolo !== 'admin') {
            res.status(400).json({ message: 'Non puoi rimuovere il ruolo admin dal tuo stesso account.' });
            return;
        }

        // Prepared Statement (elimina SQL Injection) + revoca immediata dei JWT dell'utente modificato
        const [result] = await pool
            .promise()
            .execute<ResultSetHeader>(
                'UPDATE utenti SET Ruolo = ?, token_version = token_version + 1 WHERE Id = ?',
                [ruolo, targetId]
            );

        if (result.affectedRows === 0) {
            res.status(404).json({ message: 'Utente non trovato.' });
            return;
        }

        logSecurityEvent({
            eventType: 'ADMIN_ROLE_CHANGED',
            outcome: 'SUCCESS',
            req,
            targetResource: `utente:${targetId}`,
            details: `Nuovo ruolo assegnato: ${ruolo}`,
        });
        res.json({ message: 'Ruolo aggiornato' });
    } catch (error) {
        console.error('Errore aggiornamento ruolo:', error);
        res.status(500).json({ message: 'Errore del server' });
    }
};

export const deleteUtente = async (req: Request, res: Response) => {
    try {
        const parsedId = positiveIntIdSchema.safeParse(req.params.id);
        if (!parsedId.success) {
            res.status(400).json({ message: formatZodError(parsedId.error) });
            return;
        }

        const targetId = parsedId.data;

        if (req.utente && req.utente.Id === targetId) {
            res.status(400).json({ message: 'Non puoi eliminare il tuo stesso account amministratore.' });
            return;
        }

        // Prepared Statement (elimina SQL Injection) + controllo affectedRows
        const [result] = await pool
            .promise()
            .execute<ResultSetHeader>('DELETE FROM utenti WHERE Id = ?', [targetId]);

        if (result.affectedRows === 0) {
            res.status(404).json({ message: 'Utente non trovato.' });
            return;
        }

        logSecurityEvent({
            eventType: 'ADMIN_USER_DELETED',
            outcome: 'SUCCESS',
            req,
            targetResource: `utente:${targetId}`,
            details: 'Account eliminato da amministratore',
        });
        res.json({ message: 'Utente eliminato' });
    } catch (error) {
        console.error('Errore eliminazione utente:', error);
        res.status(500).json({ message: 'Errore del server' });
    }
};