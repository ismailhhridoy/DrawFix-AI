import { describe, expect, it } from 'vitest';
import { planFingerprint } from './auditRecord';
import { DIVISIONS, divisionById } from './jurisdiction';
import type { BuildingProject } from '../types/plan';

const empty = (id: string, h: number): BuildingProject =>
  ({ id, name: id, subtitle: '', occupancyClass: 'residential', storyHeightM: h, floors: [] }) as BuildingProject;

describe('plan fingerprint', () => {
  it('is stable for the same drawing and changes when the drawing changes', () => {
    expect(planFingerprint(empty('a', 3.2))).toBe(planFingerprint(empty('a', 3.2)));
    expect(planFingerprint(empty('a', 3.2))).not.toBe(planFingerprint(empty('a', 3.5)));
    expect(planFingerprint(empty('a', 3.2))).toMatch(/^[0-9A-F]{8}$/);
  });
});

describe('divisions', () => {
  it('lists all eight divisions and falls back to Dhaka', () => {
    expect(DIVISIONS).toHaveLength(8);
    expect(divisionById('khulna').office).toBe('KDA');
    expect(divisionById('nowhere').id).toBe('dhaka');
  });
});
