import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registerAccountRoutes } from '../src/server/accountRoutes';
import { verifyAudit } from '../src/server/audit';
import { openDb } from '../src/server/db';
import { loadSample } from './helpers';

const db = openDb(':memory:');
const app = express();
app.use(express.json({ limit: '5mb' }));
registerAccountRoutes(app, db, { ADMIN_EMAIL: 'boss@example.com', DEMO_LOGIN: '1' });
let base = '';
let server: ReturnType<typeof app.listen>;
beforeAll(() => new Promise<void>((done) => {
  server = app.listen(0, () => {
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    done();
  });
}));
afterAll(() => { server.close(); });

/** A tiny client that keeps its own cookie. */
function client() {
  let cookie = '';
  return async (method: string, path: string, body?: unknown) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
    return { status: res.status, body: (await res.json()) as any };
  };
}
const signUp = async (c: ReturnType<typeof client>, email: string) =>
  c('POST', '/api/auth/register', { email, name: email.split('@')[0], password: 'secret123' });

describe('accounts and review flow', () => {
  const applicant = client();
  const officer = client();
  const admin = client();
  const project = loadSample('gazipur-3story');
  let id = 0;

  it('registers, rejects weak passwords and duplicates', async () => {
    expect((await signUp(applicant, 'a@example.com')).body.user.role).toBe('applicant');
    expect((await applicant('POST', '/api/auth/register', { email: 'b@example.com', name: 'b', password: 'short' })).status).toBe(400);
    expect((await signUp(client(), 'a@example.com')).status).toBe(409);
  });

  it('makes only the ADMIN_EMAIL account an admin', async () => {
    expect((await signUp(admin, 'boss@example.com')).body.user.role).toBe('admin');
    await signUp(officer, 'o@example.com');
    const users = (await admin('GET', '/api/admin/users')).body.users;
    const o = users.find((u: any) => u.email === 'o@example.com');
    expect((await admin('POST', `/api/admin/users/${o.id}/role`, { role: 'officer' })).status).toBe(200);
  });

  it('refuses wrong passwords and requires sign-in', async () => {
    expect((await client()('POST', '/api/auth/login', { email: 'a@example.com', password: 'wrong' })).status).toBe(401);
    expect((await client()('GET', '/api/projects')).status).toBe(401);
  });

  it('saves a project with audit counts computed on the server', async () => {
    const r = await applicant('POST', '/api/projects', { project });
    expect(r.status).toBe(200);
    id = r.body.id;
    const list = (await applicant('GET', '/api/projects')).body.projects;
    expect(list[0]).toMatchObject({ id, status: 'draft', failCount: 9 });
  });

  it('hides drafts from officers, shows them after submit', async () => {
    expect((await officer('GET', `/api/projects/${id}`)).status).toBe(404);
    expect((await applicant('POST', `/api/projects/${id}/submit`)).status).toBe(200);
    expect((await officer('GET', `/api/projects/${id}`)).body.project.floors.length).toBe(3);
  });

  it('lets only officers decide, needs a reason to reject, and locks the project', async () => {
    expect((await applicant('POST', `/api/projects/${id}/decision`, { decision: 'approved' })).status).toBe(403);
    expect((await officer('POST', `/api/projects/${id}/decision`, { decision: 'rejected', comment: '' })).status).toBe(400);
    expect((await officer('POST', `/api/projects/${id}/decision`, { decision: 'rejected', comment: 'Exit too narrow' })).status).toBe(200);
    expect((await applicant('POST', '/api/projects', { id, project })).status).toBe(409);
  });

  it('keeps a hash-chained audit log that detects tampering', async () => {
    expect(verifyAudit(db).ok).toBe(true);
    const actions = (await officer('GET', '/api/audit')).body.entries.map((e: any) => e.action);
    expect(actions).toEqual(expect.arrayContaining(['account.register', 'project.create', 'project.submit', 'project.rejected']));
    expect((await applicant('GET', '/api/audit')).status).toBe(403);
    db.prepare("UPDATE audit SET detail = 'edited' WHERE action = 'project.submit'").run();
    expect(verifyAudit(db).ok).toBe(false);
  });

  it('offers one-click demo sign-in for applicant and officer only, and blocks demo emails at sign-up', async () => {
    const c = client();
    expect((await c('POST', '/api/auth/demo', { role: 'officer' })).body.user.role).toBe('officer');
    expect((await c('GET', '/api/audit')).status).toBe(200);
    expect((await client()('POST', '/api/auth/demo', { role: 'admin' })).status).toBe(404);
    expect((await signUp(client(), 'demo-officer@demo.local')).status).toBe(400);
  });

  it('rejects non-JSON writes', async () => {
    const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' });
    expect(res.status).toBe(415);
  });
});

describe('demo sign-in is off by default', () => {
  it('returns 404 unless DEMO_LOGIN=1', async () => {
    const off = express();
    off.use(express.json());
    registerAccountRoutes(off, openDb(':memory:'), {});
    const s = off.listen(0);
    const port = (s.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/auth/demo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role: 'applicant' }) });
    s.close();
    expect(res.status).toBe(404);
  });
});
