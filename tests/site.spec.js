import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';

const site = JSON.parse(readFileSync(new URL('../src/content/site.json', import.meta.url), 'utf8'));
const legal = JSON.parse(readFileSync(new URL('../src/content/legal.json', import.meta.url), 'utf8'));
const paths = [...Object.values(site.pages).map((p) => p.path), ...legal.pages.map((p) => `/${p.slug}/`)];
const guideDir = new URL('../src/content/game-pages/', import.meta.url);
const guides = readdirSync(guideDir).map((f) => ({ ...JSON.parse(readFileSync(new URL(f, guideDir), 'utf8')), slug: f.slice(0, -5) }));
// A few guides for the per-width layout checks: the longest name, each optional block and an unidentified game.
const sample = [...new Set([
  [...guides].sort((a, b) => b.name.length - a.name.length)[0],
  guides.find((g) => g.steps?.length), guides.find((g) => g.layout), guides.find((g) => g.terms?.length), guides.find((g) => g.status !== 'verified'),
].filter(Boolean).map((g) => `/${g.slug}`))];
const widths = [320, 360, 390, 430, 768, 1024, 1440, 1920];

for (const width of widths) {
  test(`no overflow or small targets at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 768 ? 800 : 900 });
    for (const path of [...paths, ...sample]) {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const report = await page.evaluate(() => {
        const doc = document.documentElement;
        // Inline links inside sentences are exempt from the target-size rule.
        const targets = [...document.querySelectorAll('a, button, input, textarea, summary')]
          .filter((el) => !el.closest('p, .skip') && el.getClientRects().length)
          .map((el) => ({ el: el.outerHTML.slice(0, 80), box: (el.closest('.news-card h3') ? el.closest('.news-card') : el).getBoundingClientRect() }))
          .filter(({ box }) => box.height < 43.5 || box.width < 43.5)
          .map(({ el, box }) => `${el} ${Math.round(box.width)}x${Math.round(box.height)}`);
        return { overflow: doc.scrollWidth - doc.clientWidth, targets };
      });
      expect(report.overflow, `${path} overflow`).toBeLessThanOrEqual(0);
      expect(report.targets, `${path} targets`).toEqual([]);
    }
  });
}

test('pages are noindex, have one h1, sized images and no external or failed requests', async ({ page }) => {
  const problems = [];
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('request', (r) => !r.url().startsWith('http://127.0.0.1:4173') && problems.push(`external ${r.url()}`));
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  for (const path of paths) {
    await page.goto(path, { waitUntil: 'networkidle' });
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex,nofollow');
    await expect(page.locator('h1')).toHaveCount(1);
    if (path === '/404.html') await expect(page.locator('link[rel=canonical]')).toHaveCount(0);
    else await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', site.productionOrigin + path);
    expect(await page.locator('img:not([alt]), img:not([width]), img:not([height])').count()).toBe(0);
    JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  }
  expect(problems).toEqual([]);
});

test('every internal link and anchor resolves', async ({ page, request }) => {
  const links = new Set();
  for (const path of paths) {
    await page.goto(path);
    for (const href of await page.locator('a[href^="/"]').evaluateAll((a) => a.map((x) => x.getAttribute('href')))) links.add(href);
  }
  for (const href of links) {
    const [path, hash] = href.split('#');
    const response = await request.get(path || '/', { headers: { accept: 'text/html' } });
    expect(response.status(), href).toBe(200);
    if (hash) expect(await response.text(), href).toContain(`id="${hash}"`);
  }
});

test('mobile menu opens, closes with Escape and returns focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const opener = page.locator('[data-menu-open]');
  await opener.click();
  await expect(page.locator('#menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu')).toBeHidden();
  await expect(opener).toBeFocused();
});

test('search query is rendered as text, not markup', async ({ page }) => {
  await page.goto('/search/?q=' + encodeURIComponent('<img src=x onerror=alert(1)>'));
  await expect(page.locator('[data-search-status]')).toContainText('<img src=x');
  await expect(page.locator('[data-search-status] img')).toHaveCount(0);
});

test('unknown address returns the 404 page', async ({ page }) => {
  const response = await page.goto('/does-not-exist/');
  expect(response.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('Page not found');
});

test('every game guide has unique metadata, matching schema, a home button and no download button', async ({ page }) => {
  test.setTimeout(180_000);
  const titles = new Set();
  const descriptions = new Set();
  const problems = [];
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  for (const guide of guides) {
    await page.goto(`/${guide.slug}`);
    const indexed = guide.status === 'verified' && !guide.duplicateOf;
    await expect(page.locator('h1')).toHaveText(guide.name);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${site.productionOrigin}/${guide.duplicateOf ?? guide.slug}`);
    await expect(page.getByRole('link', { name: 'Visit home' })).toHaveAttribute('href', '/');
    await expect(page.getByRole('button', { name: /download/i })).toHaveCount(0);
    titles.add(await page.title());
    descriptions.add(await page.locator('meta[name=description]').getAttribute('content'));
    const graph = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())['@graph'];
    const faq = graph.find((n) => n['@type'] === 'FAQPage');
    expect(Boolean(faq), guide.slug).toBe(indexed);
    if (faq) {
      const visible = await page.locator('.game-article summary').allTextContents();
      expect(faq.mainEntity.map((q) => q.name), guide.slug).toEqual(visible);
    }
    expect(JSON.stringify(graph)).not.toMatch(/aggregateRating|"offers"|downloadUrl/);
  }
  expect(titles.size).toBe(guides.length);
  expect(descriptions.size).toBe(guides.length);
  expect(problems).toEqual([]);
});

