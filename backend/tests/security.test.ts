import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';
import request from 'supertest';

// Configura variabili d'ambiente di test prima di importare app/config
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'a'.repeat(64);
process.env.EXTERNAL_API_KEY = process.env.EXTERNAL_API_KEY || 'test_external_key';
process.env.DB_HOST = process.env.DB_HOST || 'localhost';
process.env.DB_USER = process.env.DB_USER || 'studibo_app';
process.env.DB_NAME = process.env.DB_NAME || 'studibo';

import { app } from '../src/app';
import { pool } from '../src/utils/db';
import { config } from '../src/utils/config';
import { hashPassword, isStrongPassword, verifyPassword } from '../src/utils/password';
import { escapeLike } from '../src/utils/validation';
import { sanitizeLogValue } from '../src/utils/logger';

// Utenti mock in memoria per rendere la suite deterministica ed eseguibile anche senza MySQL attivo
const MOCK_USERS: Record<number, any> = {
    1: {
        Id: 1,
        Nome: 'Andrea',
        Cognome: 'Tonini',
        Matricola: 1146765,
        Email: 'andrea.tonini4@studio.unibo.it',
        Password: '$argon2id$v=19$m=19456,t=2,p=1$yUxB+f1GTOZkfHM+fe2W6A$aAWy+odR8MruTU3LGhiTUXsfQ7c0doiBdUYElDwwMJc',
        Ruolo: 'admin',
        token_version: 2,
        failed_login_attempts: 0,
        locked_until: null,
    },
    2: {
        Id: 2,
        Nome: 'Marco',
        Cognome: 'Rossi',
        Matricola: 1234567,
        Email: 'marco.rossi@studio.unibo.it',
        Password: '$argon2id$v=19$m=19456,t=2,p=1$JU7pnUh3Zt24Tn9ICmmKnQ$2iC/IjuP3Mgz2m360rEPndgGK9l4A/2G3xfa9IZu2c4',
        Ruolo: 'user',
        token_version: 1,
        failed_login_attempts: 0,
        locked_until: null,
    },
    3: {
        Id: 3,
        Nome: 'Giulia',
        Cognome: 'Bianchi',
        Matricola: 2345678,
        Email: 'giulia.bianchi@studio.unibo.it',
        Password: '$argon2id$v=19$m=19456,t=2,p=1$WMeGj6flG9M1D8lwgfMq3g$DpddCl3ZcWxg5GK0PeinGib9thXvxAwl+qS4RUUJyXI',
        Ruolo: 'user',
        token_version: 1,
        failed_login_attempts: 5,
        // Account bloccato per testare Account Lockout + Anti User Enumeration
        locked_until: new Date(Date.now() + 10 * 60 * 1000),
    },
};

const signSessionCookie = (userId: number, ruolo: 'user' | 'admin', tv: number): string => {
    const token = jwt.sign({ Id: userId, Ruolo: ruolo, tv }, config.jwtSecret, {
        algorithm: 'HS256',
        expiresIn: '2h',
        issuer: 'studibo',
    });
    return `studibo_token=${token}`;
};

// Helper per ottenere cookie + header CSRF validi
const getCsrfContext = async () => {
    const res = await request(app).get('/api/auth/csrf-token');
    const csrfToken: string = res.body.csrfToken;
    return {
        csrfToken,
        csrfCookie: `studibo_csrf=${csrfToken}`,
    };
};

// File temporaneo per test integrità SHA-256 (A08:2025) e tracciamento file creati nei test
const TAMPERED_FILE_NAME = `test-tampered-${crypto.randomUUID()}.pdf`;
const UPLOAD_DIR = path.resolve(process.cwd(), 'storage', 'uploads');
const createdStoredFiles: string[] = [];

