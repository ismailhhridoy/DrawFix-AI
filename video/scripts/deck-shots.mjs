// Saves pictures of pitch deck slides. Usage: node scripts/deck-shots.mjs <output folder> [width] [height] [slides, e.g. 1,5]
import puppeteer from 'puppeteer-core';
import { resolve } from 'node:path';
const [out, w = 1600, h = 900, list = '1,2,3,4,5,6,7'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: resolve('node_modules/.remotion/chrome-headless-shell/mac-arm64/chrome-headless-shell-mac-arm64/chrome-headless-shell'), headless: 'shell' });
await Promise.all(list.split(',').map(async (n) => {
  const p = await b.newPage(); await p.setViewport({ width: +w, height: +h });
  await p.goto(`file://${resolve('../pitch-deck-v3/drawfix-deck.html')}#${n}`);
  await new Promise((r) => setTimeout(r, 3500));
  await p.bringToFront(); await p.screenshot({ path: `${out}/s${n}-${w}.png` });
}));
await b.close();
