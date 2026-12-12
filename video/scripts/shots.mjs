// Takes real screenshots of the running app (npm run dev in the parent folder, port 3000) for the video.
import puppeteer from 'puppeteer-core';
import { resolve } from 'node:path';

const W = 1600, H = 900, SCALE = 1.2; // 1920 x 1080 pixels
// The headless Chrome that Remotion downloads on first use.
const exe = resolve('node_modules/.remotion/chrome-headless-shell/mac-arm64/chrome-headless-shell-mac-arm64/chrome-headless-shell');
const browser = await puppeteer.launch({ executablePath: exe, headless: 'shell', args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: SCALE });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clickText = (text, exact = true) =>
  page.evaluate(
    (text, exact) => {
      const b = [...document.querySelectorAll('button')].find(
        (x) => !x.closest('header') && (exact ? x.textContent.trim() === text : x.textContent.includes(text))
      );
      b?.click();
      return Boolean(b);
    },
    text,
    exact
  );
const shot = async (name, scrollY = 0) => {
  await page.evaluate((y) => {
    // The sticky header would be cut off when the page is scrolled.
    const h = document.querySelector('header');
    if (h) h.style.visibility = 'hidden';
    window.scrollTo(0, y);
  }, scrollY);
  await wait(700);
  await page.screenshot({ path: `public/shots/${name}.png` });
  console.log('saved', name);
};

await page.goto('http://localhost:3000/', { waitUntil: 'networkidle2' });
await page.evaluate(() => localStorage.setItem('drawfix.lang', 'en'));
await page.reload({ waitUntil: 'networkidle2' });
await wait(2500);
await page.addStyleTag({ content: 'button[aria-label="Rule help"]{display:none!important}' });
await clickText('I am an architect', false);
await wait(1500);
await page.evaluate(() => {
  // The local dev server has no AI key; do not show that warning in the film.
  [...document.querySelectorAll('p, div, span')].filter((x) => x.children.length === 0 && /not available on this server/i.test(x.textContent)).forEach((x) => (x.style.display = 'none'));
});
await shot('upload');
await clickText('Open sample (3 floors)');
await wait(6000);
await shot('review');
await clickText('Run the checks');
await wait(4500);
await shot('verdict');
await shot('verdict-findings', 650);
await page.evaluate(() => {
  const b = [...document.querySelectorAll('header button, header a')].find((x) => x.textContent.includes('Decide and send'));
  b?.click();
});
await wait(7000);
await shot('fixes');
await shot('fixes-3d', 520);
await page.evaluate(() => window.scrollTo(0, 0));
await clickText('Export');
await wait(3500);
await shot('export');
// Rule help drawer open on the verdict screen.
await page.evaluate(() => window.scrollTo(0, 0));
await page.evaluate(() => {
  const b = [...document.querySelectorAll('header button, header a')].find((x) => x.textContent.includes('See the verdict'));
  b?.click();
});
await wait(3500);
await page.addStyleTag({ content: 'button[aria-label="Rule help"]{display:inline-flex!important}' });
await page.evaluate(() => document.querySelector('button[aria-label="Rule help"]')?.click());
await wait(1200);
await shot('help');
await browser.close();
