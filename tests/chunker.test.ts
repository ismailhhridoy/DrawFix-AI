import { describe, expect, it } from 'vitest';
import { chunkClauses } from '../src/rag/chunker';

describe('clause chunker', () => {
  it('keeps the sentence that starts on the numbered line', () => {
    const [c] = chunkClauses('3.9.3 The width of a door shall not be less than 1 m and the height shall be not less\nthan 2 m.');
    expect(c.clause).toBe('3.9.3');
    expect(c.text).toContain('width of a door shall not be less than 1 m');
    expect(c.text).toContain('than 2 m.');
  });

  it('merges short sibling clauses without losing either', () => {
    const chunks = chunkClauses('3.4.1 All exits shall be accessible.\n3.4.2 Exit shall not open into another room.');
    expect(chunks).toHaveLength(1);
    expect(chunks[0].text).toContain('accessible');
    expect(chunks[0].text).toContain('another room');
  });
});
