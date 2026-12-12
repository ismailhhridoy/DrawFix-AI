import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, Box, ChevronRight, ChevronsDown, FileDown, ScanSearch, Wrench } from 'lucide-react';
import { Blueprint2D } from './Blueprint2D';
import { BasisBadge, measuredText } from './shared';
import { SilentVideo } from './SilentVideo';
import { FindMistakesSim } from './FindMistakesSim';

const PlanPreview3D = lazy(() => import('./PlanPreview3D').then((m) => ({ default: m.PlanPreview3D })));
import type { BuildingProject, ComplianceAudit, RemediationDelta, Violation } from '../types/plan';

const STEPS = [
  { Icon: ScanSearch, label: 'Find mistakes' },
  { Icon: Wrench, label: 'Auto-fix' },
  { Icon: Box, label: 'See it in 3D' },
  { Icon: FileDown, label: 'Export' },
] as const;

function StepStrip() {
  return (
    <ol className="max-w-[1100px] mx-auto mb-8 grid grid-cols-2 sm:flex sm:items-center sm:justify-center gap-3 sm:gap-2" aria-label="How DrawFix works">
      {STEPS.map(({ Icon, label }, i) => (
        <li key={label} className="contents">
          <div className="flex items-center gap-3 rounded-full bg-[#F1F4FB] border border-[#12111A]/[0.06] pl-2 pr-5 py-2">
            <span className="w-9 h-9 rounded-full bg-[#12111A] text-white flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block text-[11px] font-semibold text-[#2563EB]">Step {i + 1}</span>
              <span className="block text-[15px] font-bold text-[#12111A] whitespace-nowrap">{label}</span>
            </span>
          </div>
          {i < STEPS.length - 1 && <ChevronRight className="hidden sm:block w-5 h-5 text-[#12111A]/35 shrink-0" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  );
}

interface Props {
  project: BuildingProject;
  audit: ComplianceAudit;
  fixedProject?: BuildingProject;
  after?: ComplianceAudit;
  deltas?: RemediationDelta[];
}

const STEP_MS = 3200;

/**
 * Animated "find the mistakes" strip on the demo building we already use: the plan on the left,
 * the findings on the right, one after another, each with the measured value, the limit and the clause.
 * Everything comes from the real audit; nothing is typed in.
 */
export function FindMistakes({ project, audit, fixedProject, after, deltas }: Props) {
  if (new URLSearchParams(window.location.search).get('fm') === 'sim' && fixedProject && after) {
    return <FindMistakesSim project={project} audit={audit} fixedProject={fixedProject} after={after} deltas={deltas ?? []} />;
  }
  // `?fm=live` shows the interactive version (used to record the film); everyone else sees the film.
  const live = new URLSearchParams(window.location.search).get('fm') === 'live';
  return <FindMistakesSection project={project} audit={audit} live={live} fixedProject={fixedProject} />;
}

function FindMistakesSection({ project, audit, live, fixedProject }: Props & { live: boolean }) {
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
      .slice(0, 4);
    return { floorIdx: best, findings: list };
  }, [audit]);

  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || findings.length < 2) return;
    const id = window.setInterval(() => setActive((a) => (a + 1) % findings.length), STEP_MS);
    return () => window.clearInterval(id);
  }, [paused, findings.length]);

  const floor = project.floors[floorIdx];
  if (!floor || findings.length === 0) return null;
  const floorViolations = audit.violations.filter((v) => (v.floorIndex ?? 0) === floorIdx);
  const current = findings[active] ?? findings[0];

  return (
    <section className="bg-white px-4 sm:px-8 pt-14 sm:pt-16">
      <div className="max-w-[1180px] mx-auto">
        {live && (
        <div className="max-w-3xl">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.1] text-balance">
            Every mistake found, <span className="text-[#2563EB]">with the rule behind it</span>
          </h2>
          <p className="mt-3 text-[#12111A]/70 leading-relaxed">
            DrawFix measures the drawing, points to the exact spot and names the clause it fails.
          </p>
        </div>
        )}
        {!live && <StepStrip />}
        {!live ? (
          <div className="max-w-[1100px] mx-auto rounded-3xl overflow-hidden border border-[#12111A]/10 shadow-[0_30px_80px_-40px_rgba(18,17,26,0.35)]">
            <SilentVideo label="Mistakes found on a floor plan" src="/find-mistakes.mp4" poster="/find-mistakes-poster.jpg" className="w-full aspect-[1376/880]" />
          </div>
        ) : (
        <div
          id="fm-grid"
          className="mt-8 grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-5 items-start"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div className="rounded-3xl border border-[#12111A]/10 bg-white p-2 sm:p-3 shadow-[0_30px_80px_-40px_rgba(18,17,26,0.35)] min-w-0">
            <Blueprint2D
              plan={floor}
              violations={floorViolations}
              escapePaths={audit.escapePaths}
              selectedViolationId={current.id}
              onSelectViolation={(id) => {
                const i = findings.findIndex((f) => f.id === id);
                if (i >= 0) setActive(i);
              }}
              mode="before"
              compact
            />
          </div>

          <div className="space-y-3">
            {findings.map((f, i) => {
              const on = i === active;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActive(i)}
                  aria-pressed={on}
                  className={`relative w-full text-left rounded-2xl border p-4 transition-all cursor-pointer overflow-hidden ${
                    on ? 'bg-[#12111A] text-white border-[#12111A] shadow-xl' : 'bg-[#F1F4FB] border-transparent hover:border-[#2563EB]/30'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className={`mt-0.5 w-8 h-8 shrink-0 rounded-xl flex items-center justify-center ${on ? 'bg-[#DC2626]' : 'bg-white text-[#DC2626]'}`}>
                      <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold leading-snug">{f.ruleName}</div>
                      {on && (
                        <div className="mt-2 space-y-2 text-sm">
                          <div className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                            <span className="text-red-300">Drawn: <b>{measuredText(f)}</b></span>
                            <span className="text-emerald-300">Allowed: <b>{f.comparator} {f.limitValue} {f.unit}</b></span>
                          </div>
                          <div className="flex items-start gap-2 text-white/75">
                            <BookOpen className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                            <span>{f.citation}</span>
                          </div>
                          <BasisBadge basis={f.basis} />
                        </div>
                      )}
                    </div>
                  </div>
                  {on && !paused && findings.length > 1 && (
                    <span key={active} className="absolute left-0 bottom-0 h-0.5 bg-[#60A5FA] animate-[fmbar_3.2s_linear_forwards]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
        )}
        {!live && fixedProject && (
          <>
            <div className="flex justify-center py-6" aria-hidden="true">
              <span className="w-12 h-12 rounded-full bg-[#2563EB] text-white flex items-center justify-center shadow-lg shadow-blue-600/30 animate-bounce">
                <ChevronsDown className="w-6 h-6" />
              </span>
            </div>
            <div className="max-w-[1100px] mx-auto rounded-3xl overflow-hidden border border-[#12111A]/10 shadow-[0_30px_80px_-40px_rgba(18,17,26,0.35)] pointer-events-none select-none">
              <Suspense fallback={<div className="h-[520px] bg-[#F1F4FB]" />}>
                <PlanPreview3D
                  floors={fixedProject.floors}
                  activeIndex={floorIdx}
                  storyHeightM={fixedProject.storyHeightM}
                  selectedRoomId={null}
                  heightClass="h-[520px]"
                  autoRotate
                  bare
                  fileName="drawfix-3d-fixed"
                />
              </Suspense>
            </div>
          </>
        )}
      </div>
      <style>{'@keyframes fmbar{from{width:0}to{width:100%}}'}</style>
    </section>
  );
}
