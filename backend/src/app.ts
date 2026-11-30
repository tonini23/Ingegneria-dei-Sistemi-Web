import { config } from './utils/config';
import express, { Express } from "express";
import cookieParser from "cookie-parser";
import type { Request, Response, NextFunction } from 'express'; // <--- Nota "import type" e la riga separata
import { prenotazioniRouter } from './routes/prenotazioniRouter'; 
import { authRouter } from './routes/authRouter';
import { materieRouter } from './routes/materieRouter';
import { utentiRouter } from './routes/utentiRouter';
import { serviziRouter } from './routes/serviziRouter';
// ---------------------------------------------

// Creazione variabili
const app: Express = express()
const port: number = config.port


// Middleware
app.use(express.static('public'));
app.use(express.static('dist-frontend')); 
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use('/api/upload', express.json({ limit: '3mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// Rotte
app.get('/', (req: Request, res: Response) => {
    res.sendFile('index.html', { root: 'public' });
});
app.use('/', prenotazioniRouter);
app.use('/', authRouter);
app.use('/', materieRouter);
app.use('/', utentiRouter);
app.use('/', serviziRouter);

// Gestione rotte non esistenti
app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Content-Type', 'text/plain');
    res.status(404).send('Pagina non trovata');
}); 

// Avvio server
app.listen(port, () => {
    console.log('Server in ascolto alla porta ' + port);
}); 