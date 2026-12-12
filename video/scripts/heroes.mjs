// Screenshots of the landing variants for review (app running on :3000).
import puppeteer from 'puppeteer-core';
import { resolve } from 'node:path';
const exe = resolve('node_modules/.remotion/chrome-headless-shell/mac-arm64/chrome-headless-shell-mac-arm64/chrome-headless-shell');
const browser = await puppeteer.launch({ executablePath: exe, headless: 'shell' });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
for (const v of ['v2', 'v2a', 'v2b', 'v2c', 'v2d']) {
  await page.goto(`http://localhost:3000/?landing=${v}`, { waitUntil: 'networkidle2' });
  await page.addStyleTag({ content: 'button[aria-label="Rule help"]{display:none!important}' });
  await page.evaluate(() => { const x = document.querySelector('video[src="/landing-demo.mp4"]'); if (x) x.currentTime = 17; });
  await new Promise((r) => setTimeout(r, 1800));
  await page.screenshot({ path: `out/hero-${v}.png` });
  console.log('saved', v);
}
await browser.close();
