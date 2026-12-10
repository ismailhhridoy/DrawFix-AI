/**
 * Turns source documents into searchable chunks.
 *
 *   npm run ingest
 *
 * Reads every .txt/.md file in corpus/source/ and writes corpus/imported.json.
 * With GEMINI_API_KEY set, the model writes a short context line for each chunk
 * (contextual retrieval). Without it, the context is the clause's heading path.
 * Imported text is always marked 'screening': no person has checked it yet.
 */
import 'dotenv/config';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { chunkClauses } from '../src/rag/chunker.ts';
import { hashKey } from '../src/rag/cache.ts';
import type { SearchChunk } from '../src/rag/corpus.ts';

const SOURCE_DIR = 'corpus/source';
const OUT = 'corpus/imported.json';
const MODEL = process.env.GEMINI_MODEL_LIGHT || process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.1-flash-lite';

const key = process.env.GEMINI_API_KEY;
const ai = key && key !== 'MY_GEMINI_API_KEY' ? new GoogleGenAI({ apiKey: key }) : null;

async function modelContext(document: string, chunk: string): Promise<string | null> {
  if (!ai) return null;
  try {
    // The document goes first so repeated calls can reuse Gemini's implicit cache.
    const res = await ai.models.generateContent({
      model: MODEL,
      contents: `<document>\n${document}\n</document>\n\n<chunk>\n${chunk}\n</chunk>\n\nIn one or two sentences, say where this chunk sits in the document and what it governs, to help search find it. Do not add any number that is not in the chunk. Reply with the sentences only.`,
    });
    return res.text?.trim() || null;
  } catch (err) {
    console.warn('  context call failed, using heading path:', err instanceof Error ? err.message.slice(0, 120) : err);
    return null;
  }
}

mkdirSync(SOURCE_DIR, { recursive: true });
const files = readdirSync(SOURCE_DIR).filter((f) => /\.(txt|md)$/i.test(f));
if (files.length === 0) {
  console.log(`No .txt or .md files in ${SOURCE_DIR}/. Nothing written.`);
  process.exit(0);
}

const out: SearchChunk[] = [];
for (const file of files) {
  const document = readFileSync(path.join(SOURCE_DIR, file), 'utf8');
  const name = file.replace(/\.(txt|md)$/i, '');
  const chunks = chunkClauses(document);
  console.log(`${file}: ${chunks.length} chunks`);
  for (const c of chunks) {
    const heading = [name, ...c.path, c.title].join(' > ');
    out.push({
      id: `imp-${hashKey(file, c.clause, c.text).slice(0, 16)}`,
      docId: 'IMPORTED',
      basis: 'screening',
      part: name,
      clause: `Sec ${c.clause}`,
      title: c.title,
      occupancyScope: ['all'],
      topics: c.path,
      keywords: [],
      context: (await modelContext(document, c.text)) ?? heading,
      text: `Imported text, not yet checked by a reviewer. ${c.text}`,
      titleBn: '',
      textBn: '',
      keywordsBn: [],
    });
  }
}
writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(`Wrote ${out.length} chunks to ${OUT} (context: ${ai ? MODEL : 'heading path, no API key'})`);
