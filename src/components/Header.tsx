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
  /** Opens the account dialog. Left out when the server has no accounts. */
  onOpenAccount?: () => void;
  accountLabel?: string;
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

/** The three things a person does. Each groups one or more of the detailed steps. */
export const STEP_GROUPS: { id: string; label: MsgKey; steps: AppStep[] }[] = [
  { id: 'open', label: 'nav.g1', steps: ['upload', 'review'] },
  { id: 'verdict', label: 'nav.g2', steps: ['report'] },
  { id: 'decide', label: 'nav.g3', steps: ['compare', 'simulate', 'export'] },
];

/** Second row shown under the header when the current group has more than one page. */
export function SubSteps({
  activeStep,
  hasPlan,
  onSelectStep,
}: {
  activeStep: AppStep;
  hasPlan: boolean;
  onSelectStep: (step: AppStep) => void;
}) {
  const { t } = useLang();
  const group = STEP_GROUPS.find((g) => g.steps.includes(activeStep));
  if (!group || group.steps.length < 2) return null;
  return (
    <div className="flex justify-center px-4 sm:px-8 pt-3">
      <nav
        aria-label="Pages in this step"
        className="inline-flex items-center gap-1 p-1 rounded-full bg-white/80 border border-slate-200 text-sm"
      >
        {group.steps.map((id) => {
          const step = WORKSPACE_STEPS.find((s) => s.id === id)!;
          const disabled = !hasPlan && !step.alwaysEnabled;
          const active = id === activeStep;
          return (
            <button
              key={id}
              type="button"
              disabled={disabled}
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelectStep(id)}
              className={`h-9 px-4 rounded-full whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
                active
                  ? 'bg-[#2563EB] text-white font-semibold'
                  : disabled
                    ? 'text-slate-300 cursor-not-allowed'
                    : 'text-[#12111A]/70 hover:bg-slate-100'
              }`}
            >
              {t(step.label)}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export function Header({
  activeStep,
  hasPlan,
  visitedSteps = [],
  onSelectStep,
  onPrimaryAction,
  primaryActionLabel,
  onOpenAccount,
  accountLabel,
}: HeaderProps) {
  const { t, num } = useLang();
  const isLanding = activeStep === 'landing';

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-xl border-b border-[#12111A]/[0.08] px-4 sm:px-6 h-[80px] flex items-center justify-between gap-3 lg:gap-4 overflow-hidden">
      {/* Zone 1: Prominent Animated Brand Mark + Single-Line Wordmark */}
      <button
        type="button"
        onClick={() => onSelectStep('landing')}
        className="inline-flex items-center gap-3 sm:gap-3.5 font-display text-xl xl:text-[1.65rem] font-extrabold tracking-tight text-[#12111A] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
      >
        <DrawFixLogo size={44} />
        <span>DrawFix AI</span>
      </button>

      {/* Zone 2: Concise single-line navigation links */}
      {isLanding ? (
        <nav
          aria-label="Overview sections"
          className="hidden md:flex items-center gap-7 text-base font-medium text-[#12111A]/70"
        >
          <a
            href="#process"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('process');
            }}
            className="hover:text-[#12111A] transition-colors whitespace-nowrap shrink-0"
          >
            {t('nav.process')}
          </a>
          <a
            href="#workflows"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('workflows');
            }}
            className="hover:text-[#12111A] transition-colors whitespace-nowrap shrink-0"
          >
            {t('nav.workflows')}
          </a>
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
          <a
            href="#faq"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('faq');
            }}
            className="hover:text-[#12111A] transition-colors whitespace-nowrap shrink-0"
          >
            {t('nav.faq')}
          </a>
        </nav>
      ) : (
        <nav
          aria-label="Workflow steps"
          className="hidden xl:flex items-center gap-0.5 p-1 rounded-full bg-white border border-slate-200 shadow-[0_6px_20px_-12px_rgba(15,23,42,0.3)] text-[14px] xl:text-[15px] font-medium shrink-0"
        >
          {STEP_GROUPS.map((group, index) => {
            const first = WORKSPACE_STEPS.find((s) => s.id === group.steps[0])!;
            const disabled = !hasPlan && !first.alwaysEnabled;
            const active = group.steps.includes(activeStep);
            const activeIndex = STEP_GROUPS.findIndex((g) => g.steps.includes(activeStep));
            const done = !active && hasPlan && activeIndex > index;
            return (
              <button
                key={group.id}
                type="button"
                disabled={disabled}
                aria-current={active ? 'step' : undefined}
                onClick={() => onSelectStep(group.steps[0])}
                className={`h-10 px-3 xl:px-4 rounded-full inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
                  active
                    ? 'bg-[#12111A] text-white font-semibold'
                    : disabled
                      ? 'text-slate-300 cursor-not-allowed'
                      : 'text-[#12111A]/70 hover:text-[#12111A] hover:bg-slate-100'
                }`}
              >
                {done ? (
                  <span
                    aria-label={t('nav.done')}
                    className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] leading-none"
                  >
                    ✓
                  </span>
                ) : (
                  <span
                    className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] leading-none tabular-nums ${
                      active ? 'bg-white text-[#12111A]' : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {num(index + 1)}
                  </span>
                )}
                <span>{t(group.label)}</span>
              </button>
            );
          })}
          <span aria-hidden="true" className="h-6 w-px bg-slate-200 shrink-0" />
          <button
            type="button"
            aria-current={activeStep === 'permits' ? 'page' : undefined}
            onClick={() => onSelectStep('permits')}
            className={`h-10 px-3 xl:px-4 rounded-full inline-flex items-center transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
              activeStep === 'permits'
                ? 'bg-[#12111A] text-white font-semibold'
                : 'text-[#12111A]/70 hover:text-[#12111A] hover:bg-slate-100'
            }`}
          >
            {t('nav.permits')}
          </button>
        </nav>
      )}

      {/* Zone 3: Single Primary Action */}
      <div className="flex items-center gap-3 shrink-0">
        {!isLanding && <LanguageSwitch />}
        {onOpenAccount && (
          <button
            type="button"
            onClick={onOpenAccount}
            className="px-3 py-2 text-sm font-semibold text-[#12111A] border border-slate-300 hover:bg-slate-100 rounded-lg whitespace-nowrap shrink-0 cursor-pointer max-w-[10rem] truncate"
          >
            {accountLabel}
          </button>
        )}
        <button
          type="button"
          onClick={onPrimaryAction}
          className={`${isLanding ? "" : "hidden sm:inline-flex "}px-5 py-2.5 text-sm font-semibold text-white bg-[#12111A] hover:bg-[#2563EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]`}
        >
          {primaryActionLabel}
        </button>
      </div>
    </header>
  );
}
