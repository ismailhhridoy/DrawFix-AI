import { lazy, Suspense, useMemo, type ReactNode } from 'react';
import { ArrowRight, CheckCircle2, FileText } from 'lucide-react';
import { Bi, useLang } from '../i18n';
import type {
  BuildingProject,
  ComplianceAudit,
  FixNarration,
  RemediationDelta,
} from '../types/plan';
import { Blueprint2D } from './Blueprint2D';

const PlanPreview3D = lazy(() => import('./PlanPreview3D').then((m) => ({ default: m.PlanPreview3D })));

const KPI_TILE =
  'bg-white border border-slate-200/70 rounded-2xl shadow-[0_10px_30px_-18px_rgba(15,23,42,0.28)] p-5 flex flex-col justify-between gap-4 min-h-[112px]';

interface StepCompareProps {
  originalProject: BuildingProject;
  originalAudit: ComplianceAudit;
  fixedProject: BuildingProject;
  fixedAudit: ComplianceAudit;
  selectedFloorIndex: number;
  onSelectFloor: (floorIdx: number) => void;
  deltas: RemediationDelta[];
  narration: FixNarration;
  narratingAi: boolean;
  /** Whether the right-hand plan shows the fixed-rule fixes or AI changes a person approved. */
  afterSource?: 'rules' | 'ai';
  /** The AI design agent panel (lazy-loaded by the app). */
  agentPanel?: ReactNode;
  onProceedTo3D: () => void;
  /** Officers do not need the 3D views. */
  hide3D?: boolean;
  /** Hide only the button that opens the 3D page (officers have no 3D page but still see the before/after 3D here). */
  hideSimulate?: boolean;
}

