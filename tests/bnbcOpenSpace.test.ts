import { describe, expect, it } from 'vitest';
import { SAMPLE_BUILDINGS } from '../src/engine/sampleDxf';
import { DEFAULT_CONVENTIONS, parseDxfString } from '../src/engine/dxfParser';
import { runBuildingAudit } from '../src/engine/ruleEngine';
import type { BuildingProject } from '../src/types/plan';

function load(): BuildingProject {
  const s = SAMPLE_BUILDINGS.find((b) => b.id === 'dhanmondi-res')!;
  return {
    id: s.id, name: s.name, subtitle: s.subtitle, occupancyClass: s.occupancyClass,
    storyHeightM: s.storyHeightM, siteContext: { ...s.siteContext },
    floors: s.floors.map((fl) =>
      parseDxfString(fl.dxfContent, {
        id: `${s.id}-f${fl.floorIndex}`, name: s.name, subtitle: s.subtitle, fileName: fl.fileName,
        occupancyClass: s.occupancyClass, conventions: DEFAULT_CONVENTIONS,
        floorIndex: fl.floorIndex, floorLabel: fl.floorLabel, floorName: fl.floorName,
      }),
    ),
  };
}

describe('BNBC 2020 open-space rules (Sec 1.8.8.1, Table 3.1.5)', () => {
  const base = { sprinklered: false, zoneLabel: 'test', declared: true } as const;
  const audit = (site: Record<string, number>) => {
    const project = load();
    project.siteContext = { ...base, ...site } as typeof project.siteContext;
    return runBuildingAudit(project);
  };
  const ids = (a: ReturnType<typeof audit>) => a.violations.map((v) => v.ruleId);

  it('fails a 3-storey detached house on 490 m2 with a 1.8 m rear space (needs 3.0 m)', () => {
    const a = audit({ plotAreaSqM: 490, abuttingRoadWidthM: 7.5, frontSetbackM: 1.8, rearSetbackM: 1.8, sideSetbackM: 1.25 });
    const v = a.violations.find((x) => x.ruleId === 'bnbc_1.8.9_rear_setback')!;
    expect(v.limitValue).toBe(3.0);
    expect(v.status).toBe('FAIL');
  });

  it('needs only 2.5 m rear on a 200 m2 plot, and passes at 2.5 m', () => {
    const a = audit({ plotAreaSqM: 200, abuttingRoadWidthM: 7.5, frontSetbackM: 1.8, rearSetbackM: 2.5, sideSetbackM: 1.25 });
    expect(ids(a)).not.toContain('bnbc_1.8.9_rear_setback');
    expect(ids(a)).not.toContain('bnbc_1.8.9_side_setback');
  });

  it('front open space is the larger of 1.5 m and 4.5 m minus half the road width', () => {
    const narrow = audit({ plotAreaSqM: 490, abuttingRoadWidthM: 2.0, frontSetbackM: 3.0, rearSetbackM: 3.0, sideSetbackM: 1.25 });
    expect(narrow.violations.find((x) => x.ruleId === 'bnbc_1.8.8_front_setback')!.limitValue).toBe(3.5);
    const wide = audit({ plotAreaSqM: 490, abuttingRoadWidthM: 12, frontSetbackM: 1.5, rearSetbackM: 3.0, sideSetbackM: 1.25 });
    expect(ids(wide)).not.toContain('bnbc_1.8.8_front_setback');
  });
});

describe('BNBC 2020 Sec 1.8.4 open area', () => {
  it('warns when more than 67% of the plot is built over, not at 60%', () => {
    const run = (plot: number) => {
      const p = load();
      p.siteContext = { plotAreaSqM: plot, abuttingRoadWidthM: 12, frontSetbackM: 3, rearSetbackM: 3, sideSetbackM: 1.25, sprinklered: false, zoneLabel: 't', declared: true };
      return runBuildingAudit(p);
    };
    const gf = load().floors[0];
    const area = gf.rooms.filter((r) => r.taxonomy !== 'exit').reduce((s, r) => s + r.areaSqM, 0);
    expect(run(area / 0.8).violations.map((v) => v.ruleId)).toContain('bnbc_1.8.4_open_area');
    expect(run(area / 0.6).violations.map((v) => v.ruleId)).not.toContain('bnbc_1.8.4_open_area');
  });
});
