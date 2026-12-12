import type { ReactNode } from 'react';
import { ArrowRight, Building2, CalendarCheck, ListChecks, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useLang } from '../i18n';
import { SilentVideo } from './SilentVideo';

type Audience = 'architect' | 'officer';
interface Props {
  onChooseAudience: (a: Audience) => void;
}

const BLUE = '#2563EB';

function Cta({ onChooseAudience, dark = true }: Props & { dark?: boolean }) {
  const { t } = useLang();
  const primary = dark ? 'bg-white text-[#0A1324] hover:bg-blue-50' : 'bg-[#12111A] text-white hover:bg-[#2563EB]';
  const ghost = dark ? 'border border-white/30 text-white hover:bg-white/10' : 'border border-[#12111A]/25 text-[#12111A] hover:bg-white';
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={() => onChooseAudience('officer')} className={`inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm whitespace-nowrap font-semibold transition-colors cursor-pointer ${primary}`}>
        <ShieldAlert className="w-4 h-4" aria-hidden="true" /> {t('audience.officer.btn')} <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </button>
      <button type="button" onClick={() => onChooseAudience('architect')} className={`inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm whitespace-nowrap font-semibold transition-colors cursor-pointer ${ghost}`}>
        <Building2 className="w-4 h-4" aria-hidden="true" /> {t('audience.architect.btn')}
      </button>
    </div>
  );
}

/** A: centred headline, the film big and centred under it (the codecomply layout). */
export function HeroA({ onChooseAudience }: Props) {
  const { t } = useLang();
  return (
    <section className="relative overflow-hidden bg-[#0A1324] text-white pt-14 pb-20 px-4 sm:px-8">
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(900px 500px at 50% 0%, rgba(37,99,235,0.35), transparent 70%)' }} />
      <div className="relative max-w-[1180px] mx-auto text-center space-y-6">
        <h1 className="font-display text-[clamp(2.2rem,5.2vw,4.4rem)] font-bold tracking-[-0.035em] leading-[1.05]">
          {t('landing.hero.title1')} <span className="block text-[#60A5FA]">{t('landing.hero.title2')}</span>
        </h1>
        <p className="max-w-2xl mx-auto text-lg text-slate-300 leading-relaxed">{t('landing.hero.lead')}</p>
        <div className="flex justify-center"><Cta onChooseAudience={onChooseAudience} /></div>
        <div className="pt-6 max-w-[1080px] mx-auto rounded-3xl border border-white/15 bg-[#12111A] p-2 sm:p-3" style={{ boxShadow: `0 40px 140px -30px ${BLUE}99` }}>
          <SilentVideo label={t('landing.video.title')} className="w-full aspect-video rounded-2xl" />
        </div>
      </div>
    </section>
  );
}

/** B: the original dark CAD background; the whole film (uncropped) on the left, text and choices on the right. */
export function HeroB({ onChooseAudience, backdrop }: Props & { backdrop?: ReactNode }) {
  const { t } = useLang();
  return (
    <section className="relative overflow-hidden bg-[#0A1324] text-white pt-6 sm:pt-8 lg:pt-10 pb-24 sm:pb-28">
      {backdrop}
      <div className="relative z-10 max-w-[1480px] mx-auto px-4 sm:px-8 lg:px-8 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,716px)] gap-10 lg:gap-8 items-center">
        <div className="order-2 rounded-2xl overflow-hidden border border-white/15 bg-[#12111A] p-1.5 shadow-2xl shadow-black/50">
          <SilentVideo label={t('landing.video.title')} />
        </div>
        <div className="order-1 space-y-7 text-center lg:text-left">
          <h1 className="font-display text-[clamp(2.3rem,4.5vw,4rem)] font-bold tracking-[-0.03em] leading-[1.1] text-balance">
            {t('landing.hero.title1')} <span className="block mt-2 text-[#60A5FA]">{t('landing.hero.title2')}</span>
          </h1>
          <p className="text-base text-slate-200/85 leading-7">{t('landing.hero.lead')}</p>
          <div className="flex justify-center lg:justify-start pt-1"><Cta onChooseAudience={onChooseAudience} /></div>
        </div>
      </div>
    </section>
  );
}

