/**
 * AI reviewer: Gemini looks at the drawing and gives a second opinion on every finding.
 * It never changes the audit. Code measures; the AI says which results look wrong; a person decides.
 */
import type { BuildingProject, ComplianceAudit, ParsedFloorPlan } from '../types/plan';
import { imageTransform } from './aiDoors';
import { postJson } from './aiApi';

export type AiVerdict = 'real' | 'doubtful' | 'unsure';

export interface AiReview {
  summaryEn: string;
  summaryBn: string;
  findings: { n: number; verdict: AiVerdict; reasonEn: string; reasonBn: string }[];
  /** Things the AI noticed that no rule reported. Not rule results. */
  observations: { en: string; bn: string }[];
}

const MAX_FINDINGS = 30;
const MAX_FLOORS = 4;

/** Keeps only answers about findings that exist, one per finding. */
export function cleanReview(raw: unknown, findingCount: number): AiReview {
  const r = (raw ?? {}) as Partial<AiReview>;
  const str = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 600) : '');
  const seen = new Set<number>();
  const findings = (Array.isArray(r.findings) ? r.findings : []).flatMap((f) => {
    const n = Number(f?.n);
    if (!Number.isInteger(n) || n < 1 || n > findingCount || seen.has(n)) return [];
    seen.add(n);
    const verdict: AiVerdict = f.verdict === 'real' || f.verdict === 'doubtful' ? f.verdict : 'unsure';
    return [{ n, verdict, reasonEn: str(f.reasonEn), reasonBn: str(f.reasonBn) }];
  });
  return {
    summaryEn: str(r.summaryEn),
    summaryBn: str(r.summaryBn),
    findings: findings.sort((a, b) => a.n - b.n),
    observations: (Array.isArray(r.observations) ? r.observations : [])
      .slice(0, 5)
      .map((o) => ({ en: str(o?.en), bn: str(o?.bn) }))
      .filter((o) => o.en),
  };
}

/** Browser only: one floor as a picture, findings marked with their numbers. */
function renderFloor(plan: ParsedFloorPlan, marks: { n: number; x: number; y: number }[]): string {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1000;
  const g = canvas.getContext('2d')!;
  const { toPx } = imageTransform(plan);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 1000, 1000);
  g.strokeStyle = '#000';
  g.lineWidth = 2;
  for (const w of plan.walls) {
    const a = toPx(w.start);
    const b = toPx(w.end);
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.stroke();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '14px sans-serif';
  g.fillStyle = '#1d4ed8';
  for (const r of plan.rooms) {
    const p = toPx(r.centroid);
    g.fillText(r.originalLabel, p.x, p.y);
  }
  g.fillStyle = '#16a34a';
  for (const d of plan.doors) {
    const p = toPx(d.position);
    g.beginPath();
    g.arc(p.x, p.y, 6, 0, Math.PI * 2);
    g.fill();
    if (d.isExit) g.fillText('EXIT', p.x, p.y - 14);
  }
  for (const m of marks) {
    const p = toPx(m);
    g.fillStyle = '#dc2626';
    g.beginPath();
    g.arc(p.x, p.y + 18, 11, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.fillText(String(m.n), p.x, p.y + 18);
  }
  return canvas.toDataURL('image/png').split(',')[1];
}

/** Returns the review, or null if the AI is unavailable. */
export async function requestAiReview(
  project: BuildingProject,
  audit: ComplianceAudit,
  onStage?: (stage: 'draw' | 'send') => void
): Promise<AiReview | null> {
  onStage?.('draw');
  const floors = project.floors.slice(0, MAX_FLOORS);
  const list = audit.violations.slice(0, MAX_FINDINGS).map((v, i) => ({
    n: i + 1,
    floor: v.floorLabel || 'GF',
    rule: v.ruleName,
    where: v.roomName,
    measured: v.blocked ? 'no route found' : `${v.measuredValue} ${v.unit}`,
    limit: `${v.comparator} ${v.limitValue} ${v.unit}`,
    note: v.description,
  }));
  const images = floors.map((floor, floorIdx) => ({
    floor: floor.floorLabel || (floorIdx === 0 ? 'GF' : `L${floorIdx + 1}`),
    dataBase64: renderFloor(
      floor,
      audit.violations.slice(0, MAX_FINDINGS).flatMap((v, i) =>
        (v.floorIndex ?? 0) === (floor.floorIndex ?? floorIdx) && v.category !== 'input_required'
          ? [{ n: i + 1, ...v.location }]
          : []
      )
    ),
  }));
  onStage?.('send');
  const res = await postJson<{ source: string; review?: unknown }>('/api/ai/review-plan', {
    occupancy: project.occupancyClass,
    images,
    findings: list,
  });
  if (res?.source !== 'gemini' || !res.review) return null;
  return cleanReview(res.review, list.length);
}
