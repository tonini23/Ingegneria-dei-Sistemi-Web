import argon2 from 'argon2';
import bcrypt from 'bcrypt';

// - Memoria minima: 19 MiB (19 * 1024 KiB)
// - Iterazioni (timeCost): 2
// - Parallelismo: 1
// - Versione Argon2: 0x13 (13) e salt casuale univoco da 16 byte gestiti nativamente da argon2
export const ARGON2_OPTIONS = {
    type: argon2.argon2id,
    memoryCost: 19 * 1024,
    timeCost: 2,
    parallelism: 1,
    hashLength: 32,
    raw: false,
} as const;

export const PASSWORD_POLICY = {
    MIN_LENGTH: 16,
    MAX_LENGTH: 128,
    MIN_UPPERCASE_COUNT: 2,
    MIN_SPECIAL_CHAR_COUNT: 2,
    MIN_DIGIT_COUNT: 2,
} as const;

// Hash Argon2id fittizio con gli stessi parametri (m=19456,t=2,p=1) usato per
// rendere costante il tempo di risposta al login e prevenire User Enumeration via timing attack
const DUMMY_ARGON2_HASH =
    '$argon2id$v=19$m=19456,t=2,p=1$zaJmKeIxZIDYx1v3bX83Eg$VqDyCWuPQRCn18tjLhVv9aQu9Lh5RIngd3i405bbsQk';

export const getPasswordValidationErrors = (password: unknown): string[] => {
    if (typeof password !== 'string') {
        return ['La password deve essere una stringa valida.'];
    }

    const errors: string[] = [];

    if (password.length < PASSWORD_POLICY.MIN_LENGTH) {
        errors.push(`almeno ${PASSWORD_POLICY.MIN_LENGTH} caratteri`);
    }
    if (password.length > PASSWORD_POLICY.MAX_LENGTH) {
        errors.push(`massimo ${PASSWORD_POLICY.MAX_LENGTH} caratteri`);
    }

    const uppercaseCount = (password.match(/[A-Z]/g) || []).length;
    if (uppercaseCount < PASSWORD_POLICY.MIN_UPPERCASE_COUNT) {
        errors.push(`almeno ${PASSWORD_POLICY.MIN_UPPERCASE_COUNT} lettere maiuscole`);
    }

    const digitCount = (password.match(/[0-9]/g) || []).length;
    if (digitCount < PASSWORD_POLICY.MIN_DIGIT_COUNT) {
        errors.push(`almeno ${PASSWORD_POLICY.MIN_DIGIT_COUNT} cifre`);
    }

    const specialCharCount = (
        password.match(/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/g) || []
    ).length;
    if (specialCharCount < PASSWORD_POLICY.MIN_SPECIAL_CHAR_COUNT) {
        errors.push(`almeno ${PASSWORD_POLICY.MIN_SPECIAL_CHAR_COUNT} caratteri speciali`);
    }

    return errors;
};

export const isStrongPassword = (password: unknown): boolean => {
    return getPasswordValidationErrors(password).length === 0;
};

export const hashPassword = async (password: string): Promise<string> => {
    return argon2.hash(password, ARGON2_OPTIONS);
};

export const verifyPassword = async (
    password: string,
    storedHash: string
): Promise<{ valid: boolean; needsRehash: boolean }> => {
    if (!storedHash || typeof password !== 'string') {
        return { valid: false, needsRehash: false };
    }

    try {
        if (storedHash.startsWith('$argon2')) {
            const valid = await argon2.verify(storedHash, password);
            const needsRehash = valid ? argon2.needsRehash(storedHash, ARGON2_OPTIONS) : false;
            return { valid, needsRehash };
        }

        // Compatibilità con gli hash bcrypt pre-esistenti nel DB (migrazione trasparente al primo login)
        if (storedHash.startsWith('$2')) {
            const valid = await bcrypt.compare(password, storedHash);
            return { valid, needsRehash: valid };
        }

        return { valid: false, needsRehash: false };
    } catch {
        return { valid: false, needsRehash: false };
    }
};

export const verifyDummyPassword = async (password: string): Promise<void> => {
    try {
        await argon2.verify(DUMMY_ARGON2_HASH, typeof password === 'string' ? password : '');
    } catch {
        // Ignorato intenzionalmente: serve solo a uniformare il tempo di risposta
    }
};
