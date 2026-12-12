import { useEffect, useMemo, useState } from 'react';
import { Blueprint2D } from './Blueprint2D';
import { measuredText } from './shared';
import type { BuildingProject, ComplianceAudit, RemediationDelta, Violation } from '../types/plan';

interface Props {
  project: BuildingProject;
  audit: ComplianceAudit;
  fixedProject: BuildingProject;
  after: ComplianceAudit;
  deltas: RemediationDelta[];
}

declare global {
  interface Window {
    __fmSetT?: (t: number) => void;
  }
}

const PIN_START = 1.0;
const PIN_GAP = 0.22;
const FIND_START = 2.4;
const FIND_LEN = 1.9;
const FIX_LEN = 1.3;

/**
 * Frame-exact version of the "find mistakes, then auto-fix" drawing, driven by window.__fmSetT(seconds).
 * `video/scripts/fm-sim.mjs` steps the clock and takes a screenshot per frame, so the film is the real
 * drawing at full resolution. Every number and clause comes from the audit.
 */
export function FindMistakesSim({ project, audit, fixedProject, after, deltas }: Props) {
  const [t, setT] = useState(0);
  useEffect(() => {
    window.__fmSetT = setT;
    return () => {
      delete window.__fmSetT;
    };
  }, []);

  const { floorIdx, findings } = useMemo(() => {
    const fails = audit.violations.filter((v) => v.status === 'FAIL');
    const byFloor = new Map<number, Violation[]>();
    for (const v of fails) byFloor.set(v.floorIndex ?? 0, [...(byFloor.get(v.floorIndex ?? 0) ?? []), v]);
    let best = 0;
    let bestN = -1;
    for (const [i, list] of byFloor) if (list.length > bestN) { best = i; bestN = list.length; }
    const seen = new Set<string>();
    const rank = { critical: 0, high: 1, medium: 2 } as const;
    const list = (byFloor.get(best) ?? [])
      .sort((a, b) => rank[a.severity] - rank[b.severity])
      .filter((v) => (seen.has(v.ruleId) ? false : (seen.add(v.ruleId), true)))
      .slice(0, 3);
    return { floorIdx: best, findings: list };
  }, [audit]);

  const fixes = useMemo(() => deltas.filter((d) => (d.floorIndex ?? 0) === floorIdx).slice(0, 3), [deltas, floorIdx]);
  const floor = project.floors[floorIdx];
  const fixedFloor = fixedProject.floors[floorIdx];
  if (!floor || !fixedFloor || findings.length === 0) return null;

  const findEnd = FIND_START + FIND_LEN * findings.length;
  const fixStart = findEnd + 0.2;
  const isAfter = t >= fixStart;
  const floorViolations = audit.violations.filter((v) => (v.floorIndex ?? 0) === floorIdx);
  const shown = floorViolations.slice(0, Math.max(0, Math.floor((t - PIN_START) / PIN_GAP) + 1));
  const fi = Math.min(findings.length - 1, Math.max(0, Math.floor((t - FIND_START) / FIND_LEN)));
  const inFind = t >= FIND_START && t < findEnd;
  const selected = inFind ? findings[fi] : null;
  const xi = Math.min(Math.max(fixes.length, 1) - 1, Math.max(0, Math.floor((t - fixStart) / FIX_LEN)));

  let line1 = '';
  let line2 = '';
  let tone = '#DC2626';
  if (selected) {
    line1 = selected.ruleName;
    line2 = `Drawn ${measuredText(selected)}  ·  Allowed ${selected.comparator} ${selected.limitValue} ${selected.unit}  ·  ${selected.citation}`;
  } else if (isAfter) {
    tone = '#2563EB';
    line1 = fixes[xi] ? 'Auto-fix applied' : 'All fixes applied';
    line2 = fixes[xi] ? fixes[xi].summary : `${after.violations.filter((v) => v.status === 'FAIL').length} must-fix left after re-check`;
  }
  const phaseT = selected ? (t - FIND_START) % FIND_LEN : isAfter ? (t - fixStart) % FIX_LEN : 0;
  const capOpacity = line1 ? Math.min(1, phaseT / 0.18) : 0;

  return (
    <div id="fm-sim" className="relative inline-block bg-white" style={{ width: 1200 }}>
      <Blueprint2D
        plan={isAfter ? fixedFloor : floor}
        violations={isAfter ? [] : shown}
        escapePaths={(isAfter ? after : audit).escapePaths}
        selectedViolationId={selected?.id ?? null}
        mode={isAfter ? 'after' : 'before'}
        compact
      />
      <div
        id="fm-cap"
        style={{
          position: 'absolute',
          left: 24,
          bottom: 56,
          maxWidth: 760,
          opacity: capOpacity,
          transform: `translateY(${(1 - capOpacity) * 10}px)`,
          background: 'rgba(18,17,26,0.94)',
          color: '#fff',
          borderRadius: 14,
          padding: '12px 16px',
          borderLeft: `5px solid ${tone}`,
          boxShadow: '0 12px 30px -10px rgba(0,0,0,0.5)',
          fontFamily: 'inherit',
        }}
      >
        <div style={{ fontWeight: 700, fontSize: 16 }}>{line1}</div>
        <div style={{ fontSize: 13, opacity: 0.8, marginTop: 3 }}>{line2}</div>
      </div>
    </div>
  );
}
