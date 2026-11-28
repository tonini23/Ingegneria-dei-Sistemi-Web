import mysql from 'mysql2';
import { config } from './config';

// Pool di connessioni MySQL (resiliente a disconnessioni e con limite massimo di connessioni)
export const pool = mysql.createPool({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
});

// Alias di compatibilità per i controller esistenti
export const connection = pool;
