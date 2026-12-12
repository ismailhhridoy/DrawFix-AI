/**
 * The record that makes a report defensible: when it was checked, by which engine and rule set, for which exact drawing,
 * and which fixes a person approved. Deterministic apart from the clock; no AI is involved.
 */
import type { BuildingProject, ComplianceAudit, RemediationDelta } from '../types/plan';
import { RULE_SET } from './jurisdiction';

export const ENGINE_VERSION = '1.0';

export interface AuditRecord {
  checkedAt: string;
  engine: string;
  ruleSet: string;
  fingerprint: string;
  findings: { fail: number; warn: number; pass: number };
  approvedFixes: number;
}

/** A short code that changes whenever the drawing's geometry changes (FNV-1a over walls, doors, rooms, stairs). */
export function planFingerprint(project: BuildingProject): string {
  const parts = project.floors.map((f) =>
    JSON.stringify([f.walls, f.doors, f.rooms.map((r) => [r.id, r.polygon]), f.stairs])
  );
  const text = `${project.id}|${project.storyHeightM}|${parts.join('#')}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

export function buildAuditRecord(
  project: BuildingProject,
  audit: ComplianceAudit,
  deltas: RemediationDelta[],
  now: Date = new Date()
): AuditRecord {
  return {
    checkedAt: now.toISOString().replace('T', ' ').slice(0, 16) + ' UTC',
    engine: `DrawFix engine ${ENGINE_VERSION}`,
    ruleSet: RULE_SET,
    fingerprint: planFingerprint(project),
    findings: { fail: audit.failCount, warn: audit.warnCount, pass: audit.passedCount },
    approvedFixes: deltas.length,
  };
}
