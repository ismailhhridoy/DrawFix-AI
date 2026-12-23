import { ArrowLeft, ArrowRight } from 'lucide-react';

/**
 * Back and Next buttons shown at the top of every step page (under the step bar),
 * so the way forward and the way back are always in the same place.
 */
export function StepNav({
  backLabel,
  onBack,
  nextLabel,
  onNext,
}: {
  backLabel: string;
  onBack: () => void;
  nextLabel: string | null;
  onNext: () => void;
}) {
  return (
    <div className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 pt-4 flex items-center justify-between gap-3">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden />
        <span className="truncate">{backLabel}</span>
      </button>
      {nextLabel && (
        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-slate-900 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
        >
          <span className="truncate">{nextLabel}</span>
          <ArrowRight className="w-4 h-4" aria-hidden />
        </button>
      )}
    </div>
  );
}
