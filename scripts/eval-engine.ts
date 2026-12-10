/**
 * Deterministic evaluation. No Gemini, no network, runs in a few seconds:
 *
 *   npm run eval
 *
 * 1. Defect detection: demo buildings were drawn with known defects. Does the rule engine find
 *    those (recall)? Precision is not measured yet: there is no list of everything that is right.
 * 2. Fix search without AI: for every case in the fix benchmark, does a plain search find a fix that
 *    the verifier accepts?
 * 3. Door removal: take a clean building, wall up one exit door, is it caught?
 * 4. Reading drawings: parse the foreign-CAD fixtures; counts of walls, rooms, doors and time.
 * 5. Determinism: the same plan audited twice gives the same findings.
 *
 * Writes eval/engine-latest.md and eval/engine-latest.json. The AI features are measured by
 * scripts/eval-ai.ts (needs a Gemini key).
 */
import fs from 'node:fs';
import path from 'node:path';
import { buildBenchmarkCases, loadSampleProject, searchBaseline } from '../src/engine/fixBenchmark';
import { DEFAULT_CONVENTIONS, parseDxfString } from '../src/engine/dxfParser';
import { runBuildingAudit } from '../src/engine/ruleEngine';
import { SAMPLE_BUILDINGS } from '../src/engine/sampleDxf';

const pct = (a: number, b: number) => (b ? `${a}/${b} (${Math.round((a / b) * 100)}%)` : '0/0');
const out: string[] = [];
const json: Record<string, unknown> = {};
const say = (...s: string[]) => out.push(...s);

say('# Engine evaluation (no AI)', '', `Run ${new Date().toISOString().slice(0, 16)}Z. Command: \`npm run eval\`. Everything here is decided by plain TypeScript, so the numbers repeat exactly.`, '');

// 1. Known defects in the Gazipur 3-storey demo building (drawn on purpose, see src/engine/sampleDxf.ts)
const gz = loadSampleProject('gazipur-3story');
const audit = runBuildingAudit(gz);
const found = audit.violations.filter((v) => v.status === 'FAIL');
const text = (v: (typeof found)[number]) => `${v.ruleId} ${v.roomName} ${v.description}`;
const injected: { name: string; rule: string; match: RegExp }[] = [
  { name: 'Exit door narrower than 1 m (0.78 m)', rule: 'exit_door_width', match: /EXIT_NORTH_780/ },
  { name: 'Locked exit door', rule: 'exit_unobstructed', match: /EXIT_EAST_LOCKED_850/ },
  { name: 'Office cabin more than 16 m from an exit', rule: 'travel_distance', match: /CBN-EXEC-1/ },
];
say('## 1. Defect detection, Gazipur 3-storey demo building', '');
say('| Drawn defect | Found by the engine |', '|---|---|');
let hit = 0;
for (const d of injected) {
  const ok = found.some((v) => d.match.test(text(v)) && v.ruleId.includes(d.rule));
  if (ok) hit++;
  say(`| ${d.name} | ${ok ? 'yes' : 'NO'} |`);
}
say('', `Recall on drawn defects: ${pct(hit, injected.length)}. Total failures reported: ${found.length} (${audit.warnCount} warnings).`, '');
json.defects = { recall: `${hit}/${injected.length}`, failures: found.length };

// 2. Fix search without AI
const cases = buildBenchmarkCases();
const rows = cases.map((c) => ({ c, r: searchBaseline(c) }));
say('## 2. Fix search without AI (every try is a full re-audit)', '', '| Set | Cases | A fix the verifier accepts | Mean tries |', '|---|---|---|---|');
for (const s of ['A', 'B', 'C'] as const) {
  const rs = rows.filter((x) => x.c.set === s);
  say(`| ${s} | ${rs.length} | ${pct(rs.filter((x) => x.r.passed).length, rs.length)} | ${(rs.reduce((n, x) => n + x.r.tries, 0) / Math.max(1, rs.length)).toFixed(1)} |`);
}
say(`| all | ${rows.length} | ${pct(rows.filter((x) => x.r.passed).length, rows.length)} | ${(rows.reduce((n, x) => n + x.r.tries, 0) / Math.max(1, rows.length)).toFixed(1)} |`, '');
say('Set A: findings with a hand-written fix. Set B: findings with none (travel distance, exit count). Set C: an exit door removed from a fixed building.', '');
json.fixSearch = { passed: rows.filter((x) => x.r.passed).length, cases: rows.length };

// 3. Door removal is caught (Set C)
const c = rows.filter((x) => x.c.set === 'C');
say('## 3. A removed exit door is caught', '', `Buildings where a ground-floor exit was walled up and the engine reported a failure: ${pct(c.filter((x) => x.c.targets.length > 0).length, c.length)}.`, '');

// 4. Reading drawings
say('## 4. Reading drawings', '', '| Drawing | Walls | Rooms | Doors | Size (m) | Parse (ms) |', '|---|---|---|---|---|---|');
const read = (label: string, dxf: string, fileName: string) => {
  const t0 = performance.now();
  try {
    const p = parseDxfString(dxf, { id: label, name: label, subtitle: '', fileName, occupancyClass: 'Industrial / RMG Factory', conventions: DEFAULT_CONVENTIONS, floorIndex: 0, floorLabel: 'GF', floorName: 'Ground' } as never);
    say(`| ${label} | ${p.walls.length} | ${p.rooms.length} | ${p.doors.length} | ${p.bounds.widthM.toFixed(1)} x ${p.bounds.heightM.toFixed(1)} | ${Math.round(performance.now() - t0)} |`);
  } catch (e) {
    say(`| ${label} | error: ${(e as Error).message.slice(0, 70)} | | | | |`);
  }
};
for (const s of SAMPLE_BUILDINGS) read(`${s.id} (floor 0)`, s.floors[0].dxfContent, s.floors[0].fileName);
const fx = path.join('test-fixtures');
for (const f of fs.readdirSync(fx).filter((x) => x.endsWith('.dxf'))) read(`${f} (foreign CAD fixture)`, fs.readFileSync(path.join(fx, f), 'utf8'), f);
say('');

// 5. Determinism
const a = JSON.stringify(runBuildingAudit(gz).violations.map((v) => [v.ruleId, v.status, v.measuredValue]));
const b = JSON.stringify(runBuildingAudit(gz).violations.map((v) => [v.ruleId, v.status, v.measuredValue]));
say('## 5. Determinism', '', `Same plan audited twice gives identical findings: ${a === b ? 'yes' : 'NO'}.`, '');
json.deterministic = a === b;

say('## What this does not measure', '', '- Accuracy on real, messy drawings from architects. The numbers above use drawings we generated, so they show the engine is consistent, not that it reads every real plan correctly. Real plans are the next test.', '- The AI features (fix proposals, vision, door finder, second opinion). Run `npm run eval:ai` with a Gemini key.', '- Whether the limits in the rules match the law for rules tagged Estimate.', '');

fs.mkdirSync('eval', { recursive: true });
fs.writeFileSync('eval/engine-latest.md', out.join('\n'));
fs.writeFileSync('eval/engine-latest.json', JSON.stringify(json, null, 2));
console.log(out.join('\n'));
