import { lazy, Suspense, useMemo, type ReactNode } from 'react';
import { AlertOctagon, AlertTriangle, ArrowRight, CheckCircle2, FileText, Flame } from 'lucide-react';
import { Bi, useLang } from '../i18n';
import type {
  BuildingProject,
  ComplianceAudit,
  FixNarration,
  RemediationDelta,
} from '../types/plan';
import { Blueprint2D } from './Blueprint2D';

const PlanPreview3D = lazy(() => import('./PlanPreview3D').then((m) => ({ default: m.PlanPreview3D })));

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

      {/* What the fixes change: the numbers from the Verdict page, before to after */}
      {(() => {
        const o = originalAudit;
        const f = fixedAudit;
        const faster = Number.isFinite(o.worstEscapeSec) && Number.isFinite(f.worstEscapeSec) ? o.worstEscapeSec - f.worstEscapeSec : 0;
        const Pair = ({ from, to, good }: { from: number; to: number; good: boolean }) => (
          <span className="flex items-baseline gap-2 flex-wrap font-display text-4xl font-extrabold tracking-tight">
            <span className="text-slate-400 line-through decoration-2">{num(from)}</span>
            <ArrowRight className="w-5 h-5 text-slate-400 self-center" aria-hidden="true" />
            <span className={good ? 'text-emerald-700' : 'text-red-700'}>{num(to)}</span>
          </span>
        );
        const cards = [
          { label: t('report.sum.fail'), chip: 'bg-red-600', Icon: AlertOctagon, from: o.failCount, to: f.failCount, note: o.failCount - f.failCount > 0 ? t('report.sum.fixedN', { n: num(o.failCount - f.failCount) }) : '', still: f.failCount > 0 ? t('report.sum.stillN', { n: num(f.failCount) }) : '' },
          { label: t('report.sum.warn'), chip: 'bg-amber-500', Icon: AlertTriangle, from: o.warnCount, to: f.warnCount, note: o.warnCount - f.warnCount > 0 ? t('report.sum.fixedN', { n: num(o.warnCount - f.warnCount) }) : '', still: '' },
          { label: t('report.sum.pass'), chip: 'bg-emerald-600', Icon: CheckCircle2, from: o.passedCount, to: f.passedCount, note: '', still: '' },
        ];
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
              {cards.map(({ label, chip, Icon, from, to, note, still }) => (
                <div key={label} className="bg-white border border-slate-200/70 rounded-2xl shadow-[0_10px_30px_-18px_rgba(15,23,42,0.28)] p-5 flex flex-col justify-between gap-4 min-h-[132px]">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-sm text-slate-600 leading-snug">{label}</span>
                    <span className={`shrink-0 w-10 h-10 rounded-xl ${chip} text-white flex items-center justify-center`}>
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="space-y-1">
                    <Pair from={from} to={to} good={label !== t('report.sum.fail') || to === 0} />
                    <div className="text-xs font-semibold">
                      {note && <span className="text-emerald-700">{note}</span>} {still && <span className="text-red-700">{still}</span>}
                    </div>
                  </div>
                </div>
              ))}
              <div className="rounded-2xl p-5 flex flex-col justify-between gap-4 min-h-[132px] text-white bg-gradient-to-br from-[#2563EB] to-[#1E3A8A] shadow-[0_14px_34px_-16px_rgba(37,99,235,0.7)]">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-sm text-blue-100 leading-snug">{t('report.sum.fireTime')}</span>
                  <span className="shrink-0 w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                    <Flame className="w-5 h-5" aria-hidden="true" />
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="font-display text-3xl xl:text-4xl font-extrabold tracking-tight flex items-baseline gap-2 flex-wrap">
                    <span className="text-blue-200/80 line-through decoration-2">{beforeWorst}</span>
                    <ArrowRight className="w-5 h-5 self-center text-blue-200" aria-hidden="true" />
                    <span>{afterWorst}</span>
                  </span>
                  {faster > 0.05 && <div className="text-xs font-semibold text-emerald-200">{t('report.sum.faster', { n: num(faster, 1) })}</div>}
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-500 tabular-nums">
              {t('compare.changes')}: <strong className="text-slate-800">{num(deltas.length)}</strong>
              {' · '}
              {t('compare.noRoute')}: <strong className="text-slate-800">{num(o.trappedRoomCount)} → {num(f.trappedRoomCount)}</strong>
            </p>
          </div>
        );
      })()}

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
                  floors={proj.floors}
                  activeIndex={Math.min(selectedFloorIndex, proj.floors.length - 1)}
                  storyHeightM={proj.storyHeightM}
                  selectedRoomId={null}
                  heightClass={proj.floors.length > 1 ? 'h-[420px]' : 'h-[320px]'}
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
