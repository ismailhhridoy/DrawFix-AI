import { Easing } from 'remotion';
import { loadFont } from '@remotion/google-fonts/PlusJakartaSans';

import { loadFont as loadBn } from '@remotion/google-fonts/NotoSansBengali';
export const { fontFamily: BANGLA } = loadBn('normal', { weights: ['700'], subsets: ['bengali'] });
export const { fontFamily: DISPLAY } = loadFont('normal', { weights: ['500', '700', '800'], subsets: ['latin'] });

/** DrawFix brand: near-black navy, signal blue, soft sky for emphasis. */
export const C = {
  ink: '#12111A',
  ink2: '#1B1D2E',
  blue: '#2563EB',
  sky: '#60A5FA',
  white: '#FFFFFF',
  mist: '#E8ECF4',
  dim: 'rgba(255,255,255,0.72)',
  green: '#10B981',
  red: '#EF4444',
};

export const EASE = {
  out: Easing.bezier(0.16, 1, 0.3, 1),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  exit: Easing.bezier(0.55, 0, 1, 0.45),
};

export const SPRING = {
  soft: { damping: 20, stiffness: 120, mass: 0.9 },
  snappy: { damping: 16, stiffness: 190, mass: 0.7 },
};
