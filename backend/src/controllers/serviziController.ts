import { Request, Response } from 'express';
import crypto from 'crypto';
import dns from 'dns';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { config } from '../utils/config';
import { pool } from '../utils/db';
import { isOwnerOrAdmin } from '../middleware/authMiddleware';
import { logSecurityEvent } from '../utils/logger';
import { externalServiceSchema, formatZodError, positiveIntIdSchema, uploadFileSchema} from '../utils/validation';

// Directory di storage fuori da public/
const UPLOAD_DIR = path.resolve(process.cwd(), 'storage', 'uploads');
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_EXTERNAL_RESPONSE_BYTES = 200 * 1024; // 200 KB

// Allow-list dei domini consentiti per chiamate esterne (Anti-SSRF - A01:2025)
const ALLOWED_EXTERNAL_HOSTS = new Set(['jsonplaceholder.typicode.com']);

interface DetectedFileType {
    ext: '.png' | '.jpg' | '.pdf';
    mime: 'image/png' | 'image/jpeg' | 'application/pdf';
    allowedInputExts: string[];
}

// Verifica dei Magic Bytes reali del file (non ci si fida di estensione o MIME del client)
const detectRealFileType = (buffer: Buffer): DetectedFileType | null => {
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if ( buffer.length >= 8 &&
        buffer[0] === 0x89 && buffer[1] === 0x50 &&
        buffer[2] === 0x4e && buffer[3] === 0x47 &&
        buffer[4] === 0x0d && buffer[5] === 0x0a &&
        buffer[6] === 0x1a && buffer[7] === 0x0a) {
        return { ext: '.png', mime: 'image/png', allowedInputExts: ['.png'] };
    }

    // JPEG: FF D8 FF
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return { ext: '.jpg', mime: 'image/jpeg', allowedInputExts: ['.jpg', '.jpeg'] };
    }

    // PDF: %PDF-
    if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
        return { ext: '.pdf', mime: 'application/pdf', allowedInputExts: ['.pdf'] };
    }

    return null;
};

const computeSha256Hex = (buffer: Buffer): string => {
    return crypto.createHash('sha256').update(buffer).digest('hex');
};

// Controlla se un IP IPv4/IPv6 appartiene a reti private, loopback o link-local (Anti-SSRF)
const isPrivateOrReservedIp = (ip: string): boolean => {
    if (ip.startsWith('::ffff:')) {
        return isPrivateOrReservedIp(ip.slice(7));
    }

    if (net.isIPv4(ip)) {
        const parts = ip.split('.').map(Number);
        const [a, b] = parts;
        return (
            a === 0 || // 0.0.0.0/8
            a === 10 || // 10.0.0.0/8
            a === 127 || // 127.0.0.0/8 (loopback)
            (a === 100 && b >= 64 && b <= 127) || // 100.64.0.0/10 (CGNAT)
            (a === 169 && b === 254) || // 169.254.0.0/16 (link-local / cloud metadata IMDS)
            (a === 172 && b >= 16 && b <= 31) || // 172.16.0.0/12
            (a === 192 && b === 168) || // 192.168.0.0/16
            a >= 224 // multicast & reserved
        );
    }

    if (net.isIPv6(ip)) {
        const normalized = ip.toLowerCase();
        return (
            normalized === '::1' ||
            normalized === '::' ||
            normalized.startsWith('fc') ||
            normalized.startsWith('fd') || // fc00::/7 (ULA)
            normalized.startsWith('fe8') ||
            normalized.startsWith('fe9') ||
            normalized.startsWith('fea') ||
            normalized.startsWith('feb') || // fe80::/10 (link-local)
            normalized.startsWith('ff') // multicast
        );
    }

    return true; // Fail-closed se formato sconosciuto
};