/** C: light page, dark headline, the film in a browser frame with two proof cards floating on it. */
export function HeroC({ onChooseAudience }: Props) {
  const { t } = useLang();
  return (
    <section className="relative overflow-hidden bg-[#F1F4FB] text-[#12111A] py-14 px-4 sm:px-8">
      <div className="absolute inset-0 opacity-60 pointer-events-none" style={{ backgroundImage: 'linear-gradient(rgba(18,17,26,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(18,17,26,0.05) 1px, transparent 1px)', backgroundSize: '48px 48px', maskImage: 'radial-gradient(ellipse at 70% 40%, black, transparent 75%)' }} />
      <div className="relative max-w-[1380px] mx-auto grid lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.35fr)] gap-12 items-center">
        <div className="space-y-6">
          <span className="inline-flex rounded-full bg-[#2563EB]/10 text-[#2563EB] text-sm font-semibold px-3.5 py-1.5">{t('landing.hero.tag3')}</span>
          <h1 className="font-display text-[clamp(2.2rem,4vw,3.6rem)] font-bold tracking-[-0.035em] leading-[1.06]">
            {t('landing.hero.title1')} <span className="block text-[#2563EB]">{t('landing.hero.title2')}</span>
          </h1>
          <p className="text-lg text-[#12111A]/70 leading-relaxed">{t('landing.hero.lead')}</p>
          <Cta onChooseAudience={onChooseAudience} dark={false} />
        </div>
        <div className="relative">
          <div className="rounded-2xl overflow-hidden border border-[#12111A]/10 bg-white shadow-[0_40px_100px_-30px_rgba(18,17,26,0.45)]">
            <div className="h-9 bg-[#F1F3F8] flex items-center gap-2 px-4">
              {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => <span key={c} className="w-3 h-3 rounded-full" style={{ background: c }} />)}
            </div>
            <SilentVideo label={t('landing.video.title')} className="w-full aspect-video" />
          </div>
          <div className="hidden sm:block absolute -left-6 -bottom-6 rounded-2xl bg-white border border-[#12111A]/10 shadow-xl px-5 py-4">
            <div className="text-xs font-semibold text-[#12111A]/60">Time to get out in a fire</div>
            <div className="font-display text-2xl font-bold text-[#2563EB] tabular-nums">54.7 s → 36.7 s</div>
          </div>
          <div className="hidden sm:block absolute -right-4 -top-5 rounded-2xl bg-[#12111A] text-white shadow-xl px-5 py-4">
            <div className="text-xs font-semibold text-white/60">Checked against</div>
            <div className="font-display text-2xl font-bold tabular-nums">BNBC 2020</div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** D: short headline, the film as wide as the page allows, the choices floating on its lower edge. */
export function HeroD({ onChooseAudience }: Props) {
  const { t } = useLang();
  return (
    <section className="relative overflow-hidden bg-[#0A1324] text-white pt-10 pb-24 px-4 sm:px-8">
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(1000px 520px at 50% 55%, rgba(37,99,235,0.4), transparent 70%)' }} />
      <div className="relative max-w-[1320px] mx-auto text-center space-y-6">
        <h1 className="font-display text-[clamp(1.9rem,3.8vw,3.2rem)] font-bold tracking-[-0.035em] leading-[1.08]">
          {t('landing.hero.title1')} <span className="text-[#60A5FA]">{t('landing.hero.title2')}</span>
        </h1>
        <div className="relative">
          <div className="rounded-3xl border border-white/15 bg-[#12111A] p-2 sm:p-3 shadow-[0_50px_160px_-40px_rgba(37,99,235,0.9)]">
            <SilentVideo label={t('landing.video.title')} className="w-full aspect-video rounded-2xl" />
          </div>
          <div className="absolute left-1/2 -translate-x-1/2 -bottom-8 rounded-full bg-[#12111A]/95 border border-white/20 backdrop-blur px-3 py-3 shadow-2xl">
            <Cta onChooseAudience={onChooseAudience} />
          </div>
        </div>
      </div>
    </section>
  );
}

/** Three proof cards shown right under the first section. */
export function Highlights({ rules }: { rules: number }) {
  return (
    <section className="relative z-10 bg-transparent px-4 sm:px-8 -mt-[65px] sm:-mt-[81px]">
      <div className="max-w-[1180px] mx-auto grid md:grid-cols-3 gap-4 sm:gap-5">
        <article className="rounded-3xl bg-[#12111A] text-white p-6 sm:p-7 flex flex-col">
          <span className="w-11 h-11 rounded-2xl bg-[#2563EB] flex items-center justify-center"><ListChecks className="w-5 h-5" aria-hidden="true" /></span>
          <div className="mt-5 flex items-baseline gap-2">
            <span className="font-display text-6xl font-bold tabular-nums leading-none">{rules}</span>
            <span className="text-lg font-semibold text-[#93C5FD]">rules</span>
          </div>
          <p className="mt-2 font-semibold">checked on every plan, with BNBC 2020 clauses</p>
        </article>
        <article className="rounded-3xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white p-6 sm:p-7 flex flex-col">
          <span className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center"><CalendarCheck className="w-5 h-5" aria-hidden="true" /></span>
          <h3 className="mt-5 font-display text-4xl sm:text-[2.6rem] font-bold tracking-[-0.03em] leading-[1.05]">Permits in days, <span className="text-[#BFDBFE]">not months</span></h3>
          <p className="mt-3 text-blue-100 leading-relaxed">Every problem comes with its rule, so a plan needs fewer correction rounds.</p>
        </article>
        <article className="rounded-3xl bg-[#F1F4FB] border border-[#12111A]/10 text-[#12111A] p-6 sm:p-7 flex flex-col">
          <span className="w-11 h-11 rounded-2xl bg-[#12111A] text-white flex items-center justify-center"><ShieldCheck className="w-5 h-5" aria-hidden="true" /></span>
          <h3 className="mt-5 font-display text-4xl sm:text-[2.6rem] font-bold tracking-[-0.03em] leading-[1.05]">Safer <span className="text-[#2563EB]">buildings</span></h3>
          <p className="mt-3 text-[#12111A]/70 leading-relaxed">Exits, stairs and doors are checked before anyone builds.</p>
        </article>
      </div>
    </section>
  );
}
