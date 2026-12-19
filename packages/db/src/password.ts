import { createHash } from 'node:crypto';

/** Демо-хеш пароля (sha256). Достаточно для мастер-класса, не для продакшена. */
export function hashPassword(password: string): string {
  return createHash('sha256').update(password).digest('hex');
}

export function verifyPassword(password: string, passwordHash: string): boolean {
  return hashPassword(password) === passwordHash;
}

/** Пароль всех канонических демо-пользователей. */
export const DEMO_PASSWORD = 'demo';
