import { describe, expect, it } from 'vitest';
import { callWithFallback, readGeminiKeys } from '../src/ai/keyPool';

const quota = Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 });
const busy = Object.assign(new Error('This model is currently experiencing high demand'), { status: 503 });
const noWait = async () => {};

describe('Gemini key fallback', () => {
  it('reads both variables, without blanks, duplicates or the placeholder', () => {
    expect(readGeminiKeys({ GEMINI_API_KEY: 'a', GEMINI_API_KEYS: 'b, a ,,c' })).toEqual(['a', 'b', 'c']);
    expect(readGeminiKeys({ GEMINI_API_KEY: 'MY_GEMINI_API_KEY' })).toEqual([]);
  });

  it('accepts several quoted keys pasted into the single-key variable', () => {
    expect(readGeminiKeys({ GEMINI_API_KEY: '"a, b,\n\'c\'"' })).toEqual(['a', 'b', 'c']);
  });

  it('moves to the next key when one is out of quota, and stays on it', async () => {
    const rotation = { index: 0 };
    const result = await callWithFallback(['a', 'b'], rotation, async (k) => {
      if (k === 'a') throw quota;
      return k;
    }, [], noWait);
    expect(result).toBe('b');
    expect(rotation.index).toBe(1);
  });

  it('retries when Google is busy', async () => {
    let calls = 0;
    const result = await callWithFallback(['a'], { index: 0 }, async () => {
      if (++calls < 3) throw busy;
      return 'ok';
    }, [1, 1], noWait);
    expect(result).toBe('ok');
    expect(calls).toBe(3);
  });

  it('gives up on other errors without retrying', async () => {
    let calls = 0;
    await expect(callWithFallback(['a', 'b'], { index: 0 }, async () => {
      calls++;
      throw new Error('bad request');
    }, [1], noWait)).rejects.toThrow('bad request');
    expect(calls).toBe(1);
  });
});
