import { Request } from 'express';
import { pool } from './db';

export type AuditOutcome = 'SUCCESS' | 'FAILURE' | 'BLOCKED' | 'ALERT';

export interface SecurityEventInput {
    eventType: string;
    outcome: AuditOutcome;
    req?: Request;
    actorUserId?: number | null;
    targetResource?: string;
    details?: string;
}

// Sanitizza stringhe prima del logging per prevenire Log Injection / CRLF (A09:2025 - CWE-117)
export const sanitizeLogValue = (value: unknown, maxLength = 256): string => {
    if (value === undefined || value === null) return '';
    return String(value)
        .replace(/[\x00-\x1F\x7F]/g, ' ')
        .trim()
        .slice(0, maxLength);
};

// Registra eventi di sicurezza in JSON strutturato + tabella append-only audit_logs (A09:2025)
export const logSecurityEvent = (event: SecurityEventInput): void => {
    const actorUserId = event.actorUserId ?? event.req?.utente?.Id ?? null;
    const ipAddress = sanitizeLogValue(event.req?.ip || event.req?.socket?.remoteAddress || 'unknown', 64);
    const eventType = sanitizeLogValue(event.eventType, 64);
    const targetResource = sanitizeLogValue(
        event.targetResource ?? event.req?.originalUrl ?? '',
        128
    );
    const details = sanitizeLogValue(event.details ?? '', 512);

    const logEntry = {
        timestamp: new Date().toISOString(),
        level: event.outcome === 'ALERT' ? 'ALERT' : event.outcome === 'BLOCKED' ? 'WARN' : 'INFO',
        eventType,
        outcome: event.outcome,
        actorUserId,
        ipAddress,
        targetResource,
        details,
    };

    if (event.outcome === 'ALERT') {
        console.error('[SECURITY ALERT]', JSON.stringify(logEntry));
    } else if (event.outcome === 'BLOCKED' || event.outcome === 'FAILURE') {
        console.warn('[SECURITY]', JSON.stringify(logEntry));
    } else {
        console.info('[AUDIT]', JSON.stringify(logEntry));
    }

    // Scrittura asincrona su DB (append-only): non blocca mai la risposta HTTP
    pool.promise()
        .execute(
            `INSERT INTO audit_logs (event_type, actor_user_id, ip_address, target_resource, outcome, details)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [eventType, actorUserId, ipAddress, targetResource || null, event.outcome, details || null]
        )
        .catch((err) => {
            console.error('[AUDIT DB ERROR]', sanitizeLogValue(err?.code || err?.message));
        });
};
