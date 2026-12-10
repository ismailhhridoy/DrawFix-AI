import { describe, expect, it } from 'vitest';
import { detectJambOpenings } from '../src/engine/geometry';
import type { WallSegment } from '../src/types/plan';

const wall = (x1: number, y1: number, x2: number, y2: number, i: number): WallSegment => ({
  id: `w${i}`,
  start: { x: x1, y: y1 },
  end: { x: x2, y: y2 },
  thickness: 0.15,
  layer: 'WALL',
  isExterior: false,
});

// A 0.12 m thick double-line wall along x, with a 0.9 m doorway between x = 2 and x = 2.9.
const doubleWall = [
  [0, 0, 2, 0], [0, 0.12, 2, 0.12], [2, 0, 2, 0.12],
  [2.9, 0, 5, 0], [2.9, 0.12, 5, 0.12], [2.9, 0, 2.9, 0.12],
].map(([a, b, c, d], i) => wall(a, b, c, d, i));

describe('doorways in double-line walls', () => {
  it('finds one doorway with its width', () => {
    const found = detectJambOpenings(doubleWall);
    expect(found).toHaveLength(1);
    expect(found[0].widthM).toBeCloseTo(0.9, 2);
    expect(found[0].center.x).toBeCloseTo(2.45, 2);
  });

  it('finds a door between a jamb and a crossing wall', () => {
    const corner = [...doubleWall.slice(0, 3), wall(2.8, -1, 2.8, 1, 9)];
    const found = detectJambOpenings(corner);
    expect(found).toHaveLength(1);
    expect(found[0].widthM).toBeCloseTo(0.8, 2);
  });

  it('does not call a window a doorway', () => {
    expect(detectJambOpenings(doubleWall, [{ a: { x: 2, y: 0.06 }, b: { x: 2.9, y: 0.06 } }])).toHaveLength(0);
  });
});