// g. Upload sicuro: autenticazione, limite dimensione, magic bytes, nome UUID, storage isolato e SHA-256 (A01/A05/A08)
export const uploadFile = async (req: Request, res: Response) => {
    try {
        const ownerId = req.utente!.Id;
        const parsed = uploadFileSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
            res.status(400).json({ message: formatZodError(parsed.error) });
            return;
        }

        const { filename, content } = parsed.data;
        const safeOriginalName = path.basename(filename).replace(/[^\w.\- ]/g, '_');
        const inputExt = path.extname(safeOriginalName).toLowerCase();

        // Verifica base64 e decodifica
        const cleanedBase64 = content.replace(/\s+/g, '');
        if (!/^[A-Za-z0-9+/]*={0,2}$/.test(cleanedBase64)) {
            res.status(400).json({ message: 'Contenuto base64 non valido.' });
            return;
        }

        const buffer = Buffer.from(cleanedBase64, 'base64');
        if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
            res.status(400).json({ message: 'File vuoto o superiore al limite consentito (2 MB).' });
            return;
        }

        // Controllo Magic Bytes + coerenza con estensione allow-list (.png, .jpg, .pdf)
        const detected = detectRealFileType(buffer);
        if (!detected || !detected.allowedInputExts.includes(inputExt)) {
            logSecurityEvent({
                eventType: 'UPLOAD_REJECTED',
                outcome: 'BLOCKED',
                req,
                details: `Formato o magic bytes non validi per file: ${safeOriginalName}`,
            });
            res.status(400).json({
                message: 'Formato file non consentito. Sono ammessi solo PNG, JPEG e PDF validi.',
            });
            return;
        }

        // Nome casuale generato lato server + verifica canonica del percorso (Anti Path Traversal)
        const storedName = `${crypto.randomUUID()}${detected.ext}`;
        const targetPath = path.resolve(UPLOAD_DIR, storedName);
        if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
            res.status(400).json({ message: 'Percorso file non valido.' });
            return;
        }

        // Calcolo hash SHA-256 per controllo integrità successivo (A08:2025)
        const sha256Hash = computeSha256Hex(buffer);

        await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });
        await fs.promises.writeFile(targetPath, buffer, { flag: 'wx' });

        const [insert] = await pool
            .promise()
            .execute<ResultSetHeader>(
                `INSERT INTO uploaded_files (owner_id, stored_name, original_name, mime_type, size_bytes, sha256_hash)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [ownerId, storedName, safeOriginalName, detected.mime, buffer.length, sha256Hash]
            );

        res.status(201).json({
            message: 'File caricato con successo',
            file: {
                id: insert.insertId,
                originalName: safeOriginalName,
                mimeType: detected.mime,
                sizeBytes: buffer.length,
                sha256: sha256Hash,
                downloadPath: `/api/upload/${insert.insertId}`,
            },
        });
    } catch (err) {
        console.error('Errore upload file:', err);
        res.status(500).json({ message: 'Errore durante il caricamento del file.' });
    }
};

// Download sicuro con controllo Anti-IDOR (owner/admin) e verifica integrità SHA-256 constant-time (A01/A08)
export const downloadFile = async (req: Request, res: Response) => {
    try {
        const parsedId = positiveIntIdSchema.safeParse(req.params.id);
        if (!parsedId.success) {
            res.status(400).json({ message: formatZodError(parsedId.error) });
            return;
        }

        const [rows] = await pool
            .promise()
            .execute<RowDataPacket[]>(
                'SELECT Id, owner_id, stored_name, original_name, mime_type, sha256_hash FROM uploaded_files WHERE Id = ? LIMIT 1',
                [parsedId.data]
            );

        if (rows.length === 0) {
            res.status(404).json({ message: 'File non trovato.' });
            return;
        }

        const fileMeta = rows[0];
        if (!isOwnerOrAdmin(req.utente!, fileMeta.owner_id)) {
            res.status(403).json({ message: 'Non autorizzato ad accedere a questo file.' });
            return;
        }

        const filePath = path.resolve(UPLOAD_DIR, fileMeta.stored_name);
        if (!filePath.startsWith(UPLOAD_DIR + path.sep)) {
            res.status(400).json({ message: 'Percorso file non valido.' });
            return;
        }

        const buffer = await fs.promises.readFile(filePath);

        // Verifica integrità SHA-256 con timingSafeEqual 
        const currentHash = Buffer.from(computeSha256Hex(buffer), 'hex');
        const expectedHash = Buffer.from(String(fileMeta.sha256_hash), 'hex');
        if (currentHash.length !== expectedHash.length || !crypto.timingSafeEqual(currentHash, expectedHash)) {
            logSecurityEvent({
                eventType: 'FILE_INTEGRITY_FAILED',
                outcome: 'ALERT',
                req,
                targetResource: `file:${fileMeta.Id}`,
                details: 'Hash SHA-256 non corrispondente durante download',
            });
            res.status(500).json({ message: 'Verifica di integrità del file fallita.' });
            return;
        }

        res.setHeader('Content-Type', fileMeta.mime_type);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Disposition', `attachment; filename="${fileMeta.original_name}"`);
        res.send(buffer);
    } catch (err) {
        console.error('Errore download file:', err);
        res.status(500).json({ message: 'Errore durante il recupero del file.' });
    }
};

// h. Integrazione API esterna sicura: autenticazione, allow-list HTTPS, blocco IP privati/DNS (Anti-SSRF), timeout (A01/A08/A10)
export const chiamaServizioEsterno = async (req: Request, res: Response) => {
    try {
        const parsed = externalServiceSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
            res.status(400).json({ message: formatZodError(parsed.error) });
            return;
        }

        const targetUrl = new URL(parsed.data.url);

        // Solo HTTPS, nessuna credenziale embedded, porta standard, host in allow-list
        if (targetUrl.protocol !== 'https:') {
            res.status(400).json({ message: 'Sono consentite solo richieste HTTPS.' });
            return;
        }
        if (targetUrl.username || targetUrl.password) {
            res.status(400).json({ message: 'URL con credenziali embedded non consentito.' });
            return;
        }
        if (targetUrl.port && targetUrl.port !== '443') {
            res.status(400).json({ message: 'Porta non consentita.' });
            return;
        }
        if (!ALLOWED_EXTERNAL_HOSTS.has(targetUrl.hostname.toLowerCase())) {
            logSecurityEvent({
                eventType: 'SSRF_BLOCKED',
                outcome: 'ALERT',
                req,
                details: `Host fuori allow-list: ${targetUrl.hostname}`,
            });
            res.status(403).json({ message: 'Host esterno non presente nella allow-list.' });
            return;
        }

        // Risoluzione DNS e blocco IP privati/loopback/metadata (difesa in profondità anti-SSRF)
        const resolvedAddresses = await dns.promises.lookup(targetUrl.hostname, { all: true });
        if (
            resolvedAddresses.length === 0 ||
            resolvedAddresses.some((entry) => isPrivateOrReservedIp(entry.address))
        ) {
            logSecurityEvent({
                eventType: 'SSRF_BLOCKED',
                outcome: 'ALERT',
                req,
                details: `Risoluzione DNS verso IP riservato/privato per ${targetUrl.hostname}`,
            });
            res.status(403).json({ message: 'Destinazione di rete non consentita.' });
            return;
        }

        // Chiamata con timeout, redirect disabilitati e API key inviata solo ad host verificato
        const response = await fetch(targetUrl.toString(), {
            method: 'GET',
            redirect: 'error',
            signal: AbortSignal.timeout(5000),
            headers: {
                Authorization: `Bearer ${config.externalApiKey}`,
                Accept: 'application/json',
            },
        });

        // Lettura streaming con interruzione immediata se supera 200 KB (A10:2025 — Uncontrolled Resource Consumption )
        const contentLength = Number(response.headers.get('content-length') || 0);
        if (contentLength > MAX_EXTERNAL_RESPONSE_BYTES) {
            await response.body?.cancel();
            res.status(502).json({ message: 'Risposta del servizio esterno troppo grande.' });
            return;
        }

        const chunks: Buffer[] = [];
        let totalBytes = 0;

        if (response.body) {
            const reader = response.body.getReader();
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                totalBytes += value.byteLength;
                if (totalBytes > MAX_EXTERNAL_RESPONSE_BYTES) {
                    await reader.cancel();
                    res.status(502).json({ message: 'Risposta del servizio esterno troppo grande.' });
                    return;
                }
                chunks.push(Buffer.from(value));
            }
        }

        const rawText = Buffer.concat(chunks).toString('utf8');

        // Validazione formato JSON della risposta (A08:2025)
        let parsedJson: unknown;
        try {
            parsedJson = JSON.parse(rawText);
        } catch {
            res.status(502).json({ message: 'Il servizio esterno non ha restituito un JSON valido.' });
            return;
        }

        res.json({ status: response.status, data: parsedJson });
    } catch (err) {
        // Mai esporre err.message al client (A10:2025 - CWE-209 Information Exposure)
        console.error('Errore chiamata servizio esterno:', err);
        res.status(502).json({ message: 'Errore nella comunicazione con il servizio esterno.' });
    }
};
