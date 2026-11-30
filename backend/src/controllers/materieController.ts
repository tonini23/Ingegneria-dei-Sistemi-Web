import { Request, Response } from 'express';
import { RowDataPacket } from 'mysql2';
import { pool } from '../utils/db';

async function getAllMaterie(req: Request, res: Response) {
    try {
        const [results] = await pool
            .promise()
            .execute<RowDataPacket[]>('SELECT Id, Nome, Corso FROM materie LIMIT 100');
        res.json(results);
    } catch (error) {
        console.error('Errore recupero materie:', error);
        res.status(500).json({ message: 'Errore del server' });
    }
}

export { getAllMaterie };
