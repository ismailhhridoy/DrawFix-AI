/**
 * Fallback for Gemini calls.
 * - A key that is out of quota or rejected: use the next key.
 * - Google busy (503 and similar): wait a moment and try again.
 */

/**
 * Reads GEMINI_API_KEY and GEMINI_API_KEYS. Either may hold several keys separated by commas,
 * spaces or new lines; quotes pasted around them are removed.
 */
export function readGeminiKeys(env: Record<string, string | undefined>): string[] {
  const all = `${env.GEMINI_API_KEY ?? ''},${env.GEMINI_API_KEYS ?? ''}`
    .split(/[,\s]+/)
    .map((k) => k.replace(/^["']+|["']+$/g, ''))
    .filter((k) => k && k !== 'MY_GEMINI_API_KEY');
  return [...new Set(all)];
}

const text = (err: unknown) => (err instanceof Error ? err.message : String(err));
const status = (err: unknown) => (err as { status?: unknown } | null)?.status;

/** The problem is this key: another key may work. */
export function isKeyError(err: unknown): boolean {
  return (
    [401, 403, 429].includes(status(err) as number) ||
    /RESOURCE_EXHAUSTED|API_KEY_INVALID|API key not valid|PERMISSION_DENIED|"code":\s*(401|403|429)/.test(text(err))
  );
}

/** The problem is on Google's side and usually passes. */
export function isBusyError(err: unknown): boolean {
  return (
    [500, 502, 503, 504].includes(status(err) as number) ||
    /UNAVAILABLE|high demand|overloaded|"code":\s*(500|502|503|504)/.test(text(err))
  );
}

export interface Rotation {
  /** Index of the key that worked last. */
  index: number;
}

export async function callWithFallback<C, T>(
  clients: C[],
  rotation: Rotation,
  call: (client: C) => Promise<T>,
  delaysMs: number[] = [1000, 3000],
  sleep: (ms: number) => Promise<unknown> = (ms) => new Promise((r) => setTimeout(r, ms))
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    let lastErr: unknown = new Error('No Gemini key configured');
    for (let k = 0; k < clients.length; k++) {
      const i = (rotation.index + k) % clients.length;
      try {
        const result = await call(clients[i]);
        rotation.index = i;
        return result;
      } catch (err) {
        lastErr = err;
        if (!isKeyError(err)) break;
      }
    }
    if (!isBusyError(lastErr) || attempt >= delaysMs.length) throw lastErr;
    await sleep(delaysMs[attempt]);
  }
}
