import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { one, run, type Db } from './db.ts';

export type Role = 'applicant' | 'officer' | 'admin';
export interface SessionUser {
  id: number;
  email: string;
  name: string;
  role: Role;
}

export const SESSION_COOKIE = 'df_session';
export const SESSION_DAYS = 7;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(password, salt, 64).toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(':');
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export const validEmail = (e: string) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(e);
export const strongEnough = (p: string) => p.length >= 8 && p.length <= 200 && /[A-Za-z]/.test(p) && /\d/.test(p);

const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

export function createSession(db: Db, userId: number): string {
  const token = randomBytes(32).toString('hex');
  run(db, 'DELETE FROM sessions WHERE expires_at < ?', Date.now());
  run(db, 'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?,?,?)', tokenHash(token), userId, Date.now() + SESSION_DAYS * 86_400_000);
  return token;
}

export function userFromToken(db: Db, token: string | undefined): SessionUser | null {
  if (!token) return null;
  return (
    one<SessionUser>(
      db,
      `SELECT u.id, u.email, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
      tokenHash(token), Date.now()
    ) ?? null
  );
}

export function endSession(db: Db, token: string | undefined) {
  if (token) run(db, 'DELETE FROM sessions WHERE token_hash = ?', tokenHash(token));
}

export function readCookie(header: string | undefined, name: string): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return undefined;
}