test('banner moves with its arrows and stays still under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const track = page.locator('.banner__track');
  const left = () => track.evaluate((el) => el.scrollLeft);
  await expect(page.getByRole('button', { name: 'Play slides' })).toBeVisible();
  await page.getByRole('button', { name: 'Next slide' }).click();
  await expect.poll(left).toBeGreaterThan(300);
});

test('catalogue lists every game once, and its cards open the guides', async ({ page }) => {
  await page.goto('/games/');
  await expect(page.locator('.card')).toHaveCount(guides.filter((g) => !g.duplicateOf).length);
  const first = page.locator('.card a').first();
  const href = await first.getAttribute('href');
  await first.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
});

test('inquiry form requires an email and question, then offers the message to an email app', async ({ page }) => {
  await page.goto('/');
  const form = page.locator('[data-inquiry]');
  await form.getByRole('button', { name: 'Submit' }).click();
  expect(await form.evaluate((el) => el.checkValidity())).toBe(false);
  await expect(page.locator('a[href="https://t.me/SpindostOfficialAgent"]')).toBeVisible();
  await expect(page.locator('a[href="mailto:SpindostOfficialAgent@gmail.com"]')).toBeVisible();
  await form.getByLabel('Email (required)').fill('visitor@example.com');
  await form.getByLabel('Your question (required)').fill('Hello');
  await form.getByRole('button', { name: 'Submit' }).click();
  await expect(form.getByRole('status')).toContainText('email app should open');
});

test('homepage news and the blog share one post list, and each card opens its article', async ({ page }) => {
  const posts = JSON.parse(readFileSync(new URL('../src/content/posts.json', import.meta.url), 'utf8'));
  await page.goto('/');
  await expect(page.locator('.news .news-card')).toHaveCount(Math.min(3, posts.length));
  await page.goto('/blog/');
  await expect(page.locator('.news-card')).toHaveCount(posts.length);
  for (const post of posts) {
    await page.goto(`/blog/${post.slug}/`);
    await expect(page.locator('h1')).toHaveText(post.title);
    if (post.placeholder) await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex,nofollow');
  }
  await page.goto('/blog/');
  // The title link covers the whole card, so click the picture by position.
  const box = await page.locator('.news-card img').first().boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(/\/blog\/[a-z0-9-]+\/$/);
});

test('content pops in and out while scrolling, and nothing is hidden under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const heading = page.locator('.news h2');
  const centre = () => heading.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(heading).toHaveCSS('opacity', '0');
  await centre();
  await expect(heading).toHaveCSS('opacity', '1');
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(heading).toHaveCSS('opacity', '0'); // out again once it has left
  await centre();
  await expect(heading).toHaveCSS('opacity', '1'); // and back in
  // The very end of the page is never left blank.
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await expect(page.locator('.inquiry__form')).toHaveCSS('opacity', '1');
  // The form has its own highlight, and typing in it works while animation is on.
  await page.locator('.inquiry__form').evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(page.locator('.inquiry__form')).toHaveCSS('animation-name', 'form-glow');
  await page.getByLabel('Name').fill('Visitor');
  await expect(page.locator('.inquiry__form')).toHaveCSS('opacity', '1');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(page.locator('.reveal')).toHaveCount(0);
});

