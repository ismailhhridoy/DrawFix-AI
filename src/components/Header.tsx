import type { AppStep } from '../types/plan';
import { DrawFixLogo } from './DrawFixLogo';
import { LanguageSwitch, useLang } from '../i18n';
import type { MsgKey } from '../i18n/en';

/** Who is using the app. Chosen on the landing page, no sign-in needed. */
export type Audience = 'architect' | 'officer';

interface HeaderProps {
  activeStep: AppStep;
  hasPlan: boolean;
  /** Steps the person has already opened, shown with a tick. */
  visitedSteps?: AppStep[];
  onSelectStep: (step: AppStep) => void;
  onPrimaryAction: () => void;
  /** Null hides the button (the last step has no next step). */
  primaryActionLabel: string | null;
  /** Opens the account dialog. Left out when the server has no accounts. */
  onOpenAccount?: () => void;
  accountLabel?: string;
  audience?: Audience | null;
  /** Switches role in place, keeping the plan. */
  onSetAudience?: (a: Audience) => void;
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

/** The steps one role sees. Architects fix the drawing and prepare the filing (Permit desk); officers see the fixes with before/after 3D, but skip the separate 3D page and the Permit desk (they send the objection sheet, not a 3D link). */
export function stepsFor(audience: Audience | null | undefined) {
  if (audience === 'officer') {
    return {
      steps: WORKSPACE_STEPS.filter((s) => s.id !== 'simulate'),
      groups: STEP_GROUPS.map((g) => (g.id === 'decide' ? { ...g, steps: g.steps.filter((s) => s !== 'simulate') } : g)),
      showPermits: false,
    };
  }
  return { steps: WORKSPACE_STEPS, groups: STEP_GROUPS, showPermits: true };
}

/** Second row shown under the header when the current group has more than one page. */
export function SubSteps({
  activeStep,
  hasPlan,
  onSelectStep,
  audience,
}: {
  activeStep: AppStep;
  hasPlan: boolean;
  onSelectStep: (step: AppStep) => void;
  audience?: Audience | null;
}) {
  const { t } = useLang();
  const { groups } = stepsFor(audience);
  const group = groups.find((g) => g.steps.includes(activeStep));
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
  audience,
  onSetAudience,
}: HeaderProps) {
  const { t, num } = useLang();
  const { groups: stepGroups, showPermits } = stepsFor(audience);
  const isLanding = activeStep === 'landing';

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      // Put the section's top edge right under the sticky header.
      const bar = document.querySelector('header')?.getBoundingClientRect().height ?? 0;
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - bar, behavior: 'smooth' });
    }
  };

  return (
    <header className={`sticky top-0 z-30 bg-white/90 backdrop-blur-xl border-b border-[#12111A]/[0.08] px-4 sm:px-6 py-[5px] flex items-center justify-between gap-x-3 gap-y-1 lg:gap-x-4 overflow-hidden ${isLanding ? '' : 'flex-wrap'}`}>
      {/* Zone 1: Prominent Animated Brand Mark + Single-Line Wordmark */}
      <button
        type="button"
        onClick={() => {
          // The logo always returns to the very top of the landing page.
          if (!isLanding) onSelectStep('landing');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        className="inline-flex items-center gap-3 sm:gap-3.5 font-display text-lg xl:text-[1.25rem] font-extrabold tracking-tight text-[#12111A] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
      >
        <DrawFixLogo size={44} />
        <span>DrawFix AI</span>
      </button>

      {/* Zone 2: Concise single-line navigation links */}
      {isLanding ? (
        <nav
          aria-label="Overview sections"
          className="hidden md:flex items-center gap-0.5 px-1 py-0.5 rounded-full bg-[#F1F4FB] border border-[#12111A]/[0.06] text-[14px] font-semibold text-[#12111A]/70"
        >
          <a
            href="#process"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('process');
            }}
            className="px-4 py-1 rounded-full hover:bg-white hover:text-[#2563EB] hover:shadow-sm transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2563EB]"
          >
            {t('nav.process')}
          </a>
          <a
            href="#workflows"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('workflows');
            }}
            className="px-4 py-1 rounded-full hover:bg-white hover:text-[#2563EB] hover:shadow-sm transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2563EB]"
          >
            {t('nav.workflows')}
          </a>
          <button
            type="button"
            onClick={() => onSelectStep('permits')}
            className="px-4 py-1 rounded-full hover:bg-white hover:text-[#2563EB] hover:shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2563EB]"
          >
            {t('nav.permits')}
          </button>
          <a
            href="#rules"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('rules');
            }}
            className="px-4 py-1 rounded-full hover:bg-white hover:text-[#2563EB] hover:shadow-sm transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2563EB]"
          >
            {t('nav.rules')}
          </a>
          <a
            href="#faq"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('faq');
            }}
            className="px-4 py-1 rounded-full hover:bg-white hover:text-[#2563EB] hover:shadow-sm transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2563EB]"
          >
            {t('nav.faq')}
          </a>
        </nav>
      ) : (
        <nav
          aria-label="Workflow steps"
          className="hidden xl:flex items-center gap-0.5 p-1 rounded-full bg-white border border-slate-200 shadow-[0_6px_20px_-12px_rgba(15,23,42,0.3)] text-[14px] xl:text-[15px] font-medium shrink-0"
        >
          {stepGroups.map((group, index) => {
            const first = WORKSPACE_STEPS.find((s) => s.id === group.steps[0])!;
            const disabled = !hasPlan && !first.alwaysEnabled;
            const active = group.steps.includes(activeStep);
            const activeIndex = stepGroups.findIndex((g) => g.steps.includes(activeStep));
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
          {showPermits && (
            <>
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
            </>
          )}
        </nav>
      )}

      {/* Zone 3: Single Primary Action */}
      <div className={`flex items-center gap-3 shrink-0 ${isLanding ? '' : 'max-sm:w-full max-sm:justify-between'}`}>
        {!isLanding && <LanguageSwitch />}
        {!isLanding && audience && onSetAudience && (
          <div role="group" aria-label={t('audience.switch')} className="inline-flex p-1 rounded-lg bg-slate-100 text-sm shrink-0">
            {(['officer', 'architect'] as const).map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={audience === a}
                onClick={() => onSetAudience(a)}
                className={`px-3 py-1.5 rounded-md whitespace-nowrap cursor-pointer font-semibold transition-colors ${
                  audience === a ? 'bg-white text-[#2563EB] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t(a === 'architect' ? 'audience.architect' : 'audience.officer')}
              </button>
            ))}
          </div>
        )}
        {onOpenAccount && (
          <button
            type="button"
            onClick={onOpenAccount}
            className="px-3 py-2 text-sm font-semibold text-[#12111A] border border-slate-300 hover:bg-slate-100 rounded-lg whitespace-nowrap shrink-0 cursor-pointer max-w-[10rem] truncate"
          >
            {accountLabel}
          </button>
        )}
        {primaryActionLabel && (
        <button
          type="button"
          onClick={onPrimaryAction}
          className={`${isLanding ? "" : "hidden sm:inline-flex "}px-5 py-2 text-sm font-semibold text-white bg-[#12111A] hover:bg-[#2563EB] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]`}
        >
          {primaryActionLabel}
        </button>
        )}
      </div>
    </header>
  );
}
