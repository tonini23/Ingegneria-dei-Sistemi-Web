import { config } from './utils/config';
import express, { Express, NextFunction, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { prenotazioniRouter } from './routes/prenotazioniRouter';
import { authRouter } from './routes/authRouter';
import { materieRouter } from './routes/materieRouter';
import { utentiRouter } from './routes/utentiRouter';
import { serviziRouter } from './routes/serviziRouter';
import { csrfProtection } from './middleware/csrfMiddleware';
import { apiRateLimiter } from './middleware/rateLimiter';
import { globalErrorHandler, notFoundHandler } from './middleware/errorHandler';
// ---------------------------------------------

// Creazione variabili

const app: Express = express();
const port: number = config.port;

// Difesa in profondità: Security Headers HTTP (A02:2025)
app.disable('x-powered-by');
app.use(
    helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'"],
                styleSrc: ["'self'", "'unsafe-inline'"],
                imgSrc: ["'self'", 'data:'],
                connectSrc: ["'self'"],
                objectSrc: ["'none'"],
                baseUri: ["'self'"],
                frameAncestors: ["'none'"],
            },
        },
        frameguard: { action: 'deny' },
        hsts: config.isProduction
            ? { maxAge: 31536000, includeSubDomains: true, preload: true }
            : false,
        referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    })
);

// CORS esplicito con allow-list dell'origin frontend
app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || origin === config.frontendOrigin) {
                callback(null, true);
                return;
            }
            callback(new Error('CORS_ORIGIN_DENIED'));
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'DELETE'],
        allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    })
);

// Asset statici limitati alle sole immagini 
app.use('/img', express.static(path.resolve(process.cwd(), 'public', 'img')));

// Parser payload con limiti anti-DoS + Cookie parser
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use('/api/upload', express.json({ limit: '3mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// Rotte

// Header anti-caching sulle API autenticate/sensibili (A04:2025 - Client-Side Data Protection)
app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
});

// Rate limiting generale e protezione CSRF su tutte le API
app.use('/api', apiRateLimiter, csrfProtection);

// Health check minimale 
app.get('/', (_req: Request, res: Response) => {
    res.json({ service: 'StudiBO API', status: 'ok' });
});
app.use('/', prenotazioniRouter);
app.use('/', authRouter);
app.use('/', materieRouter);
app.use('/', utentiRouter);
app.use('/', serviziRouter);

// Gestione 404 e gestione errori globale (A10:2025)
app.use(notFoundHandler);
app.use(globalErrorHandler);

// Avvio server solo se eseguito direttamente (permette importazione pulita nei test)
if (require.main === module) {
    app.listen(port, () => {
        console.log(`Server in ascolto alla porta ${port} (${config.nodeEnv})`);
    });
}

export { app };
