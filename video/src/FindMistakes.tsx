import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { EASE } from './theme';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const PER = 105; // frames on each finding
const N = 3;
export const FM_TOTAL = PER * N;
export const FM_W = 1330;
export const FM_H = 828;

/** Just the drawing: the plan with the marker moving from one finding to the next. Frames are real screenshots of the app. */
export const FindMistakes: React.FC = () => {
  const f = useCurrentFrame();
  const idx = Math.min(N - 1, Math.floor(f / PER));
  const local = f - idx * PER;
  return (
    <AbsoluteFill style={{ background: '#fff' }}>
      {[0, 1, 2].map((i) => {
        const cur = i === idx ? (idx === 0 ? 1 : interpolate(local, [0, 12], [0, 1], { ...clamp, easing: EASE.out })) : 0;
        const out = i === idx - 1 ? 1 : 0;
        const z = interpolate(local, [0, PER], [1, 1.04], { ...clamp, easing: EASE.inOut });
        return (
          <Img
            key={i}
            src={staticFile(`shots/fm-${i + 1}.png`)}
            style={{ position: 'absolute', inset: 0, width: FM_W, height: FM_H, opacity: Math.max(cur, out), transform: `scale(${i === idx ? z : 1.04})`, transformOrigin: '70% 45%' }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
