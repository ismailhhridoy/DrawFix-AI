import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openDb } from '../src/server/db';
import { registerShareRoutes } from '../src/server/shareRoutes';
import { loadSample } from './helpers';

const app = express();
app.use(express.json({ limit: '5mb' }));
const shareDb = openDb(':memory:');
registerShareRoutes(app, shareDb, { SHARE_DAYS: '30' });
let base = '';
let server: ReturnType<typeof app.listen>;
beforeAll(() => new Promise<void>((done) => {
  server = app.listen(0, () => {
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    done();
  });
}));
afterAll(() => { server.close(); });

const post = (body: unknown) =>
  fetch(`${base}/api/share`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

describe('share links', () => {
  it('saves a plan without sign-in, drops the raw DXF and reads it back', async () => {
    const project = loadSample('gazipur-complex');
    const res = await post({ project });
    expect(res.status).toBe(200);
    const { token } = (await res.json()) as { token: string };
    expect(token.length).toBeGreaterThanOrEqual(20);
    const got = (await (await fetch(`${base}/api/share/${token}`)).json()) as { project: typeof project };
    expect(got.project.floors).toHaveLength(project.floors.length);
    expect(got.project.floors.every((f) => f.rawDxf === '')).toBe(true);
    expect(got.project.floors[0].walls.length).toBe(project.floors[0].walls.length);
  });

  it('stops serving a link after it expires', async () => {
    const { token } = (await (await post({ project: loadSample('gazipur-complex') })).json()) as { token: string };
    shareDb.prepare('UPDATE shares SET created_at = ? WHERE token = ?').run(new Date(Date.now() - 31 * 86_400_000).toISOString(), token);
    expect((await fetch(`${base}/api/share/${token}`)).status).toBe(410);
  });

  it('refuses a missing plan and an unknown token', async () => {
    expect((await post({})).status).toBe(400);
    expect((await fetch(`${base}/api/share/nope`)).status).toBe(404);
  });
});
