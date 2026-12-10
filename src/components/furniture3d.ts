/**
 * Illustrative furniture for the 3D view. It is NOT in the drawing: it is placed by room type (from the
 * room name or type) so the building reads like a real place. Every piece is checked to sit fully inside
 * its room and away from doors. The 3D view says so under the picture.
 */
import * as THREE from 'three';
import type { ParsedFloorPlan } from '../types/plan';

type Pt = { x: number; y: number };
type Room = ParsedFloorPlan['rooms'][number];
type Kind = 'bedroom' | 'bath' | 'kitchen' | 'living' | 'dining' | 'office' | 'work';
interface Rect { x: number; y: number; w: number; d: number }

function inside(poly: Pt[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

function kindOf(room: Room): Kind | null {
  const n = (room.originalLabel || '').toLowerCase();
  if (/toilet|bath|\bwc\b|washroom|lavat|w\.c/.test(n)) return 'bath';
  if (/kitchen|pantry|canteen|cafe|cafeteria/.test(n)) return 'kitchen';
  if (/dining/.test(n)) return 'dining';
  if (/living|drawing|lounge|sitting|family/.test(n)) return 'living';
  if (/bed|master|guest|dorm/.test(n) || room.taxonomy === 'bedroom') return 'bedroom';
  if (/office|cabin|manager|study|director|admin|reception/.test(n) || room.taxonomy === 'cabin') return 'office';
  if (room.taxonomy === 'workfloor') return 'work';
  return null;
}

const COLORS = {
  wood: 0x8b6b4a,
  darkWood: 0x4b3621,
  fabric: 0x7c8ea3,
  sofa: 0x64748b,
  linen: 0xf5f5f4,
  white: 0xf8fafc,
  steel: 0x94a3b8,
  dark: 0x334155,
  counter: 0xd6d3d1,
  top: 0x1f2937,
  machine: 0x475569,
};

export function buildFurniture(
  plan: ParsedFloorPlan,
  pos: (x: number, y: number) => THREE.Vector3,
  y0: number
): { group: THREE.Group; count: number } {
  const group = new THREE.Group();
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const mats = new Map<number, THREE.MeshStandardMaterial>();
  const mat = (c: number) => {
    let m = mats.get(c);
    if (!m) mats.set(c, (m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })));
    return m;
  };
  let count = 0;

  // A piece is a list of boxes in its own frame: x across, z depth (back at -z), y up from the floor.
  type Part = [w: number, h: number, d: number, x: number, y: number, z: number, color: number];
  const make = (parts: Part[]) => {
    const g = new THREE.Group();
    for (const [w, h, d, x, y, z, c] of parts) {
      const m = new THREE.Mesh(unit, mat(c));
      m.scale.set(w, h, d);
      m.position.set(x, y + h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
    return g;
  };

  const PIECES: Record<string, { w: number; d: number; parts: Part[] }> = {
    bed: {
      w: 1.7, d: 2.1,
      parts: [
        [1.6, 0.3, 2.0, 0, 0.1, 0, COLORS.darkWood], [1.5, 0.22, 1.9, 0, 0.4, 0.02, COLORS.linen],
        [1.6, 0.95, 0.08, 0, 0, -1.02, COLORS.darkWood], [0.55, 0.12, 0.32, -0.38, 0.62, -0.75, COLORS.white],
        [0.55, 0.12, 0.32, 0.38, 0.62, -0.75, COLORS.white], [1.5, 0.06, 1.1, 0, 0.62, 0.35, COLORS.fabric],
      ],
    },
    nightstand: { w: 0.45, d: 0.45, parts: [[0.45, 0.5, 0.45, 0, 0, 0, COLORS.wood]] },
    wardrobe: { w: 1.4, d: 0.6, parts: [[1.4, 2.0, 0.55, 0, 0, 0, COLORS.wood], [0.02, 1.8, 0.02, 0, 0.1, 0.29, COLORS.dark]] },
    sofa: {
      w: 2.1, d: 0.95,
      parts: [
        [2.0, 0.4, 0.9, 0, 0, 0, COLORS.sofa], [2.0, 0.5, 0.2, 0, 0.4, -0.35, COLORS.sofa],
        [0.18, 0.3, 0.9, -0.95, 0.4, 0, COLORS.sofa], [0.18, 0.3, 0.9, 0.95, 0.4, 0, COLORS.sofa],
      ],
    },
    coffeeTable: { w: 1.0, d: 0.55, parts: [[1.0, 0.04, 0.55, 0, 0.38, 0, COLORS.wood], [0.9, 0.38, 0.45, 0, 0, 0, COLORS.darkWood]] },
    dining: {
      w: 1.7, d: 1.7,
      parts: [
        [1.5, 0.05, 0.8, 0, 0.72, 0, COLORS.wood], [1.4, 0.72, 0.7, 0, 0, 0, COLORS.darkWood],
        [0.4, 0.45, 0.4, -0.4, 0, 0.62, COLORS.dark], [0.4, 0.45, 0.4, 0.4, 0, 0.62, COLORS.dark],
        [0.4, 0.45, 0.4, -0.4, 0, -0.62, COLORS.dark], [0.4, 0.45, 0.4, 0.4, 0, -0.62, COLORS.dark],
      ],
    },
    desk: {
      w: 1.5, d: 1.3,
      parts: [
        [1.4, 0.05, 0.7, 0, 0.72, -0.3, COLORS.wood], [0.06, 0.72, 0.65, -0.65, 0, -0.3, COLORS.darkWood],
        [0.06, 0.72, 0.65, 0.65, 0, -0.3, COLORS.darkWood], [0.45, 0.45, 0.45, 0, 0, 0.3, COLORS.dark],
        [0.45, 0.45, 0.06, 0, 0.45, 0.5, COLORS.dark], [0.4, 0.28, 0.03, 0, 0.8, -0.5, COLORS.top],
      ],
    },
    cabinet: { w: 1.0, d: 0.5, parts: [[0.95, 1.8, 0.45, 0, 0, 0, COLORS.wood]] },
    toilet: {
      w: 0.5, d: 0.75,
      parts: [[0.38, 0.4, 0.5, 0, 0, 0.1, COLORS.white], [0.38, 0.35, 0.16, 0, 0.4, -0.25, COLORS.white], [0.36, 0.04, 0.46, 0, 0.4, 0.1, COLORS.steel]],
    },
    basin: { w: 0.6, d: 0.5, parts: [[0.15, 0.78, 0.15, 0, 0, -0.1, COLORS.white], [0.55, 0.12, 0.42, 0, 0.78, 0, COLORS.white]] },
    bath: { w: 0.8, d: 1.7, parts: [[0.75, 0.5, 1.6, 0, 0, 0, COLORS.white], [0.6, 0.05, 1.45, 0, 0.5, 0, COLORS.steel]] },
    counter: {
      w: 2.4, d: 0.65,
      parts: [[2.4, 0.86, 0.6, 0, 0, 0, COLORS.counter], [2.4, 0.04, 0.62, 0, 0.86, 0, COLORS.top], [0.6, 0.02, 0.5, 0.5, 0.9, 0, COLORS.steel]],
    },
    fridge: { w: 0.7, d: 0.7, parts: [[0.65, 1.8, 0.65, 0, 0, 0, COLORS.steel]] },
    workTable: {
      w: 1.7, d: 0.9,
      parts: [[1.6, 0.05, 0.8, 0, 0.75, 0, COLORS.steel], [0.05, 0.75, 0.7, -0.75, 0, 0, COLORS.dark], [0.05, 0.75, 0.7, 0.75, 0, 0, COLORS.dark], [0.35, 0.3, 0.3, 0.3, 0.8, 0, COLORS.machine]],
    },
  };

  const placed: Rect[] = [];
  const avoid = plan.doors.map((d) => d.position);

  const free = (poly: Pt[], r: Rect) => {
    const hx = r.w / 2 + 0.05;
    const hy = r.d / 2 + 0.05;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]] as const) {
      if (!inside(poly, r.x + sx * hx, r.y + sy * hy)) return false;
    }
    if (placed.some((p) => Math.abs(p.x - r.x) < (p.w + r.w) / 2 + 0.05 && Math.abs(p.y - r.y) < (p.d + r.d) / 2 + 0.05)) return false;
    return !avoid.some((d) => Math.abs(d.x - r.x) < r.w / 2 + 0.8 && Math.abs(d.y - r.y) < r.d / 2 + 0.8);
  };

  const put = (name: string, r: Rect, backDir: Pt | null) => {
    const def = PIECES[name];
    const g = make(def.parts);
    const p = pos(r.x, r.y);
    g.position.set(p.x, y0 + 0.02, p.z);
    // back of the piece faces `backDir` (plan units); world z is minus plan y
    if (backDir) g.rotation.y = Math.atan2(-backDir.x, backDir.y);
    group.add(g);
    placed.push(r);
    count++;
  };

  /** Back against the nearest side of the room's bounding box, first spot that fits. */
  const placeOnWall = (room: Room, name: string): boolean => {
    const def = PIECES[name];
    const xs = room.polygon.map((p) => p.x);
    const ys = room.polygon.map((p) => p.y);
    const [x0, x1, y0b, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const mid = { x: (x0 + x1) / 2, y: (y0b + y1) / 2 };
    const sides: { dir: Pt; along: 'x' | 'y' }[] = [
      { dir: { x: 0, y: 1 }, along: 'x' }, { dir: { x: 0, y: -1 }, along: 'x' },
      { dir: { x: -1, y: 0 }, along: 'y' }, { dir: { x: 1, y: 0 }, along: 'y' },
    ];
    for (const s of sides) {
      const horizontal = s.along === 'x';
      const w = horizontal ? def.w : def.d;
      const d = horizontal ? def.d : def.w;
      const lo = horizontal ? x0 : y0b;
      const hi = horizontal ? x1 : y1;
      const ts: number[] = [];
      for (let t = lo + w / 2 + 0.1; t <= hi - w / 2 - 0.1; t += 0.3) ts.push(t);
      ts.sort((a, b) => Math.abs(a - (horizontal ? mid.x : mid.y)) - Math.abs(b - (horizontal ? mid.x : mid.y)));
      for (const t of ts) {
        const r: Rect = horizontal
          ? { x: t, y: s.dir.y > 0 ? y1 - d / 2 - 0.08 : y0b + d / 2 + 0.08, w, d }
          : { x: s.dir.x > 0 ? x1 - w / 2 - 0.08 : x0 + w / 2 + 0.08, y: t, w, d };
        if (free(room.polygon, r)) { put(name, r, s.dir); return true; }
      }
    }
    return false;
  };

  /** Near the room centre, first spot that fits. */
  const placeCentre = (room: Room, name: string, backDir: Pt | null = null): boolean => {
    const def = PIECES[name];
    const xs = room.polygon.map((p) => p.x);
    const ys = room.polygon.map((p) => p.y);
    const [x0, x1, y0b, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const spots: Rect[] = [];
    for (let x = x0 + def.w / 2; x <= x1 - def.w / 2; x += 0.4) {
      for (let y = y0b + def.d / 2; y <= y1 - def.d / 2; y += 0.4) spots.push({ x, y, w: def.w, d: def.d });
    }
    spots.sort((a, b) => Math.hypot(a.x - room.centroid.x, a.y - room.centroid.y) - Math.hypot(b.x - room.centroid.x, b.y - room.centroid.y));
    for (const r of spots) if (free(room.polygon, r)) { put(name, r, backDir); return true; }
    return false;
  };

  for (const room of plan.rooms) {
    if (room.polygon.length < 3) continue;
    const kind = kindOf(room);
    if (!kind) continue;
    const a = room.areaSqM;
    switch (kind) {
      case 'bedroom':
        if (a >= 6 && placeOnWall(room, 'bed')) {
          placeOnWall(room, 'nightstand');
          if (a >= 9) placeOnWall(room, 'wardrobe');
        }
        break;
      case 'bath':
        if (a >= 1.8) {
          placeOnWall(room, 'toilet');
          placeOnWall(room, 'basin');
          if (a >= 4.5) placeOnWall(room, 'bath');
        }
        break;
      case 'kitchen':
        if (a >= 5) {
          placeOnWall(room, 'counter');
          if (a >= 8) placeOnWall(room, 'fridge');
          if (a >= 12) placeCentre(room, 'dining');
        }
        break;
      case 'dining':
        if (a >= 8) placeCentre(room, 'dining');
        break;
      case 'living':
        if (a >= 9) {
          if (placeOnWall(room, 'sofa')) placeCentre(room, 'coffeeTable');
          if (a >= 18) placeCentre(room, 'dining');
        }
        break;
      case 'office':
        if (a >= 5 && placeOnWall(room, 'desk') && a >= 9) placeOnWall(room, 'cabinet');
        break;
      case 'work': {
        // Rows of work tables on a regular grid, capped so a large factory floor stays fast.
        const xs = room.polygon.map((p) => p.x);
        const ys = room.polygon.map((p) => p.y);
        let n = 0;
        for (let y = Math.min(...ys) + 1.6; y <= Math.max(...ys) - 1.6 && n < 70; y += 2.4) {
          for (let x = Math.min(...xs) + 1.4; x <= Math.max(...xs) - 1.4 && n < 70; x += 2.5) {
            const r: Rect = { x, y, w: PIECES.workTable.w, d: PIECES.workTable.d };
            if (free(room.polygon, r)) { put('workTable', r, { x: 0, y: 1 }); n++; }
          }
        }
        break;
      }
    }
  }
  return { group, count };
}
