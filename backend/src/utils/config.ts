import dotenv from 'dotenv';
import path from 'path';

// Carica backend/.env indipendentemente dalla working directory di avvio
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const requireEnv = (name: string): string => {
    const value = process.env[name]?.trim();
    if (!value) {
        throw new Error(`[CONFIG] Variabile d'ambiente obbligatoria mancante: ${name}`);
    }
    return value;
};

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = requireEnv('JWT_SECRET');

if (jwtSecret.length < 32) {
    throw new Error('[CONFIG] JWT_SECRET troppo corto: deve essere lungo almeno 32 caratteri.');
}

const dbUser = requireEnv('DB_USER');
const dbPassword = process.env.DB_PASSWORD ?? '';

if (dbUser === 'root') {
    console.warn('[CONFIG WARNING] Connessione DB configurata come "root": usare un utente a privilegio minimo (es. studibo_app).');
}
if (nodeEnv === 'production' && !dbPassword) {
    throw new Error('[CONFIG] DB_PASSWORD è obbligatoria in ambiente di produzione.');
}

export const config = {
    nodeEnv,
    isProduction: nodeEnv === 'production',
    port: Number(process.env.PORT) || 3001,
    frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
    jwtSecret,
    externalApiKey: requireEnv('EXTERNAL_API_KEY'),
    db: {
        host: requireEnv('DB_HOST'),
        port: Number(process.env.DB_PORT) || 3306,
        user: dbUser,
        password: dbPassword,
        database: requireEnv('DB_NAME'),
    },
} as const;
