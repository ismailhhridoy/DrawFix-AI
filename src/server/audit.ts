/**
 * Append-only audit log. Each row holds a hash of the previous row, so editing or deleting
 * an old row breaks every hash after it and verifyAudit() reports where.
 */
import { createHash } from 'node:crypto';
import { all, one, run, type Db } from './db.ts';

export interface AuditEntry {
  id: number;
  at: string;
  actor_email: string;
  action: string;
  target: string;
  detail: string;
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const body = (at: string, actor: string, action: string, target: string, detail: string) =>
  JSON.stringify([at, actor, action, target, detail]);

export function appendAudit(db: Db, actorEmail: string, action: string, target: string, detail = '') {
  const prev = one<{ hash: string }>(db, 'SELECT hash FROM audit ORDER BY id DESC LIMIT 1')?.hash ?? 'GENESIS';
  const at = new Date().toISOString();
  const d = detail.slice(0, 500);
  run(
    db,
    'INSERT INTO audit (at, actor_email, action, target, detail, prev_hash, hash) VALUES (?,?,?,?,?,?,?)',
    at, actorEmail, action, target, d, prev, sha(prev + body(at, actorEmail, action, target, d))
  );
}

export function listAudit(db: Db, limit = 200): AuditEntry[] {
  return all<AuditEntry>(
    db,
    'SELECT id, at, actor_email, action, target, detail FROM audit ORDER BY id DESC LIMIT ?',
    Math.min(Math.max(limit, 1), 1000)
  );
}

export function verifyAudit(db: Db): { ok: boolean; checked: number; brokenAt?: number } {
  const rows = all<AuditEntry & { prev_hash: string; hash: string }>(db, 'SELECT * FROM audit ORDER BY id ASC');
  let prev = 'GENESIS';
  for (const r of rows) {
    const expected = sha(prev + body(r.at, r.actor_email, r.action, r.target, r.detail));
    if (r.prev_hash !== prev || r.hash !== expected) return { ok: false, checked: rows.length, brokenAt: r.id };
    prev = r.hash;
  }
  return { ok: true, checked: rows.length };
}
