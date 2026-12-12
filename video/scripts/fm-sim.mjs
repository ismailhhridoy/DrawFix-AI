// Records the "find mistakes, then auto-fix" drawing frame by frame at 2x (app must run on :3000).
import puppeteer from 'puppeteer-core';
import { resolve } from 'node:path';
const FPS = 30, DUR = 12.6;
const exe = resolve('node_modules/.remotion/chrome-headless-shell/mac-arm64/chrome-headless-shell-mac-arm64/chrome-headless-shell');
const browser = await puppeteer.launch({ executablePath: exe, headless: 'shell' });
const page = await browser.newPage();
await page.setViewport({ width: 1300, height: 1100, deviceScaleFactor: 2 });
await page.goto('http://localhost:3000/?landing=v2b&fm=sim', { waitUntil: 'networkidle2' });
await page.addStyleTag({ content: 'button[aria-label="Rule help"]{display:none!important} header{visibility:hidden}' });
await page.waitForSelector('#fm-sim');
await page.evaluate(() => document.querySelector('#fm-sim').scrollIntoView());
await new Promise((r) => setTimeout(r, 800));
const clip = await page.evaluate(() => {
  const w = document.querySelector('#fm-sim');
  const svg = [...w.querySelectorAll('svg')].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
  const s = svg.getBoundingClientRect(), r = w.getBoundingClientRect();
  const cap = document.querySelector('#fm-cap');
  cap.style.bottom = `${r.bottom - s.bottom + 14}px`;
  cap.style.left = `${s.left - r.left + 255 + 14}px`;
  cap.style.maxWidth = '640px';
  return { x: s.left + 255, y: s.top + scrollY, width: s.width - 510, height: s.height };
});
console.log('clip', clip);
const total = Math.round(DUR * FPS);
for (let i = 0; i < total; i++) {
  await page.evaluate((t) => window.__fmSetT(t), i / FPS);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: `out/fm-frames/f${String(i).padStart(4, '0')}.png`, clip, captureBeyondViewport: true });
}
console.log('frames', total);
await browser.close();