test('social bar shows every icon, fits the screen, and links only the addresses supplied', async ({ page }) => {
  const social = JSON.parse(readFileSync(new URL('../src/content/social.json', import.meta.url), 'utf8'));
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expect(page.locator('.social img')).toHaveCount(social.length);
    await expect(page.locator('.social a')).toHaveCount(social.filter((s) => s.url).length);
    expect(await page.locator('.social a').evaluateAll((els) => els.map((el) => el.getAttribute('href')))).toEqual(social.map((x) => x.url));
    for (const link of await page.locator('.social a').all()) {
      const target = await link.boundingBox();
      expect(target.width).toBeGreaterThanOrEqual(43.5);
      expect(target.x).toBeGreaterThanOrEqual(0);
      expect(target.x + target.width).toBeLessThanOrEqual(width + 1);
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
    const box = await page.locator('.social').boundingBox();
    expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(801);
  }
});

test('new games carousel shows every card and moves with its arrows on phone and desktop', async ({ page }) => {
  const games = JSON.parse(readFileSync(new URL('../src/content/new-games.json', import.meta.url), 'utf8'));
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.locator('.poster img')).toHaveCount(games.length);
    await page.getByRole('button', { name: 'Next games' }).click();
    await expect.poll(() => page.locator('.posters__track').evaluate((el) => el.scrollLeft)).toBeGreaterThan(100);
    await page.getByRole('button', { name: 'Previous games' }).click();
    await expect.poll(() => page.locator('.posters__track').evaluate((el) => el.scrollLeft)).toBeLessThan(4);
  }
});

test('new games carousel moves by itself and stops when paused', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const track = page.locator('.posters__track');
  const left = () => track.evaluate((el) => el.scrollLeft);
  await track.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect.poll(left, { timeout: 9000 }).toBeGreaterThan(100);
  const light = page.locator('.poster__light').first();
  expect(await light.evaluate((el) => getComputedStyle(el, '::before').maskImage)).toContain('/assets/new-games/');
  expect(await light.evaluate((el) => getComputedStyle(el, '::before').animationPlayState)).toBe('running');
  await page.getByRole('button', { name: 'Pause carousel' }).click();
  await page.waitForTimeout(1200); // let the current slide finish
  expect(await light.evaluate((el) => getComputedStyle(el, '::before').animationPlayState)).toBe('paused');
  const stopped = await left();
  await page.waitForTimeout(3500);
  expect(await left()).toBe(stopped);
});

test('glitter twinkles, stops with the artwork pause button and sits behind no text', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const star = page.locator('.welcome__glitter i').first();
  await expect(star).toHaveCSS('animation-play-state', 'running');
  await page.locator('.welcome__pause').click();
  await expect(star).toHaveCSS('animation-play-state', 'paused');
  await expect(page.locator('.welcome > div:not(.welcome__art)')).toHaveCSS('z-index', '1');
});

test('hero shows the headline, an inactive download button and the app strip without overlap', async ({ page }) => {
  const hero = JSON.parse(readFileSync(new URL('../src/content/hero.json', import.meta.url), 'utf8'));
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  for (const width of [320, 390, 768, 900, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.locator('h1')).toHaveText(hero.headline.join(' '));
    const button = page.getByRole('button', { name: 'Download Android App' });
    await expect(button).toBeDisabled();
    const box = await button.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(60);
    // Centred on phones and tablets, and a modest logo in the header.
    if (width < 900) expect(Math.abs(box.x + box.width / 2 - width / 2), `${width} centre`).toBeLessThan(2);
    const logo = await page.locator('.site-header .brand img').boundingBox();
    expect(logo.width, `${width} logo`).toBeLessThanOrEqual(44);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    // Wording and strip stay inside the hero, clear of the slide controls.
    const banner = await page.locator('.banner').boundingBox();
    const copy = await page.locator('.hero-copy').boundingBox();
    const controls = await page.locator('.banner__controls').boundingBox();
    expect(copy.y, `${width} top`).toBeGreaterThanOrEqual(banner.y);
    expect(copy.y + copy.height, `${width} bottom`).toBeLessThanOrEqual(banner.y + banner.height + 1);
    const overlaps = copy.x < controls.x + controls.width && controls.x < copy.x + copy.width && copy.y < controls.y + controls.height && controls.y < copy.y + copy.height;
    expect(overlaps, `${width} controls`).toBe(false);
  }
  expect(errors).toEqual([]);
});

