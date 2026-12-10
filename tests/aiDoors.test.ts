import { describe, expect, it } from 'vitest';
import { doorsFromAnswer, imageTransform } from '../src/engine/aiDoors';
import type { ParsedFloorPlan } from '../src/types/plan';

const plan = { id: 'p', bounds: { minX: 0, minY: 0, maxX: 10, maxY: 5 }, doors: [], walls: [], rooms: [] } as unknown as ParsedFloorPlan;
const gap = { id: 'g', a: { x: 1, y: 0 }, b: { x: 2, y: 0 }, center: { x: 1.5, y: 0 }, widthM: 1, angleDeg: 0 };

describe('AI door answers', () => {
  it('takes the width from the drawing and marks exits', () => {
    const [d] = doorsFromAnswer(plan, [gap], { gaps: [{ n: 1, kind: 'exit' }] });
    expect(d).toMatchObject({ widthM: 1, isExit: true, widthSource: 'wall-gap', exitSource: 'ai-vision' });
  });

  it('ignores windows, unknown gap numbers and points outside the drawing', () => {
    expect(doorsFromAnswer(plan, [gap], { gaps: [{ n: 1, kind: 'window' }, { n: 9, kind: 'door' }], extra: [{ x: 5000, y: 5000, kind: 'door' }] })).toHaveLength(0);
  });

  it('places an extra door from picture coordinates and flags its width as unmeasured', () => {
    const px = imageTransform(plan).toPx({ x: 5, y: 2 });
    const [d] = doorsFromAnswer(plan, [], { extra: [{ ...px, kind: 'door' }] });
    expect(d.position.x).toBeCloseTo(5);
    expect(d.position.y).toBeCloseTo(2);
    expect(d.widthSource).toBe('ai-vision');
  });
});
