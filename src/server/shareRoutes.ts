/**
 * Share links. An architect saves the plan under a random token and sends the link to the client.
 * No sign-in: the token is the only key, so it is long and random. The raw DXF text is dropped
 * before saving (it is large and the client does not need it). Links live as long as the database file.
 */
import { randomBytes } from 'node:crypto';
import type { Express } from 'express';
import type { BuildingProject } from '../types/plan.ts';
import { one, run, type Db } from './db.ts';

const MAX_SHARE_CHARS = 3_500_000;
const PER_HOUR = 30;

export function registerShareRoutes(app: Express, db: Db) {
  const hits = new Map<string, { n: number; t: number }>();
  const tooMany = (ip: string) => {
    const now = Date.now();
    const h = hits.get(ip);
    if (!h || now - h.t > 3_600_000) {
      hits.set(ip, { n: 1, t: now });
      return false;
    }
    h.n += 1;
    return h.n > PER_HOUR;
  };

  app.post('/api/share', (req, res) => {
    if (tooMany(req.ip || 'unknown')) {
      res.status(429).json({ error: 'Too many links created. Try again in an hour.' });
      return;
    }
    const project = req.body?.project as BuildingProject | undefined;
    if (!project || !Array.isArray(project.floors) || project.floors.length === 0) {
      res.status(400).json({ error: 'The plan is missing.' });
      return;
    }
    const slim = { ...project, floors: project.floors.map((f) => ({ ...f, rawDxf: '' })) };
    const data = JSON.stringify(slim);
    if (data.length > MAX_SHARE_CHARS) {
      res.status(400).json({ error: 'The plan is too large to share as a link (about 3 MB at most). Send the PDF instead.' });
      return;
    }
    const token = randomBytes(18).toString('base64url');
    run(db, 'INSERT INTO shares (token, data, created_at) VALUES (?,?,?)', token, data, new Date().toISOString());
    res.json({ token });
  });

  app.get('/api/share/:token', (req, res) => {
    const row = one<{ data: string }>(db, 'SELECT data FROM shares WHERE token = ?', String(req.params.token).slice(0, 64));
    if (!row) {
      res.status(404).json({ error: 'This link is not valid any more.' });
      return;
    }
    res.json({ project: JSON.parse(row.data) });
  });
}