test('buttons share one style and the blog is labelled Blogs', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ['/', '/games/', '/contact/']) {
    await page.goto(path);
    for (const button of await page.locator('main .button, .site-header .button, .card__action').all()) {
      await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)');
      await expect(button).toHaveCSS('border-top-color', 'rgb(244, 182, 50)');
    }
  }
  await page.goto('/');
  await expect(page.locator('.site-nav a[href="/blog/"]')).toHaveText('Blogs');
  await expect(page.locator('.news h2')).toHaveText('Blogs');
});

test('about page has no placeholders and schema that matches its visible text', async ({ page }) => {
  await page.goto('/about/');
  await expect(page.locator('main .pending')).toHaveCount(0);
  const graph = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())['@graph'];
  const node = (type) => graph.find((n) => n['@type'] === type);
  expect(node('AboutPage')).toBeTruthy();
  expect(node('Organization').foundingDate).toBe('2017');
  expect(node('BreadcrumbList')).toBeTruthy();
  expect(node('FAQPage').mainEntity.map((q) => q.name)).toEqual(await page.locator('.about-article summary').allTextContents());
  await expect(page.locator('.about-answer')).toHaveText(node('Organization').description);
  await expect(page.locator('.about-stats dd')).toHaveCount(3);
  expect((await page.locator('meta[name=description]').getAttribute('content')).length).toBeLessThanOrEqual(160);
});

test('FAQ and contact pages answer without placeholders, with matching markup', async ({ page }) => {
  await page.goto('/faq/');
  await expect(page.locator('main .pending')).toHaveCount(0);
  const graph = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())['@graph'];
  expect(graph.find((n) => n['@type'] === 'FAQPage').mainEntity.map((q) => q.name)).toEqual(await page.locator('.faq-list summary').allTextContents());
  await expect(page.locator('main')).toContainText('not related to Yono SBI');
  await page.goto('/contact/');
  await expect(page.locator('main .pending')).toHaveCount(0);
  await expect(page.locator('main a[href="mailto:spindostcontact@gmail.com"]')).toBeVisible();
  await page.goto('/');
  await expect(page.locator('.appstrip__os')).toContainText('Coming soon on');
});

test('policy pages are linked from the footer and the privacy claim holds: no cookies or stored data', async ({ page, context }) => {
  await page.goto('/');
  for (const item of legal.pages) await expect(page.locator(`.site-footer a[href="/${item.slug}/"]`)).toHaveCount(1);
  for (const path of ['/', '/contact/', '/privacy-policy/', '/search/']) await page.goto(path);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});


test('RTP carousel shows only guide figures, moves, and stops when paused', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  expect(await page.locator('.rtp-card:not([aria-hidden])').count()).toBeGreaterThan(0);
  await expect(page.locator('.rtp-card', { hasText: 'Super Ace Deluxe' })).toHaveCount(0);
  await expect(page.locator('.rtp')).toContainText('not live');
  const track = page.locator('.rtp__track').first();
  await expect(track).toHaveCSS('animation-name', 'rtp-slide');
  await expect(track).toHaveCSS('animation-play-state', 'running');
  await page.getByRole('button', { name: 'Pause RTP carousel' }).click();
  await page.mouse.move(0, 0);
  await expect(track).toHaveCSS('animation-play-state', 'paused');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(track).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.rtp-card[aria-hidden]').first()).toBeHidden();
});

