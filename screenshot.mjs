// Screenshot a URL with Puppeteer.
// Usage:
//   node screenshot.mjs <url> [label] [--mobile] [--full=false]
//
// Saves to ./temporary screenshots/screenshot-N[-label].png (auto-incremented).
// Default: full-page desktop (1440x900). Add --mobile for a 390x844 viewport.
// Add --full=false for a single viewport-sized capture.

import puppeteer from 'puppeteer';
import { mkdir, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';

const args = process.argv.slice(2);
const url   = args.find(a => !a.startsWith('--') && (a.startsWith('http://') || a.startsWith('https://'))) || 'http://localhost:3000';
const label = args.find(a => !a.startsWith('--') && a !== url);
const isMobile = args.includes('--mobile');
const fullPage = !args.includes('--full=false');

const OUT_DIR = resolve('./temporary screenshots');
await mkdir(OUT_DIR, { recursive: true });

const nextIndex = async () => {
  const files = await readdir(OUT_DIR);
  let max = 0;
  for (const f of files) {
    const m = /^screenshot-(\d+)/.exec(f);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max + 1;
};

const idx = await nextIndex();
const fileName = `screenshot-${idx}${label ? `-${label}` : ''}.png`;
const outPath = join(OUT_DIR, fileName);

const viewport = isMobile
  ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
  : { width: 1440, height: 900, deviceScaleFactor: 1 };

console.log(`→ ${url}  (${viewport.width}x${viewport.height}${isMobile ? ' mobile' : ''}${fullPage ? ' full-page' : ''})`);

const browser = await puppeteer.launch({
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});

try {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 45_000 });

  // Force any IntersectionObserver-driven reveal classes into their visible state
  // so full-page captures don't show pre-animation (opacity:0) content below the fold.
  // Also flip lazy images to eager and wait for them so gallery images aren't blank.
  await page.evaluate(() => {
    document.querySelectorAll('.reveal').forEach(el => {
      el.classList.add('is-visible');
      el.style.transition = 'none';
      el.style.opacity = '1';
      el.style.transform = 'none';
    });
    document.querySelectorAll('img[loading="lazy"]').forEach(img => { img.loading = 'eager'; });
  });

  await page.evaluate(async () => {
    const imgs = Array.from(document.images);
    await Promise.all(imgs.map(img => {
      if (img.complete && img.naturalWidth > 0) return;
      return new Promise(res => {
        const done = () => res();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        setTimeout(done, 8000);
      });
    }));
  });

  // If URL has a #hash, force-scroll to that section after reveal/image work.
  const hashTarget = url.split('#')[1];
  if (hashTarget) {
    await page.evaluate((id) => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ block: 'start' });
    }, hashTarget);
  }

  // Settle: fonts, glows, marquee.
  await new Promise(r => setTimeout(r, 600));

  await page.screenshot({ path: outPath, fullPage });
  console.log(`✓ saved ${outPath}`);
} catch (err) {
  console.error('✗ screenshot failed:', err.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
