import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { requestAiReview, type AiReview, type AiVerdict } from '../engine/aiReview';
import { useLang } from '../i18n';
import type { BuildingProject, ComplianceAudit } from '../types/plan';

const CHIP: Record<AiVerdict, string> = {
  real: 'bg-red-100 text-red-800',
  doubtful: 'bg-amber-100 text-amber-800',
  unsure: 'bg-slate-100 text-slate-700',
};

export function AiReviewPanel({ project, audit }: { project: BuildingProject; audit: ComplianceAudit }) {
  const { t, num, showEn, showBn } = useLang();
  const [state, setState] = useState<'idle' | 'busy' | 'off' | AiReview>('idle');
  const run = async () => {
    setState('busy');
    setState((await requestAiReview(project, audit)) ?? 'off');
  };
  const both = (en: string, bn: string) => (
    <>
      {showEn && <span className="block">{en}</span>}
      {showBn && bn && <span className="block">{bn}</span>}
    </>
  );
  const review = typeof state === 'object' ? state : null;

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
          disabled={state === 'busy'}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg cursor-pointer disabled:opacity-50"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          {state === 'busy' ? t('aiReview.busy') : t('aiReview.button')}
        </button>
      </div>
      {state === 'off' && (
        <p role="status" className="text-xs text-amber-800">{t('aiReview.off')}</p>
      )}
      {review && (
        <div className="space-y-3 text-sm text-slate-800" role="status">
          <p>{both(review.summaryEn, review.summaryBn)}</p>
          <ul className="space-y-2">
            {review.findings.map((f) => (
              <li key={f.n} className="flex items-start gap-2 text-xs">
                <span className={`shrink-0 rounded-md px-2 py-0.5 font-semibold ${CHIP[f.verdict]}`}>
                  {num(f.n)}. {t(`aiReview.${f.verdict}`)}
                </span>
                <span>
                  <span className="font-semibold">{audit.violations[f.n - 1]?.roomName}: </span>
                  {both(f.reasonEn, f.reasonBn)}
                </span>
              </li>
            ))}
          </ul>
          {review.observations.length > 0 && (
            <div className="text-xs">
              <div className="font-semibold">{t('aiReview.also')}</div>
              <ul className="list-disc pl-5 space-y-1">
                {review.observations.map((o) => (
                  <li key={o.en}>{both(o.en, o.bn)}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
