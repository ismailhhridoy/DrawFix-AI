/**
 * AI door and exit finder, for drawings whose conventions the parser does not know.
 *
 * The plan is drawn as a picture with every wall gap numbered. Gemini says what each gap
 * is, and may point at a door the gap search missed. Code takes positions and gap widths
 * from the drawing; the reviewer confirms each result in Review.
 */
import type { DoorEntity, ParsedFloorPlan, Point2D } from '../types/plan';
import { detectJambOpenings, detectWallOpenings, type WallOpening } from './geometry';
import { postJson } from './aiApi';

const IMAGE_PX = 1000;
const MARGIN_PX = 40;

export interface AiDoorAnswer {
  gaps?: { n: number; kind: string }[];
  /** Doors seen in the picture that have no numbered gap. x, y in 0-1000 image units. */
  extra?: { x: number; y: number; kind: string }[];
}

/** Wall gaps that could be doors and are not already doors. */
export function doorCandidates(plan: ParsedFloorPlan): WallOpening[] {
  const out: WallOpening[] = [];
  for (const o of [...detectJambOpenings(plan.walls), ...detectWallOpenings(plan.walls)]) {
    const taken = [...out.map((x) => x.center), ...plan.doors.map((d) => d.position)];
    if (!taken.some((p) => Math.hypot(p.x - o.center.x, p.y - o.center.y) < 0.4)) out.push(o);
  }
  return out.slice(0, 60);
}

/** Plan metres to picture pixels (y flipped: DXF y points up). */
export function imageTransform(plan: ParsedFloorPlan) {
  const { minX, minY, maxX, maxY } = plan.bounds;
  const scale = (IMAGE_PX - 2 * MARGIN_PX) / Math.max(maxX - minX, maxY - minY, 1);
  return {
    toPx: (p: Point2D) => ({
      x: MARGIN_PX + (p.x - minX) * scale,
      y: IMAGE_PX - MARGIN_PX - (p.y - minY) * scale,
    }),
    toPlan: (x: number, y: number): Point2D => ({
      x: minX + (x - MARGIN_PX) / scale,
      y: minY + (IMAGE_PX - MARGIN_PX - y) / scale,
    }),
  };
}

/** Turns the model's answer into doors. Anything it invents outside the drawing is dropped. */
export function doorsFromAnswer(
  plan: ParsedFloorPlan,
  candidates: WallOpening[],
  answer: AiDoorAnswer
): DoorEntity[] {
  const doors: DoorEntity[] = [];
  const isDoor = (kind: string) => kind === 'door' || kind === 'exit';
  const add = (position: Point2D, widthM: number, angleDeg: number, kind: string, measured: boolean) => {
    const near = [...plan.doors, ...doors].some(
      (d) => Math.hypot(d.position.x - position.x, d.position.y - position.y) < 0.4
    );
    if (near) return;
    doors.push({
      id: `${plan.id}-ai-door-${plan.doors.length + doors.length + 1}`,
      position,
      widthM,
      rotationDeg: angleDeg,
      layer: 'ai',
      blockName: `AI ${kind === 'exit' ? 'EXIT' : 'DOOR'} ${doors.length + 1}`,
      isExit: kind === 'exit',
      isLocked: false,
      exitSource: kind === 'exit' ? 'ai-vision' : 'none',
      widthSource: measured ? 'wall-gap' : 'ai-vision',
    });
  };

  for (const g of answer.gaps ?? []) {
    const o = candidates[g.n - 1];
    if (o && isDoor(g.kind)) add(o.center, o.widthM, o.angleDeg, g.kind, true);
  }
  const t = imageTransform(plan);
  const { minX, minY, maxX, maxY } = plan.bounds;
  for (const e of (answer.extra ?? []).slice(0, 20)) {
    if (!isDoor(e.kind)) continue;
    const p = t.toPlan(e.x, e.y);
    if (!(p.x >= minX - 0.5 && p.x <= maxX + 0.5 && p.y >= minY - 0.5 && p.y <= maxY + 0.5)) continue;
    // No measured gap here, so assume a 0.9 m door and mark the width as the AI's.
    add(p, 0.9, 0, e.kind, false);
  }
  return doors;
}

/** Browser only: draws walls, room names and numbered gaps. Returns base64 PNG. */
function renderPlanPng(plan: ParsedFloorPlan, candidates: WallOpening[]): string {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = IMAGE_PX;
  const g = canvas.getContext('2d')!;
  const { toPx } = imageTransform(plan);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, IMAGE_PX, IMAGE_PX);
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
  g.font = '14px sans-serif';
  g.textAlign = 'center';
  g.fillStyle = '#1d4ed8';
  for (const r of plan.rooms) {
    const p = toPx(r.centroid);
    g.fillText(r.originalLabel, p.x, p.y);
  }
  g.fillStyle = g.strokeStyle = '#dc2626';
  candidates.forEach((o, i) => {
    const a = toPx(o.a);
    const b = toPx(o.b);
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.stroke();
    g.fillText(String(i + 1), (a.x + b.x) / 2, (a.y + b.y) / 2 - 4);
  });
  return canvas.toDataURL('image/png').split(',')[1];
}

/** Returns the doors the AI found on this floor, or null if the AI is unavailable. */
export async function findDoorsWithAi(plan: ParsedFloorPlan): Promise<DoorEntity[] | null> {
  const candidates = doorCandidates(plan);
  const res = await postJson<{ source: string; answer?: AiDoorAnswer }>('/api/ai/find-doors', {
    dataBase64: renderPlanPng(plan, candidates),
    gaps: candidates.map((o, i) => ({ n: i + 1, widthM: o.widthM })),
  });
  if (res?.source !== 'gemini' || !res.answer) return null;
  return doorsFromAnswer(plan, candidates, res.answer);
}
