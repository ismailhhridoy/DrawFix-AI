import { describe, expect, it } from 'vitest';
import { DEFAULT_CONVENTIONS, parseDxfString } from '../src/engine/dxfParser';
import { SAMPLE_BUILDINGS } from '../src/engine/sampleDxf';
import { runBuildingAudit } from '../src/engine/ruleEngine';
import { buildCorrectionChecklist, runFireSafetyAudit } from '../src/engine/fireSafetyAudit';
import type { BuildingProject } from '../src/types/plan';

function loadBaileyProject(): BuildingProject {
  const sample = SAMPLE_BUILDINGS.find((s) => s.id === 'bailey-road-conversion')!;
  const floors = sample.floors.map((fl) =>
    parseDxfString(fl.dxfContent, {
      id: `${sample.id}-f${fl.floorIndex}`,
      name: sample.name,
      subtitle: sample.subtitle,
      fileName: fl.fileName,
      occupancyClass: sample.occupancyClass,
      conventions: DEFAULT_CONVENTIONS,
      floorIndex: fl.floorIndex,
      floorLabel: fl.floorLabel,
      floorName: fl.floorName,
    })
  );
  return {
    id: sample.id,
    name: sample.name,
    subtitle: sample.subtitle,
    occupancyClass: sample.occupancyClass,
    storyHeightM: sample.storyHeightM,
    siteContext: { ...sample.siteContext, declared: true },
    floors,
  };
}

describe('BNBC 2020 Fire-Safety & Illegal Commercial Conversion Audit', () => {
  it('flags the Bailey Road 4-storey single-stair restaurant conversion as FIRE_TRAP', () => {
    const proj = loadBaileyProject();
    const audit = runBuildingAudit(proj);
    const fire = runFireSafetyAudit(proj, audit, { target: 'restaurant', sprinklered: false });

    expect(fire.verdict).toBe('FIRE_TRAP');
    expect(fire.riskScore).toBeGreaterThanOrEqual(50);
    expect(fire.checks.some((c) => c.category === 'Single-stair trap' && c.status === 'FAIL')).toBe(true);
    expect(fire.checks.some((c) => c.category === 'Hazard next to stair' && c.status === 'FAIL')).toBe(true);
  });

  it('produces actionable English and Bangla correction checklists', () => {
    const proj = loadBaileyProject();
    const fire = runFireSafetyAudit(proj, null, { target: 'coaching', sprinklered: false });
    const en = buildCorrectionChecklist(fire, 'en');
    const bn = buildCorrectionChecklist(fire, 'bn');

    expect(en).toContain('BNBC 2020 Fire-Safety & Egress Correction Checklist');
    expect(en).toContain('FIRE TRAP');
    expect(bn).toContain('সিঁড়ি');
  });
});
