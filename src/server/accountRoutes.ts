/**
 * Accounts, saved projects, officer decisions and the audit log.
 * Roles: applicant (own projects), officer (decides submitted projects), admin (officer + users).
 * Every change is written to the audit log.
 */
import type { Express, NextFunction, Request, Response } from 'express';
import { runBuildingAudit } from '../engine/ruleEngine.ts';
import type { BuildingProject } from '../types/plan.ts';
import { randomBytes } from 'node:crypto';
import { appendAudit, listAudit, verifyAudit } from './audit.ts';
import {
  createSession, endSession, hashPassword, readCookie, SESSION_COOKIE, SESSION_DAYS, strongEnough,
  userFromToken, validEmail, verifyPassword, type Role, type SessionUser,
} from './auth.ts';
import { all, one, run, type Db } from './db.ts';

const MAX_PROJECT_CHARS = 3_500_000;
type Status = 'draft' | 'submitted' | 'changes_requested' | 'approved' | 'rejected';
interface ProjectRow {
  id: number; owner_id: number; name: string; data: string; status: Status;
  fail_count: number; warn_count: number; decided_by: string | null; decision_comment: string | null;
  decided_at: string | null; created_at: string; updated_at: string; owner_email?: string;
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isStaff = (u: SessionUser) => u.role === 'officer' || u.role === 'admin';

export function registerAccountRoutes(app: Express, db: Db, env: Record<string, string | undefined> = process.env) {
  const failures = new Map<string, { n: number; t: number }>();
  const locked = (key: string) => {
    const f = failures.get(key);
    return Boolean(f && Date.now() - f.t < 15 * 60_000 && f.n >= 8);
  };
  const noteFailure = (key: string) => {
    const f = failures.get(key);
    failures.set(key, !f || Date.now() - f.t > 15 * 60_000 ? { n: 1, t: Date.now() } : { n: f.n + 1, t: f.t });
  };

  const tokenOf = (req: Request) => readCookie(req.headers.cookie, SESSION_COOKIE);
  const userOf = (req: Request) => userFromToken(db, tokenOf(req));
  const setCookie = (req: Request, res: Response, value: string, maxAgeS: number) =>
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeS}${req.secure ? '; Secure' : ''}`
    );

  // A cross-site form cannot send JSON, so requiring it blocks forged requests (together with SameSite=Lax).
  const jsonOnly = (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && !/^application\/json/i.test(req.headers['content-type'] ?? '')) {
      res.status(415).json({ error: 'Send JSON.' });
      return;
    }
    next();
  };
  app.use('/api/auth', jsonOnly);
  app.use('/api/projects', jsonOnly);
  app.use('/api/admin', jsonOnly);

  const need = (roles?: Role[]) => (req: Request, res: Response, next: NextFunction) => {
    const user = userOf(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in first.' });
      return;
    }
    if (roles && !roles.includes(user.role)) {
      res.status(403).json({ error: 'Your role cannot do this.' });
      return;
    }
    res.locals.user = user;
    next();
  };
  const me = (res: Response) => res.locals.user as SessionUser;

  // ---- Accounts ----
  // Temporary one-click sign-in for demos. Off unless DEMO_LOGIN=1. Never offers admin.
  const demoOn = env.DEMO_LOGIN === '1';
  const DEMO_DOMAIN = '@demo.local';

  app.get('/api/auth/me', (req, res) => {
    res.json({ accounts: true, demoLogin: demoOn, user: userOf(req) });
  });

  app.post('/api/auth/demo', (req, res) => {
    const role = req.body?.role;
    if (!demoOn || (role !== 'applicant' && role !== 'officer')) {
      res.status(404).json({ error: 'Demo sign-in is off.' });
      return;
    }
    const email = `demo-${role}${DEMO_DOMAIN}`;
    const name = role === 'officer' ? 'Demo Officer' : 'Demo Applicant';
    // The password is random and thrown away: the account can only be entered through this button.
    const pw = hashPassword(randomBytes(24).toString('hex'));
    const existing = one<{ id: number }>(db, 'SELECT id FROM users WHERE email = ?', email);
    let id: number;
    if (existing) {
      run(db, 'UPDATE users SET role = ?, name = ?, pw = ? WHERE id = ?', role, name, pw, existing.id);
      id = existing.id;
    } else {
      id = Number(run(db, 'INSERT INTO users (email, name, role, pw, created_at) VALUES (?,?,?,?,?)', email, name, role, pw, new Date().toISOString()).lastInsertRowid);
    }
    appendAudit(db, email, 'account.demo_login', `user:${id}`);
    setCookie(req, res, createSession(db, id), SESSION_DAYS * 86400);
    res.json({ user: { id, email, name, role } });
  });

  app.post('/api/auth/register', (req, res) => {
    const email = text(req.body?.email, 254).toLowerCase();
    const name = text(req.body?.name, 80);
    const password = String(req.body?.password ?? '');
    if (email.endsWith(DEMO_DOMAIN)) {
      res.status(400).json({ error: 'Use a real email address.' });
      return;
    }
    if (!validEmail(email) || !name) {
      res.status(400).json({ error: 'Enter your name and a valid email.' });
      return;
    }
    if (!strongEnough(password)) {
      res.status(400).json({ error: 'Password needs 8 or more characters, with letters and numbers.' });
      return;
    }
    if (one(db, 'SELECT id FROM users WHERE email = ?', email)) {
      res.status(409).json({ error: 'This email already has an account.' });
      return;
    }
    const role: Role = env.ADMIN_EMAIL && env.ADMIN_EMAIL.trim().toLowerCase() === email ? 'admin' : 'applicant';
    const info = run(db, 'INSERT INTO users (email, name, role, pw, created_at) VALUES (?,?,?,?,?)', email, name, role, hashPassword(password), new Date().toISOString());
    appendAudit(db, email, 'account.register', `user:${info.lastInsertRowid}`, `role ${role}`);
    setCookie(req, res, createSession(db, Number(info.lastInsertRowid)), SESSION_DAYS * 86400);
    res.json({ user: { id: Number(info.lastInsertRowid), email, name, role } });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = text(req.body?.email, 254).toLowerCase();
    const key = `${req.ip}|${email}`;
    if (locked(key)) {
      res.status(429).json({ error: 'Too many failed tries. Wait 15 minutes.' });
      return;
    }
    const row = one<SessionUser & { pw: string }>(db, 'SELECT id, email, name, role, pw FROM users WHERE email = ?', email);
    // Same work and same message for an unknown email and a wrong password.
    const ok = row ? verifyPassword(String(req.body?.password ?? ''), row.pw) : (verifyPassword('x', hashPassword('y')), false);
    if (!row || !ok) {
      noteFailure(key);
      appendAudit(db, email || 'unknown', 'account.login_failed', 'user', '');
      res.status(401).json({ error: 'Wrong email or password.' });
      return;
    }
    failures.delete(key);
    appendAudit(db, row.email, 'account.login', `user:${row.id}`);
    setCookie(req, res, createSession(db, row.id), SESSION_DAYS * 86400);
    res.json({ user: { id: row.id, email: row.email, name: row.name, role: row.role } });
  });

  app.post('/api/auth/logout', (req, res) => {
    const user = userOf(req);
    endSession(db, tokenOf(req));
    if (user) appendAudit(db, user.email, 'account.logout', `user:${user.id}`);
    setCookie(req, res, '', 0);
    res.json({ ok: true });
  });

  // ---- Saved projects ----
  const summary = (r: ProjectRow) => ({
    id: r.id, name: r.name, status: r.status, failCount: r.fail_count, warnCount: r.warn_count,
    owner: r.owner_email, decidedBy: r.decided_by, decisionComment: r.decision_comment,
    decidedAt: r.decided_at, updatedAt: r.updated_at,
  });
  const SELECT = 'SELECT p.*, u.email AS owner_email FROM projects p JOIN users u ON u.id = p.owner_id';

  app.get('/api/projects', need(), (_req, res) => {
    const u = me(res);
    const rows = isStaff(u)
      ? all<ProjectRow>(db, `${SELECT} WHERE p.owner_id = ? OR p.status != 'draft' ORDER BY p.updated_at DESC LIMIT 200`, u.id)
      : all<ProjectRow>(db, `${SELECT} WHERE p.owner_id = ? ORDER BY p.updated_at DESC LIMIT 200`, u.id);
    res.json({ projects: rows.map(summary) });
  });

  app.post('/api/projects', need(), (req, res) => {
    const u = me(res);
    const project = req.body?.project as BuildingProject | undefined;
    const data = JSON.stringify(project ?? null);
    if (!project || !Array.isArray(project.floors) || project.floors.length === 0 || data.length > MAX_PROJECT_CHARS) {
      res.status(400).json({ error: 'The plan is missing or too large to save (about 3 MB at most).' });
      return;
    }
    let counts: { fail: number; warn: number };
    try {
      const audit = runBuildingAudit(project);
      counts = { fail: audit.failCount, warn: audit.warnCount };
    } catch {
      res.status(400).json({ error: 'The plan could not be read.' });
      return;
    }
    const name = text(req.body?.name, 120) || text(project.name, 120) || 'Untitled plan';
    const now = new Date().toISOString();
    const id = Number(req.body?.id) || 0;
    if (id) {
      const row = one<ProjectRow>(db, 'SELECT * FROM projects WHERE id = ?', id);
      if (!row || row.owner_id !== u.id) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      if (row.status !== 'draft' && row.status !== 'changes_requested') {
        res.status(409).json({ error: 'A submitted or decided project cannot be changed. Save it as a new project.' });
        return;
      }
      run(db, 'UPDATE projects SET name=?, data=?, fail_count=?, warn_count=?, updated_at=? WHERE id=?', name, data, counts.fail, counts.warn, now, id);
      appendAudit(db, u.email, 'project.save', `project:${id}`, `${counts.fail} fail, ${counts.warn} warn`);
      res.json({ id, status: row.status });
      return;
    }
    const info = run(db, 'INSERT INTO projects (owner_id, name, data, fail_count, warn_count, created_at, updated_at) VALUES (?,?,?,?,?,?,?)', u.id, name, data, counts.fail, counts.warn, now, now);
    appendAudit(db, u.email, 'project.create', `project:${info.lastInsertRowid}`, `${counts.fail} fail, ${counts.warn} warn`);
    res.json({ id: Number(info.lastInsertRowid), status: 'draft' });
  });

  const load = (res: Response, id: number) => {
    const u = me(res);
    const row = one<ProjectRow>(db, `${SELECT} WHERE p.id = ?`, id);
    const visible = row && (row.owner_id === u.id || (isStaff(u) && row.status !== 'draft'));
    return visible ? row : null;
  };

  app.get('/api/projects/:id', need(), (req, res) => {
    const row = load(res, Number(req.params.id));
    if (!row) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    appendAudit(db, me(res).email, 'project.open', `project:${row.id}`);
    res.json({ ...summary(row), project: JSON.parse(row.data) });
  });

  app.delete('/api/projects/:id', need(), (req, res) => {
    const row = one<ProjectRow>(db, 'SELECT * FROM projects WHERE id = ?', Number(req.params.id));
    if (!row || row.owner_id !== me(res).id) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    if (row.status !== 'draft') {
      res.status(409).json({ error: 'Only drafts can be deleted. Submitted work stays on record.' });
      return;
    }
    run(db, 'DELETE FROM projects WHERE id = ?', row.id);
    appendAudit(db, me(res).email, 'project.delete', `project:${row.id}`);
    res.json({ ok: true });
  });

  app.post('/api/projects/:id/submit', need(), (req, res) => {
    const row = one<ProjectRow>(db, 'SELECT * FROM projects WHERE id = ?', Number(req.params.id));
    if (!row || row.owner_id !== me(res).id) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    if (row.status !== 'draft' && row.status !== 'changes_requested') {
      res.status(409).json({ error: 'This project was already submitted.' });
      return;
    }
    run(db, "UPDATE projects SET status='submitted', updated_at=? WHERE id=?", new Date().toISOString(), row.id);
    appendAudit(db, me(res).email, 'project.submit', `project:${row.id}`, `${row.fail_count} fail, ${row.warn_count} warn`);
    res.json({ status: 'submitted' });
  });

  app.post('/api/projects/:id/decision', need(['officer', 'admin']), (req, res) => {
    const u = me(res);
    const row = one<ProjectRow>(db, 'SELECT * FROM projects WHERE id = ?', Number(req.params.id));
    const decision = String(req.body?.decision);
    const comment = text(req.body?.comment, 1000);
    if (!row || row.status !== 'submitted') {
      res.status(409).json({ error: 'Only a submitted project can be decided.' });
      return;
    }
    if (row.owner_id === u.id) {
      res.status(403).json({ error: 'You cannot decide your own project.' });
      return;
    }
    if (!['approved', 'rejected', 'changes_requested'].includes(decision)) {
      res.status(400).json({ error: 'Unknown decision.' });
      return;
    }
    if (decision !== 'approved' && comment.length < 3) {
      res.status(400).json({ error: 'Write the reason for the applicant.' });
      return;
    }
    const now = new Date().toISOString();
    run(db, 'UPDATE projects SET status=?, decided_by=?, decision_comment=?, decided_at=?, updated_at=? WHERE id=?', decision, u.email, comment, now, now, row.id);
    appendAudit(db, u.email, `project.${decision}`, `project:${row.id}`, comment);
    res.json({ status: decision });
  });

  // ---- Audit log and users ----
  app.get('/api/audit', need(['officer', 'admin']), (req, res) => {
    res.json({ entries: listAudit(db, Number(req.query.limit) || 200) });
  });
  app.get('/api/audit/verify', need(['officer', 'admin']), (_req, res) => {
    res.json(verifyAudit(db));
  });
  app.get('/api/admin/users', need(['admin']), (_req, res) => {
    res.json({ users: all(db, 'SELECT id, email, name, role, created_at FROM users ORDER BY id') });
  });
  app.post('/api/admin/users/:id/role', need(['admin']), (req, res) => {
    const target = one<{ id: number; email: string }>(db, 'SELECT id, email FROM users WHERE id = ?', Number(req.params.id));
    const role = String(req.body?.role);
    if (!target || !['applicant', 'officer', 'admin'].includes(role)) {
      res.status(400).json({ error: 'Unknown user or role.' });
      return;
    }
    if (target.id === me(res).id) {
      res.status(403).json({ error: 'You cannot change your own role.' });
      return;
    }
    run(db, 'UPDATE users SET role = ? WHERE id = ?', role, target.id);
    appendAudit(db, me(res).email, 'admin.set_role', `user:${target.id}`, `${target.email} -> ${role}`);
    res.json({ ok: true });
  });
}
