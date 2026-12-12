import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, DISPLAY, EASE, SPRING } from './theme';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Layer 1 to 5 of every scene: drifting colour mesh, blueprint grid, grade, grain, vignette. */
export const Backdrop: React.FC<{ light?: boolean }> = ({ light }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const a = 50 + Math.sin(t * 0.5) * 12;
  const b = 50 + Math.cos(t * 0.4) * 14;
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(900px 700px at ${a}% ${30 + Math.sin(t * 0.3) * 10}%, rgba(37,99,235,0.42), transparent 70%),
            radial-gradient(800px 600px at ${100 - b}% ${85 - Math.cos(t * 0.35) * 8}%, rgba(96,165,250,0.18), transparent 70%)`,
        }}
      />
      <AbsoluteFill
        style={{
          opacity: 0.16,
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.35) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          backgroundPosition: `${-(t * 6) % 64}px ${-(t * 3) % 64}px`,
          maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 78%)',
        }}
      />
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(18,17,26,0) 55%, rgba(18,17,26,0.55))' }} />
      <AbsoluteFill style={{ opacity: 0.07, mixBlendMode: 'overlay' }}>
        <svg width="100%" height="100%">
          <filter id="n">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={Math.floor(f / 2)} />
          </filter>
          <rect width="100%" height="100%" filter="url(#n)" />
        </svg>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55))' }} />
    </AbsoluteFill>
  );
};

/** Springs in with opacity, rise and scale together, delayed by `delay` frames. */
export const useIn = (delay = 0, cfg = SPRING.soft) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - delay, fps, config: cfg });
};

export const Words: React.FC<{ text: string; start?: number; size: number; color?: string; accent?: string[]; weight?: number; align?: 'left' | 'center' }> = ({
  text,
  start = 0,
  size,
  color = C.white,
  accent = [],
  weight = 800,
  align = 'left',
}) => {
  const words = text.split(' ');
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: size * 0.26, rowGap: size * 0.08, justifyContent: align === 'center' ? 'center' : 'flex-start', fontFamily: DISPLAY, fontWeight: weight, fontSize: size, lineHeight: 1.06, letterSpacing: -size * 0.03 }}>
      {words.map((w, i) => {
        const p = useIn(start + i * 4);
        const hit = accent.includes(w.replace(/[.,]/g, ''));
        return (
          <span key={i} style={{ display: 'inline-block', color: hit ? C.sky : color, opacity: p, transform: `translateY(${(1 - p) * 46}px) scale(${0.94 + 0.06 * p})`, filter: `blur(${(1 - p) * 6}px)` }}>
            {w}
          </span>
        );
      })}
    </div>
  );
};

export const Tag: React.FC<{ n: string; label: string; delay?: number }> = ({ n, label, delay = 0 }) => {
  const p = useIn(delay);
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 14, opacity: p, transform: `translateY(${(1 - p) * 24}px)`, fontFamily: DISPLAY }}>
      <span style={{ width: 44, height: 44, borderRadius: 22, background: C.blue, color: C.white, fontWeight: 800, fontSize: 22, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{n}</span>
      <span style={{ color: C.sky, fontWeight: 700, fontSize: 26, letterSpacing: 0.5 }}>{label}</span>
    </div>
  );
};

export const Chip: React.FC<{ text: string; delay: number; tone?: 'green' | 'blue' }> = ({ text, delay, tone = 'blue' }) => {
  const p = useIn(delay, SPRING.snappy);
  const bg = tone === 'green' ? 'rgba(16,185,129,0.18)' : 'rgba(96,165,250,0.18)';
  const fg = tone === 'green' ? '#6EE7B7' : C.sky;
  return (
    <span style={{ display: 'inline-block', padding: '10px 20px', borderRadius: 999, background: bg, border: `1px solid ${fg}55`, color: fg, fontFamily: DISPLAY, fontWeight: 700, fontSize: 24, opacity: p, transform: `translateY(${(1 - p) * 20}px) scale(${0.9 + 0.1 * p})` }}>
      {text}
    </span>
  );
};

/** A product screenshot in a window frame; slow push-in toward a focus point (0..1). */
export const ShotWindow: React.FC<{ shot: string; focus: [number, number]; zoom: [number, number]; width?: number; delay?: number; dur: number }> = ({
  shot,
  focus,
  zoom,
  width = 1100,
  delay = 4,
  dur,
}) => {
  const f = useCurrentFrame();
  const p = useIn(delay);
  const z = interpolate(f, [0, dur], zoom, { ...clamp, easing: EASE.inOut });
  const height = Math.round((width * 9) / 16);
  const float = Math.sin(f / 34) * 5;
  return (
    <div
      style={{
        position: 'absolute',
        right: 70,
        top: 190 + (1 - p) * 70 + float,
        width,
        height: height + 44,
        opacity: p,
        transform: `scale(${0.95 + 0.05 * p})`,
        borderRadius: 22,
        overflow: 'hidden',
        background: '#fff',
        boxShadow: '0 50px 120px -30px rgba(0,0,0,0.75), 0 0 0 1px rgba(255,255,255,0.12)',
      }}
    >
      <div style={{ height: 44, background: '#F1F3F8', display: 'flex', alignItems: 'center', gap: 9, padding: '0 18px' }}>
        {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => (
          <span key={c} style={{ width: 13, height: 13, borderRadius: 7, background: c }} />
        ))}
        <span style={{ marginLeft: 18, fontFamily: DISPLAY, fontSize: 15, color: '#5B6275', fontWeight: 500 }}>drawfix-ai.onrender.com</span>
      </div>
      <div style={{ width, height, overflow: 'hidden', position: 'relative' }}>
        <Img src={staticFile(`shots/${shot}.png`)} style={{ width, height, transformOrigin: `${focus[0] * 100}% ${focus[1] * 100}%`, transform: `scale(${z})` }} />
      </div>
    </div>
  );
};

/** Wraps a scene: fades and lifts out over the last 10 frames (faster than the entrance). */
export const SceneFrame: React.FC<{ dur: number; children: React.ReactNode }> = ({ dur, children }) => {
  const f = useCurrentFrame();
  const out = interpolate(f, [dur - 10, dur], [0, 1], { ...clamp, easing: EASE.exit });
  return (
    <AbsoluteFill style={{ opacity: 1 - out, transform: `translateY(${-out * 28}px) scale(${1 + out * 0.012})` }}>{children}</AbsoluteFill>
  );
};

export const Counter: React.FC<{ from: number; to: number; start: number; dur?: number; digits?: number; suffix?: string; size: number; color?: string; strike?: boolean }> = ({
  from,
  to,
  start,
  dur = 36,
  digits = 1,
  suffix = '',
  size,
  color = C.white,
  strike,
}) => {
  const f = useCurrentFrame();
  const v = interpolate(f, [start, start + dur], [from, to], { ...clamp, easing: EASE.out });
  return (
    <span style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: size, color, letterSpacing: -size * 0.03, textDecoration: strike ? 'line-through' : 'none', fontVariantNumeric: 'tabular-nums' }}>
      {v.toFixed(digits)}
      {suffix}
    </span>
  );
};

/** A product screenshot, shown whole and still: no window bar, no zoom. It only slides in. */
export const Shot: React.FC<{ shot: string; width?: number; delay?: number }> = ({ shot, width = 1130, delay = 4 }) => {
  const p = useIn(delay);
  const height = Math.round((width * 9) / 16);
  return (
    <div
      style={{
        position: 'absolute',
        right: 60,
        top: (1080 - height) / 2 + (1 - p) * 50,
        width,
        height,
        opacity: p,
        borderRadius: 22,
        overflow: 'hidden',
        background: '#fff',
        boxShadow: '0 50px 120px -30px rgba(0,0,0,0.75), 0 0 0 1px rgba(255,255,255,0.12)',
      }}
    >
      <Img src={staticFile(`shots/${shot}.png`)} style={{ width, height }} />
    </div>
  );
};
