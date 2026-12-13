import type { AppStep } from '../types/plan';
import { DrawFixLogo } from './DrawFixLogo';
import { LanguageSwitch, useLang } from '../i18n';
import type { MsgKey } from '../i18n/en';

interface HeaderProps {
  activeStep: AppStep;
  hasPlan: boolean;
  /** Steps the person has already opened, shown with a tick. */
  visitedSteps?: AppStep[];
  onSelectStep: (step: AppStep) => void;
  onPrimaryAction: () => void;
  primaryActionLabel: string;
}

/** The numbered review flow, in order. Permit desk is a separate tool, not a step. */
export const WORKSPACE_STEPS: { id: AppStep; label: MsgKey; alwaysEnabled?: boolean }[] = [
  { id: 'upload', label: 'nav.upload', alwaysEnabled: true },
  { id: 'review', label: 'nav.review' },
  { id: 'report', label: 'nav.report' },
  { id: 'compare', label: 'nav.fixes' },
  { id: 'simulate', label: 'nav.3d' },
  { id: 'export', label: 'nav.export' },
];

export function Header({
  activeStep,
  hasPlan,
  visitedSteps = [],
  onSelectStep,
  onPrimaryAction,
  primaryActionLabel,
}: HeaderProps) {
  const { t, num } = useLang();
  const isLanding = activeStep === 'landing';
  const isDarkStudio = activeStep === 'cad' || activeStep === 'map';

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header
      className={`sticky top-0 z-30 backdrop-blur-xl border-b px-4 sm:px-6 h-[74px] flex items-center justify-between gap-3 sm:gap-5 overflow-hidden transition-colors ${
        isDarkStudio
          ? 'bg-[#0D1117]/95 border-slate-800 text-slate-100'
          : 'bg-white/95 border-[#12111A]/[0.08] text-[#12111A]'
      }`}
    >
      {/* Zone 1: Prominent Animated Brand Mark + Single-Line Wordmark */}
      <button
        type="button"
        onClick={() => onSelectStep('landing')}
        className={`inline-flex items-center gap-2.5 sm:gap-3 font-display text-lg sm:text-[1.45rem] font-extrabold tracking-tight whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB] ${
          isDarkStudio ? 'text-white' : 'text-[#12111A]'
        }`}
      >
        <DrawFixLogo size={40} />
        <span>DrawFix AI</span>
        <span className="hidden xl:inline-block text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-blue-600/15 text-blue-500 border border-blue-500/30">
          BD CAD Suite
        </span>
      </button>

      {/* Zone 2: Concise single-line navigation links */}
      {isLanding ? (
        <nav
          aria-label="Overview sections"
          className="hidden md:flex items-center gap-5 text-[15px] font-medium text-[#12111A]/75"
        >
          <button
            type="button"
            onClick={() => onSelectStep('cad')}
            className="px-3 py-1.5 rounded-lg bg-[#12111A] text-white hover:bg-[#2563EB] transition-colors whitespace-nowrap shrink-0 cursor-pointer text-sm font-semibold"
          >
            {t('nav.cad')}
          </button>
          <button
            type="button"
            onClick={() => onSelectStep('rajuk')}
            className="px-3 py-1.5 rounded-lg bg-emerald-600/10 text-emerald-800 hover:bg-emerald-600/20 border border-emerald-600/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer text-sm font-semibold"
          >
            {t('nav.rajuk')}
          </button>
          <button
            type="button"
            onClick={() => onSelectStep('fire')}
            className="px-3 py-1.5 rounded-lg bg-rose-600/10 text-rose-800 hover:bg-rose-600/20 border border-rose-600/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer text-sm font-semibold"
          >
            {t('nav.fire')}
          </button>
          <button
            type="button"
            onClick={() => onSelectStep('permits')}
            className="hover:text-[#12111A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('nav.permits')}
          </button>
          <a
            href="#rules"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('rules');
            }}
            className="hover:text-[#12111A] transition-colors whitespace-nowrap shrink-0"
          >
            {t('nav.rules')}
          </a>
        </nav>
      ) : (
        <nav
          aria-label="Workflow steps"
          className="hidden md:flex items-center gap-4 text-[14px] font-medium overflow-x-auto no-scrollbar"
        >
          {/* Integrated Architecture Studio Suite Tabs */}
          {(
            [
              { id: 'cad' as AppStep, label: t('nav.cad'), accent: 'text-sky-400' },
              { id: 'rajuk' as AppStep, label: t('nav.rajuk'), accent: 'text-emerald-400' },
              { id: 'fire' as AppStep, label: t('nav.fire'), accent: 'text-rose-400' },
            ] as const
          ).map((suite) => {
            const active = activeStep === suite.id;
            return (
              <button
                key={suite.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelectStep(suite.id)}
                className={`h-[74px] inline-flex items-center border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer font-semibold ${
                  active
                    ? isDarkStudio
                      ? 'border-sky-400 text-white'
                      : 'border-[#2563EB] text-[#12111A]'
                    : isDarkStudio
                      ? 'border-transparent text-slate-400 hover:text-white'
                      : 'border-transparent text-[#12111A]/65 hover:text-[#12111A]'
                }`}
              >
                {suite.label}
              </button>
            );
          })}

          <span aria-hidden="true" className={`h-5 w-px shrink-0 ${isDarkStudio ? 'bg-slate-700' : 'bg-slate-200'}`} />

          {WORKSPACE_STEPS.map((step, index) => {
            const disabled = !hasPlan && !step.alwaysEnabled;
            const active = activeStep === step.id;
            const done = !active && hasPlan && visitedSteps.includes(step.id);
            return (
              <button
                key={step.id}
                type="button"
                disabled={disabled}
                aria-current={active ? 'step' : undefined}
                onClick={() => onSelectStep(step.id)}
                className={`h-[74px] inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
                  active
                    ? isDarkStudio
                      ? 'border-sky-400 text-white font-semibold'
                      : 'border-[#2563EB] text-[#12111A] font-semibold'
                    : disabled
                      ? isDarkStudio
                        ? 'border-transparent text-slate-600 cursor-not-allowed'
                        : 'border-transparent text-slate-300 cursor-not-allowed'
                      : isDarkStudio
                        ? 'border-transparent text-slate-400 hover:text-white'
                        : 'border-transparent text-[#12111A]/60 hover:text-[#12111A] hover:border-slate-300'
                }`}
              >
                {done ? (
                  <span
                    aria-label={t('nav.done')}
                    className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-600 text-white text-[10px] leading-none"
                  >
                    ✓
                  </span>
                ) : (
                  <span
                    className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] leading-none tabular-nums ${
                      active
                        ? 'bg-[#2563EB] text-white'
                        : isDarkStudio
                          ? 'bg-slate-800 text-slate-400'
                          : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {num(index + 1)}
                  </span>
                )}
                <span>{t(step.label)}</span>
              </button>
            );
          })}
          <span aria-hidden="true" className={`h-5 w-px shrink-0 ${isDarkStudio ? 'bg-slate-700' : 'bg-slate-200'}`} />
          <button
            type="button"
            aria-current={activeStep === 'permits' ? 'page' : undefined}
            onClick={() => onSelectStep('permits')}
            className={`h-[74px] inline-flex items-center border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
              activeStep === 'permits'
                ? 'border-[#2563EB] text-[#12111A] font-semibold'
                : isDarkStudio
                  ? 'border-transparent text-slate-400 hover:text-white'
                  : 'border-transparent text-[#12111A]/60 hover:text-[#12111A] hover:border-slate-300'
            }`}
          >
            {t('nav.permits')}
          </button>
        </nav>
      )}

      {/* Zone 3: Single Primary Action */}
      <div className="flex items-center gap-2.5 shrink-0">
        {!isLanding && <LanguageSwitch />}
        <button
          type="button"
          onClick={onPrimaryAction}
          className={`${isLanding ? '' : 'hidden sm:inline-flex '}px-4 py-2 text-sm font-semibold text-white ${
            isDarkStudio ? 'bg-blue-600 hover:bg-blue-500' : 'bg-[#12111A] hover:bg-[#2563EB]'
          } rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]`}
        >
          {primaryActionLabel}
        </button>
      </div>
    </header>
  );
}
