import React from 'react';
import { Composition } from 'remotion';
import { Landing, TOTAL } from './Landing';
import { FindMistakes, FM_H, FM_TOTAL, FM_W } from './FindMistakes';

export const Root: React.FC = () => (
  <>
    <Composition id="Landing" component={Landing} durationInFrames={TOTAL} fps={30} width={1920} height={1080} />
    <Composition id="FindMistakes" component={FindMistakes} durationInFrames={FM_TOTAL} fps={30} width={FM_W} height={FM_H} />
  </>
);
