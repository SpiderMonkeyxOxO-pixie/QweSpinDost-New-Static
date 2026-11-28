// Captures review screenshots from the running dev server: npm run shots
import { chromium } from '@playwright/test';

const base = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const browser = await chromium.launch({ channel: 'chrome' });

async function shot(width, height, name, fullPage, path = '/') {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  await page.goto(base + path, { waitUntil: 'networkidle' });
  if (fullPage) {
    // A fixed bar would be stamped mid-page in a stitched capture, so pin it to the page end.
    await page.addStyleTag({ content: '.site-header{position:static}' });
    // Load lazy artwork before capturing.
    await page.evaluate(async () => {
      document.querySelectorAll('img[loading=lazy]').forEach((img) => (img.loading = 'eager'));
      await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
    });
  }
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `docs/screenshots/${name}.png`, fullPage });
  await page.close();
}

await shot(390, 844, 'mobile-390-first-screen', false);
await shot(390, 844, 'mobile-390-full', true);
await shot(1440, 900, 'desktop-1440', false);
await shot(1440, 900, 'desktop-1440-full', true);
await browser.close();
