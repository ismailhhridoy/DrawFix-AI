import { describe, expect, it } from 'vitest';
import { cleanReview } from '../src/engine/aiReview';

describe('AI review answer', () => {
  it('drops findings that do not exist or repeat, and unknown verdicts become unsure', () => {
    const review = cleanReview(
      { findings: [{ n: 2, verdict: 'maybe' }, { n: 1, verdict: 'doubtful' }, { n: 1, verdict: 'real' }, { n: 9, verdict: 'real' }] },
      2
    );
    expect(review.findings.map((f) => [f.n, f.verdict])).toEqual([[1, 'doubtful'], [2, 'unsure']]);
  });

  it('survives an empty or broken answer', () => {
    expect(cleanReview(null, 3)).toEqual({ summaryEn: '', summaryBn: '', findings: [], observations: [] });
  });
});
