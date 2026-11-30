import { Request, Response } from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../utils/db';
import { GetUtenteVerificato } from '../utils/auth';
import { isOwnerOrAdmin } from '../middleware/authMiddleware';
import { addPrenotazioneSchema, cercaDisponibilitaQuerySchema, escapeLike, formatZodError, positiveIntIdSchema} from '../utils/validation';

async function allPrenotazioni(req: Request, res: Response) {
    try {
        const utenteLoggato = req.utente!;
        const parsedId = positiveIntIdSchema.safeParse(req.params.id);
        // Controllo Anti-IDOR (A01:2025): solo il proprietario o un admin può leggere le prenotazioni
        if (!parsedId.success) {
            res.status(400).json({ message: formatZodError(parsedId.error) });
            return;
        }

        const userId = parsedId.data;
        if (!isOwnerOrAdmin(utenteLoggato, userId)) {
            res.status(403).json({ message: 'Non autorizzato a visualizzare le prenotazioni di un altro utente.' });
            return;
        }

        const sql = `
            SELECT 
                p.*, 
                m.Nome AS materia_nome,
                s.Nome AS nome_studente, 
                s.Cognome AS cognome_studente,
                t.Nome AS nome_tutor,
                t.Cognome AS cognome_tutor
            FROM prenotazioni p
            JOIN materie m ON p.id_materia = m.Id
            JOIN utenti t ON p.id_tutor = t.Id
            LEFT JOIN utenti s ON p.id_studente = s.Id
            WHERE p.id_studente = ? OR p.id_tutor = ?
            ORDER BY p.Data DESC, p.Ora DESC
            LIMIT 100
        `;

        const [results] = await pool.promise().execute<RowDataPacket[]>(sql, [userId, userId]);
        res.json(results);
    } catch (error) {
        console.error('Errore DB allPrenotazioni:', error);
        res.status(500).json({ message: 'Errore del server' });
    }
}

async function addPrenotazione(req: Request, res: Response) {
    try {
        const tutorId = req.utente!.Id;
        const parsed = addPrenotazioneSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
            res.status(400).json({ message: formatZodError(parsed.error) });
            return;
        }
        const { id_materia, data, ora, localita } = parsed.data;
        // Query di inserimento nella tabella 'prenotazioni'
        const sql = `
            INSERT INTO prenotazioni (id_tutor, id_materia, Data, Ora, Localita)
            VALUES (?, ?, ?, ?, ?)
        `;

        await pool.promise().execute(sql, [tutorId, id_materia, data, ora, localita]);
        res.status(201).json({ message: 'Prenotazione creata con successo' });
    } catch (error: any) {
        if (error?.code === 'ER_NO_REFERENCED_ROW_2') {
            res.status(400).json({ message: 'Materia selezionata non valida.' });
            return;
        }
        console.error('Errore DB addPrenotazione:', error);
        res.status(500).json({ message: 'Errore salvataggio prenotazione' });
    }
}

async function deletePrenotazione(req: Request, res: Response) {
    try {
        const utenteLoggato = req.utente!;
        const parsedId = positiveIntIdSchema.safeParse(req.params.id);
        if (!parsedId.success) {
            res.status(400).json({ message: formatZodError(parsedId.error) });
            return;
        }
        const id_prenotazione = parsedId.data;

        const [rows] = await pool
            .promise()
            .execute<RowDataPacket[]>(
                'SELECT Id, id_tutor, id_studente FROM prenotazioni WHERE Id = ? LIMIT 1',
                [id_prenotazione]
            );

        if (rows.length === 0) {
            res.status(404).json({ message: 'Prenotazione non trovata o già cancellata' });
            return;
        }

        const prenotazione = rows[0];

        // Anti-IDOR + logica di business:
        // - Il tutor proprietario o un admin elimina l'intero slot
        // - Lo studente prenotato libera lo slot (imposta id_studente = NULL) senza distruggere la disponibilità del tutor
        // - Qualsiasi altro utente riceve 403 Forbidden
        if (isOwnerOrAdmin(utenteLoggato, prenotazione.id_tutor)) {
            await pool.promise().execute('DELETE FROM prenotazioni WHERE Id = ?', [id_prenotazione]);
            res.json({ message: 'Disponibilità eliminata con successo' });
            return;
        }

        if (prenotazione.id_studente === utenteLoggato.Id) {
            await pool
                .promise()
                .execute(
                    'UPDATE prenotazioni SET id_studente = NULL WHERE Id = ? AND id_studente = ?',
                    [id_prenotazione, utenteLoggato.Id]
                );
            res.json({ message: 'Disdetta effettuata con successo' });
            return;
        }

        res.status(403).json({ message: 'Non autorizzato a disdire o eliminare questa prenotazione.' });
    } catch (err) {
        console.error('Errore disdetta:', err);
        res.status(500).json({ message: 'Errore nel database' });
    }
}

