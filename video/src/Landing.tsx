import React from 'react';
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Backdrop, Chip, SceneFrame, Shot, Tag, Words, useIn } from './parts';
import { BANGLA, C, DISPLAY, EASE } from './theme';

const INTRO = 150;
const FEATURE = 140;
const OUTRO = 100;
const N_FEATURES = 7;
export const TOTAL = INTRO + FEATURE * N_FEATURES + OUTRO;

type Feature = { n: string; tag: string; title: string; what: string; forWho: string[]; chips?: string[]; shot: string; accent?: string[] };

/** Each scene says what the feature is, what it does and who it is for. The screenshot stays still. */
const FEATURES: Feature[] = [
  { n: '1', tag: 'UPLOAD', title: 'Upload any plan', what: 'Open an AutoCAD file, a picture or a PDF. Pick the division and its approving office.', forWho: ['Officers', 'Architects'], chips: ['.dxf', 'picture', 'PDF'], shot: 'upload', accent: ['Upload'] },
  { n: '2', tag: 'REVIEW', title: 'Check what was read', what: 'Rooms, doors and exits are shown back to you with a drawing completeness check, so you confirm the plan was read right.', forWho: ['Officers', 'Architects'], chips: ['rooms', 'doors', 'exits'], shot: 'review', accent: ['read'] },
  { n: '3', tag: 'FIND MISTAKES', title: 'Every problem, with its rule', what: 'Each finding shows the measured number, the limit and the BNBC 2020 clause behind it.', forWho: ['Officers'], chips: ['Checked against the law'], shot: 'verdict-findings', accent: ['rule'] },
  { n: '4', tag: 'RULE HELP', title: 'Ask our AI assistant', what: 'Chat with our AI assistant about any rule. It answers from the code notes and your plan’s own numbers.', forWho: ['Officers', 'Architects'], shot: 'help', accent: ['AI'] },
  { n: '5', tag: 'AUTO-FIX', title: 'Fixes, re-checked by code', what: 'Each fix is applied to a copy and measured again. Your file is never edited.', forWho: ['Architects'], chips: ['9 must fix → 0', '54.7 s → 36.7 s'], shot: 'fixes', accent: ['code'] },
  { n: '6', tag: '3D VIEW', title: 'See the fix in 3D', what: 'Your building before and after, with every changed door and wall marked.', forWho: ['Architects', 'Clients'], shot: 'fixes-3d', accent: ['3D'] },
  { n: '7', tag: 'EXPORT', title: 'Send it in one click', what: 'Report PDF, marked-up drawing, objection sheet, or a link your client opens in the browser.', forWho: ['Officers', 'Architects'], chips: ['PDF', 'Marked-up plan', 'Client link'], shot: 'export', accent: ['click'] },
];

const Caption: React.FC<{ f: Feature }> = ({ f }) => {
  const s = useIn(22);
  const w = useIn(34);
  return (
    <div style={{ position: 'absolute', left: 90, top: 230, width: 600, display: 'flex', flexDirection: 'column', gap: 28 }}>
      <Tag n={f.n} label={f.tag} />
      <Words text={f.title} start={6} size={58} accent={f.accent} />
      <p style={{ margin: 0, fontFamily: DISPLAY, fontWeight: 500, fontSize: 30, lineHeight: 1.4, color: C.dim, opacity: s, transform: `translateY(${(1 - s) * 24}px)` }}>{f.what}</p>
      {f.chips && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          {f.chips.map((c, i) => (
            <Chip key={c} text={c} delay={40 + i * 4} tone={c.startsWith('Checked') ? 'green' : 'blue'} />
          ))}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, opacity: w, transform: `translateY(${(1 - w) * 20}px)`, fontFamily: DISPLAY }}>
        <span style={{ color: C.dim, fontWeight: 700, fontSize: 24, letterSpacing: 1 }}>FOR</span>
        {f.forWho.map((x) => (
          <span key={x} style={{ padding: '8px 20px', borderRadius: 999, background: C.white, color: C.ink, fontWeight: 800, fontSize: 24 }}>
            {x}
          </span>
        ))}
      </div>
    </div>
  );
};

