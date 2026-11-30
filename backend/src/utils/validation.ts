import { z } from 'zod';

// Allow-list esplicite (A05:2025)
export const ALLOWED_ROLES = ['user', 'admin'] as const;
export const ALLOWED_SORT_COLUMNS = ['Data', 'Ora'] as const;

const NAME_REGEX = /^[A-Za-zÀ-ÖØ-öø-ÿ' -]{2,64}$/;
const LOCALITA_REGEX = /^[A-Za-z0-9À-ÖØ-öø-ÿ'., -]{2,120}$/;
const MATRICOLA_REGEX = /^\d{7,10}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

const isValidCalendarDate = (value: string): boolean => {
    if (!DATE_REGEX.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return (
        parsed.getUTCFullYear() === year &&
        parsed.getUTCMonth() === month - 1 &&
        parsed.getUTCDate() === day
    );
};

const isNotPastDate = (value: string): boolean => {
    const today = new Date();
    const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    return value >= todayIso;
};

export const positiveIntIdSchema = z.coerce
    .number()
    .int('ID non valido.')
    .positive('ID non valido.');

export const registrazioneSchema = z
    .object({
        nome: z
            .string()
            .trim()
            .regex(NAME_REGEX, 'Il nome deve contenere solo lettere (2-64 caratteri).'),
        cognome: z
            .string()
            .trim()
            .regex(NAME_REGEX, 'Il cognome deve contenere solo lettere (2-64 caratteri).'),
        matricola: z
            .union([z.string(), z.number()])
            .transform((val) => String(val).trim())
            .refine((val) => MATRICOLA_REGEX.test(val), 'La matricola deve avere tra 7 e 10 cifre.')
            .transform((val) => Number(val)),
        email: z
            .string()
            .trim()
            .toLowerCase()
            .email('Formato email non valido.')
            .max(64, 'Email troppo lunga.'),
        password: z.string().min(1, 'Password obbligatoria.').max(128, 'Password troppo lunga.'),
    })
    .strict();

export const loginSchema = z
    .object({
        email: z.string().trim().toLowerCase().email('Email o password non validi').max(64),
        password: z.string().min(1, 'Email o password non validi').max(128),
    })
    .strict();

export const updateUtenteSchema = z
    .object({
        Nome: z
            .string()
            .trim()
            .regex(NAME_REGEX, 'Il nome deve contenere solo lettere (2-64 caratteri).'),
        Cognome: z
            .string()
            .trim()
            .regex(NAME_REGEX, 'Il cognome deve contenere solo lettere (2-64 caratteri).'),
        Email: z
            .string()
            .trim()
            .toLowerCase()
            .email('Formato email non valido.')
            .max(64, 'Email troppo lunga.'),
        currentPassword: z.string().max(128).optional(),
    })
    .strict();

export const updateRuoloSchema = z
    .object({
        ruolo: z.enum(ALLOWED_ROLES, {
            message: "Ruolo non valido. Valori consentiti: 'user' o 'admin'.",
        }),
    })
    .strict();

export const addPrenotazioneSchema = z
    .object({
        id_materia: positiveIntIdSchema,
        data: z
            .string()
            .trim()
            .refine(isValidCalendarDate, 'Data non valida (formato atteso YYYY-MM-DD).')
            .refine(isNotPastDate, 'Non è possibile inserire una disponibilità in una data passata.'),
        ora: z.string().trim().regex(TIME_REGEX, 'Orario non valido (formato atteso HH:MM).'),
        localita: z
            .string()
            .trim()
            .regex(LOCALITA_REGEX, 'Località non valida (2-120 caratteri consentiti).'),
    })
    .strict();

export const cercaDisponibilitaQuerySchema = z
    .object({
        data: z
            .string()
            .trim()
            .refine(isValidCalendarDate, 'Formato data non valido.')
            .optional(),
        id_materia: positiveIntIdSchema.optional(),
        id_tutor: positiveIntIdSchema.optional(),
        localita: z
            .string()
            .trim()
            .max(120, 'Località troppo lunga.')
            .regex(/^[A-Za-z0-9À-ÖØ-öø-ÿ'., -]*$/, 'Caratteri non consentiti nella località.')
            .optional(),
        orderBy: z.enum(ALLOWED_SORT_COLUMNS).optional(),
    })
    .strict();

export const uploadFileSchema = z
    .object({
        filename: z.string().trim().min(1, 'Nome file obbligatorio.').max(255, 'Nome file troppo lungo.'),
        content: z.string().min(1, 'Contenuto file obbligatorio.'),
    })
    .strict();

export const externalServiceSchema = z
    .object({
        url: z.string().trim().url('URL non valido.').max(500, 'URL troppo lungo.'),
    })
    .strict();

// Escapa i metacaratteri wildcard SQL prima di usarli in clausole LIKE ... ESCAPE '\\'
export const escapeLike = (value: string): string => {
    return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
};

export const formatZodError = (error: z.ZodError): string => {
    return error.issues[0]?.message || 'Dati di input non validi.';
};