describe('StudiBO Security Test Suite (OWASP Top 10:2025)', () => {
    let originalPromise: typeof pool.promise;

    before(async () => {
        await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });
        await fs.promises.writeFile(path.join(UPLOAD_DIR, TAMPERED_FILE_NAME), Buffer.from('%PDF-1.4 tampered'));

        // Intercetta pool.promise().execute con risposte deterministiche in memoria
        originalPromise = pool.promise.bind(pool);
        (pool as any).promise = () => ({
            execute: async (sql: string, params: any[] = []) => {
                const q = sql.trim();

                if (q.startsWith('INSERT INTO audit_logs')) {
                    return [{ affectedRows: 1, insertId: 1 }, []];
                }

                if (q.startsWith('SELECT Id, Nome, Cognome, Matricola, Email, Ruolo, token_version FROM utenti WHERE Id = ?')) {
                    const user = MOCK_USERS[Number(params[0])];
                    return [user ? [user] : [], []];
                }

                if (q.startsWith('SELECT Id, Email, Password, Ruolo, token_version FROM utenti WHERE Id = ?')) {
                    const user = MOCK_USERS[Number(params[0])];
                    return [user ? [user] : [], []];
                }

                if (q.startsWith('SELECT Id FROM utenti WHERE Email = ? OR Matricola = ?')) {
                    const found = Object.values(MOCK_USERS).find(
                        (u) => u.Email === params[0] || u.Matricola === Number(params[1])
                    );
                    return [found ? [{ Id: found.Id }] : [], []];
                }

                if (q.startsWith('SELECT Id, Password, Ruolo, token_version, failed_login_attempts, locked_until FROM utenti WHERE Email = ?')) {
                    const found = Object.values(MOCK_USERS).find((u) => u.Email === params[0]);
                    return [found ? [found] : [], []];
                }

                if (q.startsWith('SELECT Id, id_tutor, id_studente FROM prenotazioni WHERE Id = ?')) {
                    return [[{ Id: 5, id_tutor: 3, id_studente: 1 }], []];
                }

                if (q.startsWith('UPDATE prenotazioni SET id_studente = ? WHERE Id = ? AND id_studente IS NULL AND id_tutor != ?')) {
                    // Simula self-booking o slot già prenotato (affectedRows: 0)
                    return [{ affectedRows: 0 }, []];
                }

                if (q.startsWith('INSERT INTO uploaded_files')) {
                    createdStoredFiles.push(String(params[1]));
                    return [{ affectedRows: 1, insertId: 99 }, []];
                }

                if (q.startsWith('SELECT Id, owner_id, stored_name, original_name, mime_type, sha256_hash FROM uploaded_files WHERE Id = ?')) {
                    const fileId = Number(params[0]);
                    if (fileId === 1) {
                        return [[{
                            Id: 1,
                            owner_id: 1,
                            stored_name: TAMPERED_FILE_NAME,
                            original_name: 'documento.pdf',
                            mime_type: 'application/pdf',
                            // Hash volutamente errato per simulare manomissione su disco
                            sha256_hash: '0'.repeat(64),
                        }], []];
                    }
                    return [[], []];
                }

                return [[], []];
            },
        });
    });

    after(async () => {
        (pool as any).promise = originalPromise;
        await fs.promises.rm(path.join(UPLOAD_DIR, TAMPERED_FILE_NAME), { force: true });
        for (const storedName of createdStoredFiles) {
            await fs.promises.rm(path.join(UPLOAD_DIR, storedName), { force: true });
        }
        pool.end();
    });

    // --- A04:2025 Cryptographic Failures ---
    describe('A04:2025 - Cryptographic Failures', () => {
        it('usa Argon2id (19 MiB, 2 iterazioni, parallelismo 1) con salt univoco', async () => {
            const h1 = await hashPassword('PasswordMoltoSicura2026!!');
            const h2 = await hashPassword('PasswordMoltoSicura2026!!');

            assert.match(h1, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
            assert.notEqual(h1, h2, 'Due hash della stessa password devono avere salt diversi');

            const ok = await verifyPassword('PasswordMoltoSicura2026!!', h1);
            const ko = await verifyPassword('PasswordSbagliata2026!!', h1);
            assert.equal(ok, true);
            assert.equal(ko, false);
        });

        it('rifiuta JWT firmati con segreto errato o algoritmo manomesso', async () => {
            const forged = jwt.sign({ Id: 1, Ruolo: 'admin', tv: 2 }, 'segreto_sbagliato');
            const res = await request(app)
                .get('/api/auth/utente')
                .set('Cookie', [`studibo_token=${forged}`]);

            assert.equal(res.status, 401);
        });
    });

    // --- A07:2025 Authentication Failures ---
    describe('A07:2025 - Authentication Failures', () => {
        it('impone policy password robusta (16+ char, 2 maiuscole, 2 cifre, 2 speciali)', () => {
            assert.equal(isStrongPassword('123456'), false);
            assert.equal(isStrongPassword('solo_minuscole_lunghe_12!!'), false);
            assert.equal(isStrongPassword('DUE_MAIUSCOLE_NO_NUMERI!!'), false);
            assert.equal(isStrongPassword('DueMaiuscole12SenzaSpeciali'), false);
            assert.equal(isStrongPassword('PasswordSicura2026!!'), true);
        });

        it('rifiuta registrazione con password debole (400)', async () => {
            const { csrfToken, csrfCookie } = await getCsrfContext();
            const res = await request(app)
                .post('/api/auth/registrazione')
                .set('Cookie', [csrfCookie])
                .set('X-CSRF-Token', csrfToken)
                .send({
                    nome: 'Luigi',
                    cognome: 'Verdi',
                    matricola: '98765432',
                    email: 'luigi.nuovo@studio.unibo.it',
                    password: 'debole',
                });

            assert.equal(res.status, 400);
        });

        it('previene User Enumeration in registrazione con messaggio generico su email già esistente (400)', async () => {
            const { csrfToken, csrfCookie } = await getCsrfContext();
            const res = await request(app)
                .post('/api/auth/registrazione')
                .set('Cookie', [csrfCookie])
                .set('X-CSRF-Token', csrfToken)
                .send({
                    nome: 'Andrea',
                    cognome: 'Tonini',
                    matricola: '99999999',
                    email: 'andrea.tonini4@studio.unibo.it',
                    password: 'PasswordSicura2026!!',
                });

            assert.equal(res.status, 400);
            assert.doesNotMatch(String(res.body.message), /già registrata/i);
        });

        it('blocca account in lockout e usa lo stesso messaggio generico di un utente inesistente (401)', async () => {
            const { csrfToken, csrfCookie } = await getCsrfContext();

            const lockedRes = await request(app)
                .post('/api/auth/login')
                .set('Cookie', [csrfCookie])
                .set('X-CSRF-Token', csrfToken)
                .send({ email: 'giulia.bianchi@studio.unibo.it', password: 'TutorDemo2026!!@@' });

            const unknownRes = await request(app)
                .post('/api/auth/login')
                .set('Cookie', [csrfCookie])
                .set('X-CSRF-Token', csrfToken)
                .send({ email: 'inesistente@studio.unibo.it', password: 'PasswordSicura2026!!' });

            assert.equal(lockedRes.status, 401);
            assert.equal(unknownRes.status, 401);
            assert.equal(lockedRes.body.message, unknownRes.body.message);
        });

        it('richiede verifica della password attuale per modificare la propria email (401)', async () => {
            const userCookie = signSessionCookie(2, 'user', 1);
            const { csrfToken, csrfCookie } = await getCsrfContext();

            const res = await request(app)
                .put('/api/utenti/2')
                .set('Cookie', [userCookie, csrfCookie])
                .set('X-CSRF-Token', csrfToken)
                .send({
                    Nome: 'Marco',
                    Cognome: 'Rossi',
                    Email: 'nuova.email@studio.unibo.it',
                });

            assert.equal(res.status, 401);
        });

        it('invalida immediatamente JWT con token_version obsoleta (revoca sessione)', async () => {
            const staleCookie = signSessionCookie(2, 'user', 0); // DB ha token_version = 1
            const res = await request(app)
                .get('/api/auth/utente')
                .set('Cookie', [staleCookie]);

            assert.equal(res.status, 401);
        });
    });

    // --- A01:2025 Broken Access Control: RBAC & Anti-IDOR ---
    describe('A01:2025 - Broken Access Control (RBAC & IDOR)', () => {
        it('blocca accesso anonimo agli endpoint admin (401)', async () => {
            const res = await request(app).get('/api/admin/utenti');
            assert.equal(res.status, 401);
        });

        it('blocca Privilege Escalation verticale di un utente standard su /api/admin/* (403)', async () => {
            const userCookie = signSessionCookie(2, 'user', 1);
            const { csrfToken, csrfCookie } = await getCsrfContext();

            const listRes = await request(app)
                .get('/api/admin/utenti')
                .set('Cookie', [userCookie]);
            assert.equal(listRes.status, 403);

            const promoteRes = await request(app)
                .put('/api/admin/utenti/2/ruolo')
                .set('Cookie', [userCookie, csrfCookie])
                .set('X-CSRF-Token', csrfToken)
                .send({ ruolo: 'admin' });
            assert.equal(promoteRes.status, 403);
        });

        it('impedisce a un amministratore di auto-eliminarsi o declassarsi (400)', async () => {
            const adminCookie = signSessionCookie(1, 'admin', 2);
            const { csrfToken, csrfCookie } = await getCsrfContext();

            const selfDelete = await request(app)
                .delete('/api/admin/utenti/1')
                .set('Cookie', [adminCookie, csrfCookie])
                .set('X-CSRF-Token', csrfToken);
            assert.equal(selfDelete.status, 400);

            const selfDemote = await request(app)
                .put('/api/admin/utenti/1/ruolo')
                .set('Cookie', [adminCookie, csrfCookie])
                .set('X-CSRF-Token', csrfToken)
                .send({ ruolo: 'user' });
            assert.equal(selfDemote.status, 400);
        });

        it('blocca IDOR orizzontale su prenotazioni, profilo e file altrui (403)', async () => {
            const userCookie = signSessionCookie(2, 'user', 1);
            const { csrfToken, csrfCookie } = await getCsrfContext();

            // Lettura prenotazioni utente 1 da parte dell'utente 2
            const readRes = await request(app)
                .get('/api/prenotazioni/1')
                .set('Cookie', [userCookie]);
            assert.equal(readRes.status, 403);

            // Modifica profilo utente 1 da parte dell'utente 2
            const updateRes = await request(app)
                .put('/api/utenti/1')
                .set('Cookie', [userCookie, csrfCookie])
                .set('X-CSRF-Token', csrfToken)
                .send({ Nome: 'Hacked', Cognome: 'User', Email: 'hacked@evil.com' });
            assert.equal(updateRes.status, 403);

            // Cancellazione prenotazione 5 (tutor 3, studente 1) da parte dell'utente 2
            const delRes = await request(app)
                .delete('/api/prenotazioni/5')
                .set('Cookie', [userCookie, csrfCookie])
                .set('X-CSRF-Token', csrfToken);
            assert.equal(delRes.status, 403);

            // Download file dell'utente 1 da parte dell'utente 2
            const fileRes = await request(app)
                .get('/api/upload/1')
                .set('Cookie', [userCookie]);
            assert.equal(fileRes.status, 403);
        });

        it('blocca prenotazione di lezione non disponibile o del proprio stesso tutor (400)', async () => {
            const adminCookie = signSessionCookie(1, 'admin', 2);
            const { csrfToken, csrfCookie } = await getCsrfContext();

            const res = await request(app)
                .put('/api/prenotazioni/1/prenota')
                .set('Cookie', [adminCookie, csrfCookie])
                .set('X-CSRF-Token', csrfToken);
            assert.equal(res.status, 400);
        });
    });

    // --- A05:2025 Injection & Allow-List Validation ---
    describe('A05:2025 - Injection & Input Validation', () => {
        it('blocca payload SQL Injection e ruoli fuori allow-list sugli endpoint admin (400)', async () => {
            const adminCookie = signSessionCookie(1, 'admin', 2);
            const { csrfToken, csrfCookie } = await getCsrfContext();

            const sqliRole = await request(app)
                .put('/api/admin/utenti/2/ruolo')
                .set('Cookie', [adminCookie, csrfCookie])
                .set('X-CSRF-Token', csrfToken)
                .send({ ruolo: "admin', Nome='pwned" });
            assert.equal(sqliRole.status, 400);

            const sqliDelete = await request(app)
                .delete('/api/admin/utenti/2 OR 1=1')
                .set('Cookie', [adminCookie, csrfCookie])
                .set('X-CSRF-Token', csrfToken);
            assert.equal(sqliDelete.status, 400);
        });

        it('blocca campi extra non previsti (Mass Assignment) via schema strict (400)', async () => {
            const { csrfToken, csrfCookie } = await getCsrfContext();
            const res = await request(app)
                .post('/api/auth/registrazione')
                .set('Cookie', [csrfCookie])
                .set('X-CSRF-Token', csrfToken)
                .send({
                    nome: 'Luigi',
                    cognome: 'Verdi',
                    matricola: '12345678',
                    email: 'luigi.verdi@studio.unibo.it',
                    password: 'PasswordSicura2026!!',
                    Ruolo: 'admin',
                });

            assert.equal(res.status, 400);
        });

        it('escapa correttamente i metacaratteri LIKE', () => {
            assert.equal(escapeLike('100%_test\\a'), '100\\%\\_test\\\\a');
        });
    });

    // --- A01 / A05 / A08:2025 Upload Sicuro & Integrità SHA-256 ---
    describe('A01/A05/A08:2025 - Upload File & Data Integrity', () => {
        it('blocca file HTML/script spacciati per PNG tramite verifica Magic Bytes (400)', async () => {
            const userCookie = signSessionCookie(2, 'user', 1);
            const { csrfToken, csrfCookie } = await getCsrfContext();

            const fakePng = Buffer.from('<script>alert(1)</script>').toString('base64');
            const res = await request(app)
                .post('/api/upload')
                .set('Cookie', [userCookie, csrfCookie])
                .set('X-CSRF-Token', csrfToken)
                .send({ filename: '../../evil.png', content: fakePng });

            assert.equal(res.status, 400);
        });

        it('neutralizza Path Traversal salvando un PNG valido con UUID dentro storage/uploads e calcola SHA-256 (201)', async () => {
            const userCookie = signSessionCookie(2, 'user', 1);
            const { csrfToken, csrfCookie } = await getCsrfContext();

            const validPngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]).toString('base64');
            const res = await request(app)
                .post('/api/upload')
                .set('Cookie', [userCookie, csrfCookie])
                .set('X-CSRF-Token', csrfToken)
                .send({ filename: '../../app.png', content: validPngHeader });

            assert.equal(res.status, 201);
            assert.equal(res.body.file.originalName, 'app.png');
            assert.match(res.body.file.sha256, /^[a-f0-9]{64}$/);
            assert.equal(createdStoredFiles.length, 1);
            assert.match(createdStoredFiles[0], /^[a-f0-9-]+\.png$/);
        });

        it('rileva e blocca download di file con integrità SHA-256 compromessa (500)', async () => {
            const adminCookie = signSessionCookie(1, 'admin', 2);
            const res = await request(app)
                .get('/api/upload/1')
                .set('Cookie', [adminCookie]);

            assert.equal(res.status, 500);
            assert.match(res.body.message, /integrità/i);
        });
    });

    // --- A01:2025 Anti-SSRF ---
    describe('A01:2025 - Server-Side Request Forgery (SSRF)', () => {
        it('blocca richieste HTTP non sicure verso localhost (400) e host fuori allow-list (403)', async () => {
            const userCookie = signSessionCookie(2, 'user', 1);
            const { csrfToken, csrfCookie } = await getCsrfContext();

            const httpLocal = await request(app)
                .post('/api/servizi/esterno')
                .set('Cookie', [userCookie, csrfCookie])
                .set('X-CSRF-Token', csrfToken)
                .send({ url: 'http://127.0.0.1:3001/api/admin/utenti' });
            assert.equal(httpLocal.status, 400);

            const metadataIp = await request(app)
                .post('/api/servizi/esterno')
                .set('Cookie', [userCookie, csrfCookie])
                .set('X-CSRF-Token', csrfToken)
                .send({ url: 'https://169.254.169.254/latest/meta-data/' });
            assert.equal(metadataIp.status, 403);

            const evilHost = await request(app)
                .post('/api/servizi/esterno')
                .set('Cookie', [userCookie, csrfCookie])
                .set('X-CSRF-Token', csrfToken)
                .send({ url: 'https://attacker.example.com/steal-key' });
            assert.equal(evilHost.status, 403);
        });
    });

    // --- A02:2025 Security Headers, CORS, CSRF & Anti-Caching ---
    describe('A02:2025 - Security Misconfiguration, CORS & CSRF', () => {
        it('imposta Security Headers (CSP, XFO, nosniff), nasconde X-Powered-By e imposta anti-cache su /api', async () => {
            const res = await request(app).get('/api/auth/csrf-token');

            assert.equal(res.headers['x-powered-by'], undefined);
            assert.equal(res.headers['x-frame-options'], 'DENY');
            assert.equal(res.headers['x-content-type-options'], 'nosniff');
            assert.ok(res.headers['content-security-policy']);
            assert.match(String(res.headers['cache-control']), /no-store/);
        });

        it('blocca richieste da Origin CORS non autorizzata (403)', async () => {
            const res = await request(app)
                .get('/api/auth/csrf-token')
                .set('Origin', 'https://evil.example.com');

            assert.equal(res.status, 403);
        });

        it('blocca richieste state-changing prive di token CSRF valido (403)', async () => {
            const res = await request(app)
                .post('/api/auth/login')
                .send({ email: 'marco.rossi@studio.unibo.it', password: 'StudenteDemo2026!!' });

            assert.equal(res.status, 403);
        });
    });

    // --- A09 & A10:2025 Logging & Exceptional Conditions ---
    describe('A09/A10:2025 - Logging Sanitization & Error Handling', () => {
        it('rimuove caratteri CR/LF per prevenire Log Injection (CWE-117)', () => {
            const cleaned = sanitizeLogValue('utente\r\n[SECURITY ALERT] finto');
            assert.equal(cleaned.includes('\r'), false);
            assert.equal(cleaned.includes('\n'), false);
        });

        it('gestisce JSON malformato senza esporre stack trace (400)', async () => {
            const { csrfToken, csrfCookie } = await getCsrfContext();
            const res = await request(app)
                .post('/api/auth/login')
                .set('Cookie', [csrfCookie])
                .set('X-CSRF-Token', csrfToken)
                .set('Content-Type', 'application/json')
                .send('{"email": "broken');

            assert.equal(res.status, 400);
            assert.equal(res.body.stack, undefined);
        });
    });
});
