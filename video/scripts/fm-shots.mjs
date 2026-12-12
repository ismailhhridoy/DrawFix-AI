// Records the "find mistakes" section (interactive mode) once per finding. App must run on :3000.
import puppeteer from 'puppeteer-core';
import { resolve } from 'node:path';
const exe = resolve('node_modules/.remotion/chrome-headless-shell/mac-arm64/chrome-headless-shell-mac-arm64/chrome-headless-shell');
const browser = await puppeteer.launch({ executablePath: exe, headless: 'shell' });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 });
await page.goto('http://localhost:3000/?landing=v2b&fm=live', { waitUntil: 'networkidle2' });
await page.addStyleTag({ content: 'button[aria-label="Rule help"]{display:none!important} header{visibility:hidden}' });
await new Promise((r) => setTimeout(r, 1500));
const grid = await page.$('#fm-grid');
await grid.scrollIntoView();
for (let i = 0; i < 3; i++) {
  await page.evaluate((i) => document.querySelectorAll('#fm-grid button[aria-pressed]')[i].click(), i);
  await page.mouse.move(5, 5);
  await page.evaluate(() => document.querySelector('#fm-grid').dispatchEvent(new MouseEvent('mouseenter', { bubbles: true })));
  await new Promise((r) => setTimeout(r, 900));
  const svg = await page.evaluateHandle(() => [...document.querySelectorAll('#fm-grid svg')].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0]);
  await svg.asElement().screenshot({ path: `public/shots/fm-${i + 1}.png` });
  console.log('saved fm', i + 1);
}
await browser.close();