export function StepCompare({
  originalProject,
  originalAudit,
  fixedProject,
  fixedAudit,
  selectedFloorIndex,
  onSelectFloor,
  deltas,
  narration,
  narratingAi,
  afterSource = 'rules',
  agentPanel,
  onProceedTo3D,
  hide3D = false,
  hideSimulate = false,
}: StepCompareProps) {
  const { t, num } = useLang();
  const isMultiFloor = originalProject.floors.length > 1;
  // Doors and walls the fixes touched, so the 3D can show them in blue.
  const changedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const d of deltas) {
      ids.add(d.targetId);
      if (d.wallShift) ids.add(d.wallShift.wallId);
    }
    return ids;
  }, [deltas]);
  // Short text over each changed door: the numbers before and after.
  const labels = useMemo(() => {
    const before = new Map<string, string>();
    const after = new Map<string, string>();
    for (const d of deltas) {
      const b = d.deltaBeforeM;
      const a = d.deltaAfterM;
      if (d.action === 'unlock_exit') {
        before.set(d.targetId, t('compare.3dLocked'));
        after.set(d.targetId, t('compare.3dUnlocked', { m: num(a ?? 0, 2) }));
      } else if (d.action === 'widen_door' || d.action === 'widen_passage') {
        before.set(d.targetId, `${num(b ?? 0, 2)} m`);
        after.set(d.targetId, `${num(b ?? 0, 2)} → ${num(a ?? 0, 2)} m`);
      } else if (d.targetType === 'door') {
        before.set(d.targetId, t('compare.3dChanged'));
        after.set(d.targetId, t('compare.3dChanged'));
      }
    }
    return { before, after };
  }, [deltas, t, num]);
  const origFloor =
    originalProject.floors[selectedFloorIndex] || originalProject.floors[0];
  const fixedFloor =
    fixedProject.floors[selectedFloorIndex] || fixedProject.floors[0];
  const activeIdx = origFloor.floorIndex ?? selectedFloorIndex;
  const activeLbl = origFloor.floorLabel || (activeIdx === 0 ? 'GF' : `L${activeIdx + 1}`);

  const origFloorViolations = originalAudit.violations.filter(
    (v) => (v.floorIndex ?? 0) === activeIdx
  );
  const fixedFloorViolations = fixedAudit.violations.filter(
    (v) => (v.floorIndex ?? 0) === activeIdx
  );

  const beforeWorst = Number.isFinite(originalAudit.worstEscapeSec)
    ? t('common.seconds', { n: num(originalAudit.worstEscapeSec, 1) })
    : t('compare.blocked');
  const afterWorst = Number.isFinite(fixedAudit.worstEscapeSec)
    ? t('common.seconds', { n: num(fixedAudit.worstEscapeSec, 1) })
    : t('compare.blocked');

  return (
    <main className="w-full max-w-[1380px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200/90 pb-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t('compare.title')}
          </h1>
          <p className="text-sm text-slate-600">
            {t('compare.lead')}
          </p>
        </div>

        {!hide3D && !hideSimulate && (
        <button
          type="button"
          onClick={onProceedTo3D}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
        >
          {t('compare.watch3d')}
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
        )}
      </div>

      <p className={`text-xs font-semibold ${afterSource === 'ai' ? 'text-slate-900' : 'text-slate-600'}`}>
        {afterSource === 'ai' ? t('agent.compareSource.ai') : t('agent.compareSource.rules')}
      </p>

      {/* Building-Wide Before / After KPI Comparison Strip */}
      {/* Side-by-side 3D: what the fixes change, in blue */}
      {!hide3D && (
      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-[0_10px_30px_-18px_rgba(15,23,42,0.28)] p-4 space-y-3">
        <div className="text-sm font-semibold text-slate-900">{t('compare.3dTitle', { n: deltas.length })}</div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {([['before', originalProject], ['after', fixedProject]] as const).map(([which, proj]) => (
            <div key={which} className="space-y-1">
              <div className="text-xs font-semibold text-slate-700">{t(which === 'before' ? 'compare.before' : 'compare.after')}</div>
              <Suspense fallback={<div role="status" className="h-[320px] flex items-center justify-center text-xs text-slate-500">{t('preview3d.loading')}</div>}>
                <PlanPreview3D
                  floors={[proj.floors[Math.min(selectedFloorIndex, proj.floors.length - 1)]]}
                  activeIndex={0}
                  storyHeightM={proj.storyHeightM}
                  selectedRoomId={null}
                  heightClass="h-[320px]"
                  changedIds={changedIds}
                  changedColor={which === 'after' ? 0x2563eb : 0xdc2626}
                  changedLabels={labels[which]}
                  autoRotate={false}
                  fileName={`drawfix-3d-${which}`}
                  hint={which === 'after' ? t('compare.3dHint') : t('compare.3dHintBefore')}
                />
              </Suspense>
            </div>
          ))}
        </div>
      </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={KPI_TILE}>
          <div className="text-sm text-slate-600">{t('compare.failed')}</div>
          <div className="font-display text-2xl font-extrabold tabular-nums">
            <span className="text-red-700">{t('report.nFail', { n: originalAudit.failCount })}</span>{' '}
            <span className="text-slate-400">→</span>{' '}
            <span className="text-emerald-700">{t('report.nFail', { n: fixedAudit.failCount })}</span>
          </div>
        </div>
        <div className={KPI_TILE}>
          <div className="text-sm text-slate-600">{t('compare.slowest')}</div>
          <div className="font-display text-2xl font-extrabold tabular-nums">
            <span className="text-red-700">{beforeWorst}</span>{' '}
            <span className="text-slate-400">→</span>{' '}
            <span className="text-emerald-700">{afterWorst}</span>
          </div>
        </div>
        <div className={KPI_TILE}>
          <div className="text-sm text-slate-600">{t('compare.noRoute')}</div>
          <div className="font-display text-2xl font-extrabold tabular-nums">
            <span className="text-red-700">{num(originalAudit.trappedRoomCount)}</span>{' '}
            <span className="text-slate-400">→</span>{' '}
            <span className="text-emerald-700">{num(fixedAudit.trappedRoomCount)}</span>
          </div>
        </div>
        <div className={KPI_TILE}>
          <div className="text-sm text-slate-600">{t('compare.changes')}</div>
          <div className="font-display text-2xl font-extrabold text-slate-900 tabular-nums">
            {num(deltas.length)}
          </div>
        </div>
      </div>

      {/* AI Fix Narration + Deterministic Change Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 bg-white border border-slate-200/90 rounded-2xl shadow-[0_10px_30px_-18px_rgba(15,23,42,0.28)] p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900">
              <FileText className="w-3.5 h-3.5 text-blue-700" />
              {t('compare.summary')}
            </div>
            <span className="text-[11px] font-mono text-slate-500">
              {narratingAi ? t('common.updating') : t('compare.delta')}
            </span>
          </div>

          <Bi
            as="div"
            className="font-display text-base font-semibold text-slate-900"
            en={narration.headlineEn}
            bn={narration.headlineBn}
          />
          <Bi
            className="text-sm text-slate-700 leading-relaxed"
            en={narration.summaryEn}
            bn={narration.summaryBn}
          />
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200/90 rounded-2xl shadow-[0_10px_30px_-18px_rgba(15,23,42,0.28)] p-5 space-y-3">
          <div className="text-xs font-semibold text-slate-900 border-b border-slate-200 pb-2.5">
            {t('compare.copyTitle')}
          </div>
          {deltas.length === 0 && (
            <p className="text-sm text-slate-600">
              {t('compare.noFix')}
            </p>
          )}
          <ul className="divide-y divide-slate-200/80 text-sm max-h-[340px] overflow-y-auto">
            {deltas.map((delta) => (
              <li key={delta.id} className="py-2.5 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <Bi as="div" className="text-slate-900 font-medium" en={delta.summary} bn={delta.summaryBn} />
                  {delta.deltaBeforeM !== undefined && delta.deltaAfterM !== undefined && (
                    <div className="text-xs font-mono text-slate-500 tabular-nums">
                      {num(delta.deltaBeforeM, 2)} m → {num(delta.deltaAfterM, 2)} m
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Floor Switcher for Multi-Floor Side-by-Side Comparison */}
      {isMultiFloor && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200/90 rounded-2xl shadow-[0_10px_30px_-18px_rgba(15,23,42,0.28)] px-4 py-3 text-xs">
          <span className="font-mono text-slate-700">
            {t('compare.floor')} <strong>[{activeLbl}] {origFloor.floorName}</strong>
          </span>
          <div className="flex flex-wrap items-center gap-1.5 font-mono">
            {originalProject.floors.map((fl, idx) => {
              const lbl = fl.floorLabel || (idx === 0 ? 'GF' : `L${idx + 1}`);
              const beforeF =
                originalAudit.floorSummaries?.find((s) => s.floorIndex === idx)
                  ?.failCount ?? 0;
              const afterF =
                fixedAudit.floorSummaries?.find((s) => s.floorIndex === idx)
                  ?.failCount ?? 0;
              return (
                <button
                  key={fl.id}
                  type="button"
                  onClick={() => onSelectFloor(idx)}
                  className={`px-3 py-1 rounded-lg border cursor-pointer transition-colors ${
                    idx === selectedFloorIndex
                      ? 'border-slate-900 bg-slate-900 text-white font-semibold'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {lbl} ({num(beforeF)}→{num(afterF)})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Side-by-side 2D Blueprints */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Blueprint2D
          plan={origFloor}
          violations={origFloorViolations}
          escapePaths={originalAudit.escapePaths}
          title={
            isMultiFloor
              ? `${t('compare.before')} [${activeLbl}]`
              : t('compare.before')
          }
          mode="before"
          compact
        />
        <Blueprint2D
          plan={fixedFloor}
          violations={fixedFloorViolations}
          escapePaths={fixedAudit.escapePaths}
          title={
            isMultiFloor
              ? `${t('compare.after')} [${activeLbl}]`
              : t('compare.after')
          }
          mode="after"
          compact
        />
      </div>

      {agentPanel}
    </main>
  );
}
