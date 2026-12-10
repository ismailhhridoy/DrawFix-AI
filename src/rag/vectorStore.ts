/** Embeddings saved to disk, so a restart does not pay to embed the same text again. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { hashKey } from './cache.ts';

export class VectorStore {
  private vectors: Record<string, number[]> = {};
  private dirty = false;

  constructor(private file: string) {
    try {
      this.vectors = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      /* first run, or unreadable file: start empty */
    }
  }

  /** The key covers model and text, so editing a note or changing model re-embeds it. */
  get(model: string, text: string): number[] | undefined {
    return this.vectors[hashKey(model, text)];
  }

  set(model: string, text: string, vector: number[]): void {
    this.vectors[hashKey(model, text)] = vector;
    this.dirty = true;
  }

  save(): void {
    if (!this.dirty) return;
    try {
      mkdirSync(path.dirname(this.file), { recursive: true });
      writeFileSync(`${this.file}.tmp`, JSON.stringify(this.vectors));
      renameSync(`${this.file}.tmp`, this.file);
      this.dirty = false;
    } catch (err) {
      console.warn('Could not save embeddings to disk:', err);
    }
  }
}
