/**
 * The notes the server searches: the hand-written ones, plus any imported by
 * `npm run ingest` (corpus/imported.json).
 */
import { readFileSync } from 'node:fs';
import { REGULATORY_CORPUS, type RegulatoryClauseChunk } from '../engine/bnbcCorpus.ts';

export type SearchChunk = Omit<RegulatoryClauseChunk, 'docId'> & {
  docId: RegulatoryClauseChunk['docId'] | 'IMPORTED';
  /** Where the chunk sits in its document. Searched and embedded with the text. */
  context?: string;
};

export function loadCorpus(file: string): SearchChunk[] {
  let imported: SearchChunk[] = [];
  try {
    imported = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') console.warn(`Ignoring unreadable ${file}:`, err);
  }
  return [...REGULATORY_CORPUS, ...imported];
}

export const embeddingText = (c: SearchChunk): string =>
  `${c.context ? `${c.context}\n` : ''}${c.docId} ${c.clause} ${c.title}: ${c.text}`;
