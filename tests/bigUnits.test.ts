import { describe, expect, it } from 'vitest';
import { DEFAULT_CONVENTIONS, parseDxfString } from '../src/engine/dxfParser';

/** A rectangle of four WALL lines, w by h drawing units, with the given $INSUNITS. */
function box(w: number, h: number, insunits: number): string {
  const line = (x1: number, y1: number, x2: number, y2: number) =>
    `0\nLINE\n8\nWALL\n10\n${x1}\n20\n${y1}\n30\n0\n11\n${x2}\n21\n${y2}\n31\n0\n`;
  return `0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n${insunits}\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${line(0, 0, w, 0)}${line(w, 0, w, h)}${line(w, h, 0, h)}${line(0, h, 0, 0)}0\nENDSEC\n0\nEOF\n`;
}

describe('drawings whose unit header is wrong', () => {
  it('reads a "feet" drawing that is really millimetres as millimetres', () => {
    const plan = parseDxfString(box(12000, 8000, 2), { fileName: 'a.dxf', conventions: DEFAULT_CONVENTIONS });
    expect(plan.bounds.widthM).toBeCloseTo(12, 1);
    expect(plan.parseNotes.join(' ')).toMatch(/read as millimetres/);
  });

  it('refuses, with a clear message, a drawing that is too large in every reading', () => {
    expect(() =>
      parseDxfString(box(5_000_000, 5_000_000, 2), { fileName: 'a.dxf', conventions: DEFAULT_CONVENTIONS })
    ).toThrow(/too large for a single building plan/);
  });

  it('leaves a normal feet drawing alone', () => {
    const plan = parseDxfString(box(40, 30, 2), { fileName: 'a.dxf', conventions: DEFAULT_CONVENTIONS });
    expect(plan.bounds.widthM).toBeCloseTo(12.19, 1);
  });
});
