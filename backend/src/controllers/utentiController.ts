import { Request, Response } from 'express';
import { connection } from '../utils/db';
import { QueryError, RowDataPacket } from 'mysql2';

// Principio del minimo privilegio: espone pubblicamente solo i tutor che hanno almeno una disponibilità libera
export const getAllUtenti = (req: Request, res: Response) => {
    const sql = `
        SELECT DISTINCT u.Id, u.Nome, u.Cognome
        FROM utenti u
        INNER JOIN prenotazioni p ON p.id_tutor = u.Id
        WHERE p.id_studente IS NULL
    `;

    connection.query(sql, (error: QueryError | null, results: RowDataPacket[]) => {
        if (error) {
            console.error('Errore recupero utenti:', error);
            res.status(500).json({ message: 'Errore del server' });
        } else {
            res.json(results);
        }
    });
};

// Endpoint amministrativi (protetti lato server dai middleware requireAuth + requireAdmin)
export const getAdminUtenti = (req: Request, res: Response) => {
    const sql = 'SELECT Id, Nome, Cognome, Matricola, Email, Ruolo FROM utenti';

    connection.query(sql, (error: QueryError | null, results: RowDataPacket[]) => {
        if (error) {
            console.error("Errore recupero utenti admin:", error);
            res.status(500).json({ message: 'Errore del server' });
        } else {
            res.json(results);
        }
    });
};

export const updateRuoloUtente = (req: Request, res: Response) => {
    const { id } = req.params;
    const { ruolo } = req.body ?? {};

    // Impedisce ad un amministratore di revocare i propri privilegi (anti self-lockout)
    if (req.utente && req.utente.Id === Number(id) && ruolo !== 'admin') {
        res.status(400).json({ message: 'Non puoi rimuovere il ruolo admin dal tuo stesso account.' });
        return;
    }

    // TODO: query SQL da parametrizzare e validare 
    const sql = `UPDATE utenti SET Ruolo = '${ruolo}' WHERE Id = ${id}`;

    connection.query(sql, (error: QueryError | null) => {
        if (error) {
            console.error("Errore aggiornamento ruolo:", error);
            res.status(500).json({ message: 'Errore del server' });
        } else {
            res.json({ message: 'Ruolo aggiornato' });
        }
    });
};

export const deleteUtente = (req: Request, res: Response) => {
    const { id } = req.params;

    // Impedisce a un amministratore di eliminare il proprio account
    if (req.utente && req.utente.Id === Number(id)) {
        res.status(400).json({ message: 'Non puoi eliminare il tuo stesso account amministratore.' });
        return;
    }

    // TODO: query SQL da parametrizzare e validare (A05)
    const sql = `DELETE FROM utenti WHERE Id = ${id}`;

    connection.query(sql, (error: QueryError | null) => {
        if (error) {
            console.error("Errore eliminazione utente:", error);
            res.status(500).json({ message: 'Errore del server' });
        } else {
            res.json({ message: 'Utente eliminato' });
        }
    });
};