const FeatureScene: React.FC<{ f: Feature }> = ({ f }) => (
  <SceneFrame dur={FEATURE}>
    <Backdrop />
    <Caption f={f} />
    <Shot shot={f.shot} />
  </SceneFrame>
);

/** The real DrawFix mark, drawn on stroke by stroke: walls, divider, scan sweep, route, green exit. */
const LogoMark: React.FC<{ size: number; delay: number }> = ({ size, delay }) => {
  const f = useCurrentFrame() - delay;
  const draw = (from: number, len: number, dur = 22) => {
    const k = interpolate(f, [from, from + dur], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.out });
    return { strokeDasharray: len, strokeDashoffset: len * (1 - k) };
  };
  const frame = interpolate(f, [0, 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE.out });
  // Scan bar sweeps down the plan, repeating.
  const cyc = (((f - 40) % 70) + 70) % 70;
  const scanY = interpolate(cyc, [0, 35, 70], [10.5, 29.5, 10.5], { easing: EASE.inOut });
  const scanOn = f > 40 ? 0.7 : 0;
  const pop = spring({ frame: f - 52, fps: 30, config: { damping: 8, stiffness: 160, mass: 0.6 } });
  const pulse = 1 + 0.12 * Math.sin(Math.max(0, f - 70) / 8);
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" style={{ overflow: 'visible' }}>
      <rect x="1.25" y="1.25" width="37.5" height="37.5" rx="9.5" fill="#F4F7FC" fillOpacity={frame} stroke="#12111A" strokeOpacity={0.16 * frame} strokeWidth="1.4" />
      <line x1="20" y1="5" x2="20" y2="35" stroke="#2563EB" strokeOpacity={0.08 * frame} strokeWidth="1" />
      <line x1="5" y1="20" x2="35" y2="20" stroke="#2563EB" strokeOpacity={0.08 * frame} strokeWidth="1" />
      <path d="M8 10H28V19M8 10V30H28" stroke="#12111A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" style={draw(8, 70, 26)} />
      <path d="M17.5 10V20.5" stroke="#12111A" strokeOpacity="0.65" strokeWidth="2.1" strokeLinecap="round" style={draw(24, 11, 14)} />
      <path d="M28 20.5C24.5 20.5 22 23 22 26.5" stroke="#2563EB" strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="2.2 2.2" strokeLinecap="round" opacity={interpolate(f, [30, 40], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })} />
      <line x1="7" y1={scanY} x2="29" y2={scanY} stroke="#2563EB" strokeOpacity={scanOn} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M12.5 15V26.5H32.5" stroke="#2563EB" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" style={draw(34, 32, 24)} />
      <circle cx="32.5" cy="26.5" r={3.2 * Math.min(pop, 1.25) * pulse} fill="#10B981" />
    </svg>
  );
};

/** Logo mark with its wordmark: springs in, draws itself, then the scan keeps running. */
const AnimatedLogo: React.FC<{ size: number; delay?: number }> = ({ size, delay = 0 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: f - delay, fps, config: { damping: 11, stiffness: 120, mass: 0.8 } });
  const word = useIn(delay + 50);
  const glow = 0.5 + 0.5 * Math.sin((f - delay) / 14);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.28, fontFamily: DISPLAY }}>
      <div style={{ position: 'relative', width: size, height: size }}>
        <div style={{ position: 'absolute', inset: -size * 0.25, borderRadius: size, background: 'radial-gradient(circle, rgba(37,99,235,0.7), transparent 65%)', opacity: p * (0.55 + glow * 0.35), transform: `scale(${0.9 + glow * 0.12})` }} />
        <div style={{ position: 'relative', transform: `scale(${0.6 + 0.4 * p})`, opacity: Math.min(1, p * 1.6) }}>
          <LogoMark size={size} delay={delay} />
        </div>
      </div>
      <span style={{ color: C.white, fontWeight: 800, fontSize: size * 0.7, letterSpacing: -size * 0.03, opacity: word, transform: `translateX(${(1 - word) * -40}px)`, filter: `blur(${(1 - word) * 8}px)` }}>DrawFix AI</span>
    </div>
  );
};

