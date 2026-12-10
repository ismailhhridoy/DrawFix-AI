import { describe, expect, it } from 'vitest';
import { checkCompleteness } from '../src/engine/completeness';
import { buildMarkupPdf } from '../src/engine/markup';
import { runBuildingAudit } from '../src/engine/ruleEngine';
import { loadSample } from './helpers';

describe('completeness check', () => {
  it('passes walls, rooms, doors and exits on a sample building', () => {
    const items = checkCompleteness(loadSample('gazipur-3story'));
    for (const id of ['walls', 'rooms', 'doors', 'exits']) {
      expect(items.find((i) => i.id === id)?.ok).toBe(true);
    }
  });

  it('names the floor that is missing doors, and the missing exit', () => {
    const project = loadSample('gazipur-3story');
    project.floors[0] = { ...project.floors[0], doors: [] };
    const items = checkCompleteness(project);
    expect(items.find((i) => i.id === 'doors')).toMatchObject({ ok: false, floors: [project.floors[0].floorLabel] });
    expect(items.find((i) => i.id === 'exits')?.ok).toBe(false);
  });
});

describe('marked-up drawing', () => {
  it('makes at least one page per floor and lists every finding', () => {
    const project = loadSample('gazipur-3story');
    const audit = runBuildingAudit(project);
    const doc = buildMarkupPdf(project, audit);
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(project.floors.length);
    const raw = doc.output();
    audit.violations.forEach((_, i) => expect(raw).toContain(`(${i + 1}. `));
  });
});