async function cercaDisponibilita(req: Request, res: Response) {
    try {
        
        // Rimuoviamo eventuali query param vuoti (es. ?localita=) prima della validazione allow-list
        const rawQuery = Object.fromEntries(
            Object.entries(req.query).filter(([, v]) => v !== '' && v !== undefined)
        );
        const parsed = cercaDisponibilitaQuerySchema.safeParse(rawQuery);
        if (!parsed.success) {
            res.status(400).json({ message: formatZodError(parsed.error) });
            return;
        }

        const { data, id_materia, id_tutor, localita, orderBy } = parsed.data;
        
        // Ottieni l'utente corrente per escludere le sue prenotazioni (se è un tutor)
        const utenteLoggato = await GetUtenteVerificato(req, res);

        let sql = `
            SELECT
                p.Id, p.Data, p.Ora, p.Localita,
                p.id_materia, p.id_tutor,
                m.Nome as materia_nome,
                u.Nome as tutor_nome, u.Cognome as tutor_cognome
            FROM prenotazioni p
            JOIN materie m ON p.id_materia = m.Id
            JOIN utenti u ON p.id_tutor = u.Id
            WHERE p.id_studente IS NULL
        `;

        const params: any[] = [];

        // ESCLUDI le prenotazioni create dal tutor corrente
        if (utenteLoggato) {
            sql += ' AND p.id_tutor != ?';
            params.push(utenteLoggato.Id);
        }

        // Filtri opzionali (mantenuti per compatibilità ma non usati per il matching)
        if (data) { 
            sql += ` AND p.Data = ?`; 
            params.push(data); 
        }
        if (id_materia) { 
            sql += ` AND p.id_materia = ?`; 
            params.push(id_materia); 
        }
        if (id_tutor) { 
            sql += ` AND p.id_tutor = ?`; 
            params.push(id_tutor); 
        }
        if (localita) { 
            sql += ` AND p.Localita LIKE ? ESCAPE '\\\\'`;
            params.push(`%${escapeLike(localita)}%`);
        }

        // Ordina per data e ora più vicine
        const safeOrderColumn = orderBy === 'Ora' ? 'p.Ora ASC, p.Data ASC' : 'p.Data ASC, p.Ora ASC';
        sql += ` ORDER BY ${safeOrderColumn} LIMIT 100`;

        const [results] = await pool.promise().execute<RowDataPacket[]>(sql, params);
        res.json(results);
    } catch (err) {
        console.error('Errore ricerca:', err);
        res.status(500).json({ message: 'Errore server durante la ricerca' });
    }
}


// PRENOTA LA LEZIONE 
async function prenotaLezione(req: Request, res: Response) {
    try {
        const utenteLoggato = req.utente!;
        const parsedId = positiveIntIdSchema.safeParse(req.params.id); // L'ID della lezione da prenotare
        if (!parsedId.success) {
            res.status(400).json({ message: formatZodError(parsedId.error) });
            return;
        }

        const id_prenotazione = parsedId.data;
        // UPDATE atomica: previene race condition (TOCTOU) e impedisce a un tutor di prenotare la propria lezione
        const [result] = await pool
            .promise()
            .execute<ResultSetHeader>(
                'UPDATE prenotazioni SET id_studente = ? WHERE Id = ? AND id_studente IS NULL AND id_tutor != ?',
                [utenteLoggato.Id, id_prenotazione, utenteLoggato.Id]
            );

        if (result.affectedRows === 0) {
            res.status(400).json({ message: 'Lezione non disponibile, inesistente o non prenotabile.' });
            return;
        }

        res.json({ message: 'Prenotazione confermata con successo!' });
    } catch (err) {
        console.error('Errore prenotazione:', err);
        res.status(500).json({ message: 'Errore durante la prenotazione.' });
    }
}

export { allPrenotazioni, addPrenotazione, deletePrenotazione, cercaDisponibilita, prenotaLezione };