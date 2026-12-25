// Records the "after" 3D view (floor L3) turning, frame by frame, for the pitch deck. App must run on :3000.
// Usage: node scripts/rec-3d.mjs <output folder>
import puppeteer from 'puppeteer-core';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
const out = process.argv[2];
const exe = resolve('node_modules/.remotion/chrome-headless-shell/mac-arm64/chrome-headless-shell-mac-arm64/chrome-headless-shell');
const browser = await puppeteer.launch({ executablePath: exe, headless: 'shell', args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.setViewport({ width: 1320, height: 735, deviceScaleFactor: 1 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const click = (text, sel = 'button') => page.evaluate((t, s) => { const b = [...document.querySelectorAll(s)].find((x) => x.textContent.includes(t)); b?.click(); return Boolean(b); }, text, sel);
await page.goto('http://localhost:3000/', { waitUntil: 'networkidle2' });
await wait(1500);
console.log('architect', await click('I am an architect')); await wait(1500);
console.log('sample', await click('Open sample (3 floors)')); await wait(5000);
console.log('checks', await click('Run the checks')); await wait(3500);
console.log('fixes', await click('Decide and send', 'header button, header a')); await wait(5000);
console.log('floor', await page.evaluate(() => { const b = [...document.querySelectorAll('button')].filter((x) => /^(\[?L3\]?|L3\b.*)$/.test(x.textContent.trim())); b[0]?.click(); return b.map((x) => x.textContent.trim()); }));
await wait(2500);
const n = await page.evaluate(() => {
  const c = [...document.querySelectorAll('canvas')]; const v = c[c.length - 1];
  // Move the panel to the page root so no parent can clip it, and fill the window.
  const p = v.parentElement; document.body.append(p);
  p.style.cssText = 'position:fixed;inset:0;width:1320px;height:735px;z-index:99999;border-radius:0;margin:0';
  window.__c = v; return c.length;
});
console.log('canvases', n); await wait(2000);
await page.mouse.move(660, 300); await page.mouse.wheel({ deltaY: -260 }); await wait(1200);
await page.mouse.move(250, 360); await page.mouse.down();
for (let i = 0; i < 90; i++) {
  await page.mouse.move(250 + i * 1.3, 360);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const d = await page.evaluate(() => window.__c.toDataURL('image/jpeg', 0.93));
  writeFileSync(`${out}/f${String(i).padStart(3, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
}
await browser.close();
