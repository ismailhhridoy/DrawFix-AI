import { useEffect, useState } from 'react';
import { usePersist } from '../ai/persist';
import { Check, Loader2, Sparkles } from 'lucide-react';
import { requestAiReview, type AiReview } from '../engine/aiReview';
import { measuredText } from './shared';
import { useLang } from '../i18n';
import type { BuildingProject, ComplianceAudit } from '../types/plan';

type Stage = 'draw' | 'send' | 'check' | 'clean';
const STAGES: Stage[] = ['draw', 'send', 'check', 'clean'];

/**
 * The AI second opinion. While it works, the panel lists the findings it is checking and the steps it goes
 * through, so the person can read instead of wait. The answer itself is shown on each finding below, not here.
 */
export function AiReviewPanel({
  project,
  audit,
}: {
  project: BuildingProject;
  audit: ComplianceAudit;
}) {
  const { t, num, uiLang, showEn, showBn } = useLang();
  // Kept outside this screen: the review keeps running if the person opens another tab, and is here when they return.
  const k = `review:${project.id}:${audit.violations.map((v) => v.id).join()}`;
  const [job, setJob] = usePersist<{ status: 'idle' | 'busy' | 'off'; stage: Stage; startedAt: number }>(`${k}:job`, { status: 'idle', stage: 'draw', startedAt: 0 });
  const [result, setResult] = usePersist<AiReview | null>(`${k}:result`, null);
  const [, tick] = useState(0);
  const state: 'idle' | 'busy' | 'off' | AiReview = result ?? job.status;
  const secs = job.status === 'busy' ? Math.floor((Date.now() - job.startedAt) / 1000) : 0;
  // The first two steps are real; the last two follow the usual wait.
  const stage: Stage = job.stage === 'send' && secs >= 14 ? 'clean' : job.stage === 'send' && secs >= 3 ? 'check' : job.stage;

  // Redraw once a second while waiting, so the seconds and steps move.
  useEffect(() => {
    if (job.status !== 'busy') return;
    const id = window.setInterval(() => tick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [job.status]);

  const run = async () => {
    setResult(null);
    setJob({ status: 'busy', stage: 'draw', startedAt: Date.now() });
    const review = await requestAiReview(project, audit, (s) => setJob((j) => ({ ...j, stage: s })));
    setResult(review);
    setJob((j) => ({ ...j, status: review ? 'idle' : 'off' }));
  };

  const review = typeof state === 'object' ? state : null;
  const count = (v: 'real' | 'doubtful' | 'unsure') => review?.findings.filter((f) => f.verdict === v).length ?? 0;
  const shown = audit.violations.slice(0, 30);

  return (
    <section className="bg-white border border-violet-200 rounded-2xl px-5 py-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">{t('aiReview.title')}</h2>
          <p className="text-xs text-slate-600">{t('aiReview.lead')}</p>
        </div>
        <button
          type="button"
          onClick={() => void run()}
          disabled={job.status === 'busy'}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg cursor-pointer disabled:opacity-50"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          {job.status === 'busy' ? t('aiReview.busy') : t('aiReview.button')}
        </button>
      </div>

      {job.status === 'busy' && (
        <div className="grid gap-4 md:grid-cols-2" role="status" aria-live="polite">
          <ol className="space-y-1.5 text-sm">
            {STAGES.map((s, i) => {
              const at = STAGES.indexOf(stage);
              const done = i < at;
              return (
                <li key={s} className={`flex items-start gap-2 ${i > at ? 'text-slate-400' : 'text-slate-800'}`}>
                  {done ? (
                    <Check className="w-4 h-4 mt-0.5 text-emerald-600 shrink-0" aria-hidden="true" />
                  ) : i === at ? (
                    <Loader2 className="w-4 h-4 mt-0.5 text-violet-700 animate-spin shrink-0" aria-hidden="true" />
                  ) : (
                    <span className="w-4 h-4 mt-0.5 shrink-0" />
                  )}
                  <span>{t(`aiReview.step.${s}` as 'aiReview.step.draw', { n: num(shown.length), f: num(project.floors.length) })}</span>
                </li>
              );
            })}
            <li className="pt-1 text-xs text-slate-500 tabular-nums">{t('aiReview.wait', { s: num(secs) })}</li>
          </ol>
          <ul className="space-y-1 max-h-44 overflow-y-auto text-xs border-l border-slate-200 pl-4">
            {shown.map((v, i) => (
              <li key={v.id} className="flex gap-2">
                <span className="font-mono text-slate-400 w-5 shrink-0">{num(i + 1)}</span>
                <span>
                  <span className="font-semibold text-slate-800">{v.roomName}</span> · {v.ruleName}{' '}
                  <span className="font-mono text-slate-500">{measuredText(v, uiLang)}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {job.status === 'off' && !result && <p role="status" className="text-xs text-amber-800">{t('aiReview.off')}</p>}

      {review && (
        <div className="space-y-2 text-sm text-slate-800" role="status">
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-md px-2 py-0.5 bg-red-100 text-red-800">{t('aiReview.real')}: {num(count('real'))}</span>
            <span className="rounded-md px-2 py-0.5 bg-amber-100 text-amber-800">{t('aiReview.doubtful')}: {num(count('doubtful'))}</span>
            <span className="rounded-md px-2 py-0.5 bg-slate-100 text-slate-700">{t('aiReview.unsure')}: {num(count('unsure'))}</span>
          </div>
          <p>
            {showEn && <span className="block">{review.summaryEn}</span>}
            {showBn && review.summaryBn && <span className="block">{review.summaryBn}</span>}
          </p>
          <p className="text-xs text-slate-500">{t('aiReview.onRows')}</p>
          {review.observations.length > 0 && (
            <div className="text-xs">
              <div className="font-semibold">{t('aiReview.also')}</div>
              <ul className="list-disc pl-5 space-y-1">
                {review.observations.map((o) => (
                  <li key={o.en}>
                    {showEn && <span className="block">{o.en}</span>}
                    {showBn && o.bn && <span className="block">{o.bn}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