test('mystery wheel stops on a segment, promises no prize, downloads nothing and gives focus back', async ({ page }) => {
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const errors = [];
  let downloads = 0;
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('download', () => { downloads += 1; });
  await page.goto('/');
  const wheel = page.locator('.mystery-wheel');
  const spin = wheel.locator('.mystery-wheel__spin');
  const popup = page.locator('.mystery-wheel-popup');
  await spin.focus();
  await page.keyboard.press('Enter');
  await expect(wheel).toHaveAttribute('data-state', 'spinning');
  await spin.dispatchEvent('click');
  await expect(popup).toBeVisible({ timeout: 10000 });
  // The final angle is the centre of a 45 degree segment.
  const turned = await page.locator('.mystery-wheel__wheel').evaluate((el) => parseFloat(el.style.transform.slice(7)));
  expect(turned % 45).toBeCloseTo(22.5, 5);
  expect(turned).toBeGreaterThanOrEqual(22.5 + 5 * 360 - 1);
  await expect(popup).toContainText('No prize is awarded by this wheel');
  await expect(popup).not.toContainText(/claim|mystery gift|you won|reward/i);
  await expect(popup.getByRole('button', { name: 'Download Android APK' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(popup).toBeHidden();
  await expect(wheel).toHaveAttribute('data-state', 'idle');
  await expect(spin).toBeFocused();
  await expect(page.locator('.mystery-wheel__particles i')).toHaveCount(0);
  expect(downloads).toBe(0);
  expect(errors).toEqual([]);
});

test('mystery wheel skips the spin under reduced motion and its close button works', async ({ page }) => {
  await page.goto('/');
  await page.locator('.mystery-wheel__spin').focus();
  await page.keyboard.press('Space');
  const popup = page.locator('.mystery-wheel-popup');
  await expect(popup).toBeVisible({ timeout: 2000 });
  await popup.getByRole('button', { name: 'Close' }).click();
  await expect(popup).toBeHidden();
  await expect(page.locator('.mystery-wheel')).toHaveAttribute('data-state', 'idle');
});

test('stage lights and gift glitter move, pause together and stay still under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const beam = page.locator('.mystery-wheel-spotlights span').first();
  const star = page.locator('.mystery-wheel__glitter i').first();
  await page.locator('.mystery-wheel').scrollIntoViewIfNeeded();
  await expect(beam).toHaveCSS('animation-name', 'mystery-wheel-sweep');
  await expect(star).toHaveCSS('animation-name', 'mystery-wheel-glitter');
  await expect(beam).toHaveCSS('animation-play-state', 'running');
  await page.getByRole('button', { name: 'Pause wheel lights and glitter' }).click();
  await expect(beam).toHaveCSS('animation-play-state', 'paused');
  await expect(star).toHaveCSS('animation-play-state', 'paused');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(beam).toHaveCSS('animation-name', 'none');
  await expect(star).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.mystery-wheel__effects')).toBeHidden();
});

test('promo code row opens the vouchers popup, which says the app is not out yet and gives focus back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const popup = page.locator('#voucher-popup');
    await expect(popup).toBeHidden();
    // Clicking the row's heading works, not only the button.
    const heading = page.locator('.offers h3', { hasText: 'Promo Code' });
    await heading.scrollIntoViewIfNeeded();
    await expect(page.locator('.offers li.is-clickable')).toHaveCount(5);
    const box = await heading.boundingBox();
    await page.mouse.click(box.x + 10, box.y + box.height / 2);
    await expect(popup).toBeVisible();
    await expect(popup.locator('.offer-popup__list h3')).toHaveText(['Free Game Voucher', 'Deposit Voucher', 'Promo Code']);
    await expect(popup).toContainText('subject to availability, eligibility');
    await expect(popup).toContainText('still in development');
    await expect(popup.locator('.offer-popup__art').last()).toHaveCSS('opacity', '1');
    const close = popup.getByRole('button', { name: 'Close' });
    const target = await close.boundingBox();
    expect(target.width).toBeGreaterThanOrEqual(44);
    expect(target.x).toBeGreaterThanOrEqual(0);
    expect(target.x + target.width).toBeLessThanOrEqual(width);
    await close.click();
    await expect(popup).toBeHidden();
    await expect(page.getByRole('button', { name: 'View vouchers' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(popup).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(popup).toBeHidden();
  }
  expect(errors).toEqual([]);
});

test('sign-in bonus popup shows the steps, has no inputs and gives focus back', async ({ page }) => {
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const opener = page.getByRole('button', { name: 'View details of the Sign-In Bonus' });
    await opener.click();
    const popup = page.locator('#signin-popup');
    await expect(popup).toBeVisible();
    await expect(popup.locator('ol li')).toHaveCount(5);
    await expect(popup).toContainText('Terms and conditions apply.');
    await expect(popup).toContainText('never asks for your password or OTP');
    await expect(popup.locator('input, form, select, textarea')).toHaveCount(0);
    await expect(page.locator('dialog[open]')).toHaveCount(1);
    await popup.getByRole('button', { name: 'Close' }).click();
    await expect(popup).toBeHidden();
    await expect(opener).toBeFocused();
  }
});

test('other freebies popup shows three rewards and says the website wheel awards nothing', async ({ page }) => {
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const opener = page.getByRole('button', { name: 'View freebies' });
    await opener.click();
    const popup = page.locator('#freebies-popup');
    await expect(popup).toBeVisible();
    await expect(popup.locator('.offer-popup__list h3')).toHaveText(['Mystery Bonus', 'Lucky Gullak', 'Lucky Wheel']);
    await expect(popup).toContainText('subject to availability, eligibility');
    await expect(popup).toContainText('still in development');
    await expect(popup).toContainText('awards no prize');
    for (const img of await popup.locator('img').all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
    }
    await expect(page.locator('dialog[open]')).toHaveCount(1);
    await popup.getByRole('button', { name: 'Close' }).click();
    await expect(popup).toBeHidden();
    await expect(opener).toBeFocused();
  }
});

test('VIP popup lists the three benefits, with age and spending lines, and gives focus back', async ({ page }) => {
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const opener = page.getByRole('button', { name: 'View benefits of VIP levels' });
    await opener.click();
    const popup = page.locator('#vip-popup');
    await expect(popup).toBeVisible();
    await expect(popup.locator('.offer-popup__body li strong')).toHaveText(['Level Up Rewards', 'Weekly Rewards', 'Monthly Rewards']);
    await expect(popup).toContainText('qualifying recharge requirements');
    await expect(popup).toContainText('still in development');
    await expect(popup).toContainText('18 and over');
    await expect(popup).toContainText('spends real money');
    await expect.poll(() => popup.locator('img').evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
    await expect(page.locator('dialog[open]')).toHaveCount(1);
    await popup.getByRole('button', { name: 'Close' }).click();
    await expect(popup).toBeHidden();
    await expect(opener).toBeFocused();
  }
});

test('referral popup lists three levels and gives focus back', async ({ page }) => {
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const opener = page.getByRole('button', { name: 'View levels of the referral programme' });
    await opener.click();
    const popup = page.locator('#referral-popup');
    await expect(popup).toBeVisible();
    await expect(popup.locator('.offer-popup__body li strong')).toHaveText(['Level A – Direct Referrals:', 'Level B – Secondary Referrals:', 'Level C – Extended Referrals:']);
    await expect(popup).toContainText('program terms and conditions');
    await expect(popup).toContainText('still in development');
    await expect.poll(() => popup.locator('img').evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
    await expect(page.locator('dialog[open]')).toHaveCount(1);
    await popup.getByRole('button', { name: 'Close' }).click();
    await expect(popup).toBeHidden();
    await expect(opener).toBeFocused();
  }
});

test('the published build holds no simulated agent figures or sample names', async ({ page }) => {
  const names = [...readFileSync(new URL('../src/sim/agents-sample.xml', import.meta.url), 'utf8').matchAll(/<Data ss:Type="String">([^<]+)<\/Data>/g)].map((m) => m[1]).slice(3);
  expect(names.length).toBe(100);
  const dist = new URL('../dist/', import.meta.url);
  const built = readdirSync(dist, { recursive: true }).filter((f) => /\.(html|js|css|json|txt|xml|csv)$/.test(f))
    .map((f) => readFileSync(new URL(String(f).replace(/\\/g, '/'), dist), 'utf8')).join('\n');
  for (const text of [names[0], names[4], 'SAMPLE DATA: SIMULATION', 'spindost-agent-sim', 'agents-sample', 'avatar-groups', '13259000']) expect(built).not.toContain(text);
  await page.goto('/');
  await expect(page.locator('.overview dd')).toHaveText(Array(4).fill('Not published yet'));
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test('verified agent data is shown with its source, conversion is calculated and unconsented names are left out', async ({ page }) => {
  const feed = {
    verified: true, source: 'Test feed', asOf: new Date().toISOString(), commissionTodayInr: 132590, agents: 12846,
    qualifiedRegistrations: 233, referralVisits: 1250,
    leaderboard: [{ name: 'Shown Person', commissionInr: 500, consent: true }, { name: 'Hidden Person', commissionInr: 900 }],
  };
  await page.route('**/agent-feed.json', (route) => route.fulfill({ json: feed }));
  await page.route(/\/$/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace('<section class="overview"', '<section data-api="/agent-feed.json" class="overview"') });
  });
  await page.goto('/');
  const stat = (name) => page.locator(`.overview [data-stat="${name}"]`);
  await expect(stat('commission')).toHaveText('₹1,32,590.00');
  await expect(stat('agents')).toHaveText('12,846');
  await expect(stat('conversion')).toHaveText('18.64%');
  await expect(stat('leaderboard')).toContainText('Shown Person');
  await expect(stat('leaderboard')).not.toContainText('Hidden Person');
  await expect(page.locator('.overview__source')).toContainText('Test feed');
});
