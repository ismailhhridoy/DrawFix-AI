/**
 * Variable-size, clause-aware chunking for building-code text.
 *
 * One chunk per numbered clause. A long clause is split at sub-clause or paragraph
 * boundaries, a very short one is merged into the next clause of the same section,
 * and a table is never split. Sizes are in characters.
 */
export interface TextChunk {
  /** First clause number in the chunk, e.g. "1.13.8.2". */
  clause: string;
  title: string;
  /** Titles of the parent clauses, outermost first. */
  path: string[];
  text: string;
}

export interface ChunkOptions {
  maxChars?: number;
  minChars?: number;
}

// "1.13.8.2 Cabins" at the start of a line. A title starts with a capital letter,
// so a wrapped line such as "2.15 m which may be reduced" is not read as a heading.
const HEADING = /^[ \t]*(\d+(?:\.\d+)+)\.?[ \t]+(\p{Lu}[^\n]*)$/u;
const TABLE_START = /^[ \t]*Table[ \t]+\d+(?:\.\d+)+/i;

interface Section {
  clause: string;
  title: string;
  path: string[];
  body: string;
}

function parseSections(source: string): Section[] {
  const sections: Section[] = [];
  const titles = new Map<string, string>();
  let current: Section | null = null;

  for (const line of source.replace(/\r/g, '').split('\n')) {
    const m = line.match(HEADING);
    if (m) {
      const clause = m[1];
      const title = m[2].trim();
      titles.set(clause, title);
      const parts = clause.split('.');
      const path: string[] = [];
      for (let i = 2; i < parts.length; i++) {
        const parent = titles.get(parts.slice(0, i).join('.'));
        if (parent) path.push(parent);
      }
      // The clause sentence often starts on the numbered line, so keep the line in the text.
      current = { clause, title, path, body: `${line.trim()}\n` };
      sections.push(current);
    } else if (current) {
      current.body += `${line}\n`;
    }
  }
  return sections.map((s) => ({ ...s, body: s.body.trim() }));
}

/** Paragraphs, with each table (header to next blank line) kept as one block. */
function blocks(body: string): string[] {
  const out: string[] = [];
  let buf: string[] = [];
  let inTable = false;
  const flush = () => {
    const t = buf.join('\n').trim();
    if (t) out.push(t);
    buf = [];
    inTable = false;
  };
  for (const line of body.split('\n')) {
    if (TABLE_START.test(line)) {
      flush();
      inTable = true;
      buf.push(line);
    } else if (!line.trim()) {
      flush();
    } else if (!inTable && /^[ \t]*\([a-z0-9ivx]+\)[ \t]/i.test(line)) {
      flush();
      buf.push(line);
    } else {
      buf.push(line);
    }
  }
  flush();
  return out;
}

function splitLong(block: string, maxChars: number): string[] {
  if (block.length <= maxChars || TABLE_START.test(block)) return [block];
  const out: string[] = [];
  let buf = '';
  // Split after a full stop followed by space, so "2.15 m" stays together.
  for (const sentence of block.split(/(?<=[.;:])\s+/)) {
    if (buf && buf.length + sentence.length + 1 > maxChars) {
      out.push(buf);
      buf = sentence;
    } else {
      buf = buf ? `${buf} ${sentence}` : sentence;
    }
  }
  if (buf) out.push(buf);
  return out;
}

export function chunkClauses(source: string, options: ChunkOptions = {}): TextChunk[] {
  const maxChars = options.maxChars ?? 1400;
  const minChars = options.minChars ?? 200;
  const chunks: TextChunk[] = [];
  let carry: Section | null = null;

  const emit = (s: Section) => {
    let buf = '';
    const push = () => {
      if (buf) chunks.push({ clause: s.clause, title: s.title, path: s.path, text: buf });
      buf = '';
    };
    for (const piece of blocks(s.body).flatMap((b) => splitLong(b, maxChars))) {
      if (buf && buf.length + piece.length + 2 > maxChars) push();
      buf = buf ? `${buf}\n\n${piece}` : piece;
    }
    push();
  };

  const parentOf = (clause: string) => clause.split('.').slice(0, -1).join('.');

  for (const section of parseSections(source)) {
    let s = section;
    if (carry) {
      if (parentOf(carry.clause) === parentOf(s.clause) || s.clause.startsWith(`${carry.clause}.`)) {
        s = { ...carry, body: `${carry.body}\n\n${s.body}` };
      } else {
        emit(carry);
      }
      carry = null;
    }
    if (s.body.length < minChars) carry = s;
    else emit(s);
  }
  if (carry) emit(carry);
  return chunks;
}