/** English / Bangla language chips, shown on the first screen. */
const Languages: React.FC<{ delay: number }> = ({ delay }) => {
  const p = useIn(delay);
  const chip: React.CSSProperties = { padding: '10px 30px', borderRadius: 999, fontWeight: 700, fontSize: 30 };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, opacity: p, transform: `translateY(${(1 - p) * 20}px)` }}>
      <span style={{ ...chip, background: C.white, color: C.ink, fontFamily: DISPLAY }}>English</span>
      <span style={{ ...chip, background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.3)', color: C.white, fontFamily: BANGLA }}>বাংলা</span>
    </div>
  );
};

const RolePoint: React.FC<{ text: string; delay: number }> = ({ text, delay }) => {
  const q = useIn(delay);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, color: C.dim, fontWeight: 600, fontSize: 28, opacity: q, transform: `translateX(${(1 - q) * 24}px)` }}>
      <span style={{ width: 12, height: 12, borderRadius: 6, background: C.sky }} />
      {text}
    </div>
  );
};

const RoleCard: React.FC<{ title: string; line: string; points: string[]; delay: number; icon: 'shield' | 'building' }> = ({ title, line, points, delay, icon }) => {
  const p = useIn(delay);
  return (
    <div style={{ width: 640, padding: '40px 44px', borderRadius: 34, background: 'linear-gradient(160deg, rgba(255,255,255,0.14), rgba(255,255,255,0.05))', border: '1px solid rgba(255,255,255,0.22)', boxShadow: '0 40px 90px -30px rgba(0,0,0,0.7)', opacity: p, transform: `translateY(${(1 - p) * 70}px) scale(${0.94 + 0.06 * p})`, fontFamily: DISPLAY }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
        <span style={{ width: 78, height: 78, borderRadius: 24, background: C.blue, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {icon === 'shield' ? (
              <>
                <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" />
                <path d="M9 12l2 2 4-4" />
              </>
            ) : (
              <>
                <rect x="4" y="3" width="16" height="18" rx="1" />
                <path d="M9 21v-4h6v4M8 7h2M14 7h2M8 11h2M14 11h2" />
              </>
            )}
          </svg>
        </span>
        <div>
          <div style={{ color: C.white, fontWeight: 800, fontSize: 46, letterSpacing: -1 }}>{title}</div>
          <div style={{ color: C.sky, fontWeight: 700, fontSize: 26 }}>{line}</div>
        </div>
      </div>
      <div style={{ marginTop: 26, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {points.map((x, i) => (
          <RolePoint key={x} text={x} delay={delay + 18 + i * 6} />
        ))}
      </div>
    </div>
  );
};

const Intro: React.FC = () => (
  <SceneFrame dur={INTRO}>
    <Backdrop />
    <div style={{ position: 'absolute', left: 0, right: 0, top: 130, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 36 }}>
      <AnimatedLogo size={150} />
      <Languages delay={78} />
    </div>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 520, display: 'flex', justifyContent: 'center', gap: 44 }}>
      <RoleCard icon="shield" title="Plan reviewer" line="Decide faster" points={['See every problem with its rule', 'Findings sheet in one click']} delay={60} />
      <RoleCard icon="building" title="Architect" line="Fix before you file" points={['Auto-fix and re-check', 'See the fix in 3D']} delay={74} />
    </div>
  </SceneFrame>
);

const Outro: React.FC = () => (
  <AbsoluteFill>
    <Backdrop />
    <div style={{ position: 'absolute', left: 0, right: 0, top: 250, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 70 }}>
      <AnimatedLogo size={190} delay={6} />
      <Words text="Get permits sooner." start={36} size={84} align="center" />
    </div>
  </AbsoluteFill>
);

export const Landing: React.FC = () => {
  let t = 0;
  const seq = (dur: number, node: React.ReactNode) => {
    const el = (
      <Sequence key={t} from={t} durationInFrames={dur}>
        {node}
      </Sequence>
    );
    t += dur;
    return el;
  };
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      {seq(INTRO, <Intro />)}
      {FEATURES.map((f) => seq(FEATURE, <FeatureScene f={f} />))}
      {seq(OUTRO, <Outro />)}
    </AbsoluteFill>
  );
};
