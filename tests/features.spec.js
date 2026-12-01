// Acceptance checks for the game comparison (C01–C06) and the Dost Discovery wheel (W01–W04, P01).
// The normal build publishes no knowledge cards yet (all are drafts), so wheel tests serve a card
// collection built from src/content/discovery.json through a route, the same shape the build writes.
import { test, expect } from '@playwright/test';

// Google Tag Manager is the one allowed outside script. Tests answer it locally so nothing leaves the machine.
const tagManager = 'https://www.googletagmanager.com/';
test.beforeEach(async ({ page }) => {
  await page.route(`${tagManager}**`, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
});
import { readFileSync, readdirSync } from 'node:fs';

const guideDir = new URL('../src/content/game-pages/', import.meta.url);
const guides = new Map(readdirSync(guideDir).map((f) => [f.slice(0, -5), JSON.parse(readFileSync(new URL(f, guideDir), 'utf8'))]));
const source = JSON.parse(readFileSync(new URL('../src/content/discovery.json', import.meta.url), 'utf8'));
const sectionId = (h) => h.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const allCards = source.cards.map((c) => {
  const [slug, anchor] = c.guideId.split('#');
  const g = guides.get(slug);
  const section = g.sections.find((s) => sectionId(s.heading) === anchor);
  return { id: c.id, topic: c.topic, title: c.title, paragraphs: c.paragraphs, guide: { url: `/${slug}#${anchor}`, title: `${g.name}: ${section.heading}` }, sources: [], draft: false, updatedAt: c.updatedAt };
});
const serveCards = (page, cards = allCards, version = 'test-1') =>
  page.route('**/data/discovery.json', (route) => route.fulfill({ json: { contentVersion: version, cards } }));

const toggle = (page, id) => page.locator(`[data-compare="${id}"]`).first();
const bar = (page) => page.locator('.compare-bar');
const panel = (page) => page.locator('.compare-panel');

// ---------------- Comparison ----------------

test('C01: one game selected from two modules takes one slot, and every copy of its button agrees', async ({ page }) => {
  await page.goto('/');
  const id = await page.locator('.rtp-card:not([aria-hidden]) [data-compare]').first().getAttribute('data-compare');
  await toggle(page, id).click();
  // The hidden carousel copy of the same card follows the state.
  for (const b of await page.locator(`[data-compare="${id}"]`).all()) await expect(b).toHaveAttribute('aria-pressed', 'true');
  await expect(bar(page)).toContainText('Select one more game');
  await page.goto('/games/');
  await expect(toggle(page, id)).toHaveAttribute('aria-pressed', 'true');
  await expect(bar(page).locator('.compare-bar__picks li')).toHaveCount(1);
  // Picking it again in the catalogue removes it rather than adding it twice.
  await toggle(page, id).click();
  await expect(toggle(page, id)).toHaveAttribute('aria-pressed', 'false');
  await expect(bar(page)).toBeHidden();
});

test('C02: a third game is refused and the first two stay', async ({ page }) => {
  await page.goto('/games/');
  await toggle(page, 'Gates-of-Olympus').click();
  await toggle(page, 'Wild-Ace').click();
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await toggle(page, 'Jet-X').click();
  await expect(bar(page)).toContainText('Compare up to 2 games. Remove one first.');
  await expect(toggle(page, 'Jet-X')).toHaveAttribute('aria-pressed', 'false');
  await expect(bar(page).locator('.compare-bar__picks li')).toHaveText(['Gates of Olympus', 'Wild Ace']);
  await expect(panel(page)).toBeHidden();
});

test('C03 and CMP-10: close, reopen, remove, add, clear, and restore without opening', async ({ page }) => {
  await page.goto('/games/');
  await toggle(page, 'Gates-of-Olympus').click();
  await expect(panel(page)).toBeHidden();
  await toggle(page, 'Wild-Ace').click();
  await expect(panel(page)).toBeVisible();
  await expect(panel(page).locator('tbody th')).toHaveText(['Developer', 'Game type', 'Basic gameplay', 'RTP', 'Main mechanics', 'Last checked', 'Complete guide']);
  await expect(panel(page)).toContainText('Sources differ'); // Wild Ace's two RTP listings
  await expect(panel(page).locator('time').first()).toHaveAttribute('datetime', '2026-11-28');
  await expect(panel(page).getByRole('link', { name: 'Read full guide: Wild Ace' })).toHaveAttribute('href', '/Wild-Ace');
  // Closing keeps both games and does not reopen by itself.
  await panel(page).getByRole('button', { name: 'Close comparison' }).click();
  await expect(panel(page)).toBeHidden();
  await expect(bar(page).getByRole('button', { name: 'Compare 2 games' })).toBeVisible();
  await page.waitForTimeout(300);
  await expect(panel(page)).toBeHidden();
  // Reopen, remove one inside the panel: it stays open with an empty slot.
  await bar(page).getByRole('button', { name: 'Compare 2 games' }).click();
  await panel(page).getByRole('button', { name: 'Remove Gates of Olympus' }).click();
  await expect(panel(page)).toBeVisible();
  await expect(panel(page).getByRole('button', { name: 'Add another game' })).toBeFocused();
  await panel(page).getByRole('button', { name: 'Add another game' }).click();
  await expect(panel(page)).toBeHidden();
  await expect(bar(page).locator('.compare-bar__picks li')).toHaveText(['Wild Ace']);
  // A new second choice opens the panel again.
  await toggle(page, 'Jet-X').click();
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press('Escape');
  // A reload keeps the choice in this tab but does not open the panel.
  await page.reload();
  await expect(bar(page).locator('.compare-bar__picks li')).toHaveText(['Wild Ace', 'JetX']);
  await page.waitForTimeout(300);
  await expect(panel(page)).toBeHidden();
  await bar(page).getByRole('button', { name: 'Clear all' }).click();
  await expect(bar(page)).toBeHidden();
  await expect(page.locator('[data-compare][aria-pressed="true"]')).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem('spindost-compare'))).toBeNull();
});

test('CMP-10: stored ids that are not published guides are removed with a note', async ({ page }) => {
  await page.goto('/games/');
  await page.evaluate(() => sessionStorage.setItem('spindost-compare', JSON.stringify(['Crash', 'Wild-Ace', 'Wild-Ace', 'Extra'])));
  await page.reload();
  await expect(bar(page).locator('.compare-bar__picks li')).toHaveText(['Wild Ace']);
  await expect(bar(page)).toContainText('no longer available');
  expect(JSON.parse(await page.evaluate(() => sessionStorage.getItem('spindost-compare')))).toEqual(['Wild-Ace']);
});

test('C04: a failed load keeps the choice and a retry shows the comparison', async ({ page }) => {
  let fail = true;
  await page.route('**/data/compare/Jet-X.json', (route) => (fail ? route.abort() : route.continue()));
  await page.goto('/games/');
  await toggle(page, 'Gates-of-Olympus').click();
  await toggle(page, 'Jet-X').click();
  await expect(panel(page).getByRole('alert')).toContainText('could not be loaded');
  await expect(panel(page).locator('tbody')).toHaveCount(0);
  await expect(panel(page).getByRole('button', { name: 'Remove JetX' })).toBeVisible();
  fail = false;
  await panel(page).getByRole('button', { name: 'Try again' }).click();
  await expect(panel(page).locator('tbody tr')).toHaveCount(7);
  await expect(bar(page).locator('.compare-bar__picks li')).toHaveCount(2);
});

test('C05: long names and values stay readable at 360px without page overflow', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto('/games/');
  await toggle(page, 'Brute-Force').click();
  await toggle(page, 'Pond-of-Plinko').click();
  await expect(panel(page).locator('tbody')).toBeVisible();
  await panel(page).locator('.compare-sources summary').first().click();
  const report = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('.compare-table td, .compare-slot')];
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      table: document.querySelector('.compare-table').getBoundingClientRect().right,
      clipped: cells.filter((c) => c.scrollWidth > c.clientWidth + 1 || getComputedStyle(c).textOverflow === 'ellipsis').length,
      columns: [...document.querySelectorAll('.compare-table tbody tr:first-child td')].map((c) => Math.round(c.getBoundingClientRect().width)),
    };
  });
  expect(report.overflow).toBeLessThanOrEqual(0);
  expect(report.table).toBeLessThanOrEqual(360);
  expect(report.clipped).toBe(0);
  expect(Math.min(...report.columns)).toBeGreaterThan(120);
  await expect(panel(page)).toContainText('Brute Force: Alien Onslaught');
  await expect(panel(page).getByRole('button', { name: 'Close comparison' })).toBeInViewport();
});

test('C06: keyboard only: add, open, close with focus returned, remove and clear', async ({ page }) => {
  await page.goto('/games/');
  await toggle(page, 'Gates-of-Olympus').focus();
  await page.keyboard.press('Space');
  await toggle(page, 'Wild-Ace').focus();
  await page.keyboard.press('Enter');
  await expect(panel(page)).toBeVisible();
  await expect(page.locator('#compare-title')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(toggle(page, 'Wild-Ace')).toBeFocused();
  await bar(page).getByRole('button', { name: 'Compare 2 games' }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(panel(page).getByRole('button', { name: 'Close comparison' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(bar(page).getByRole('button', { name: 'Compare 2 games' })).toBeFocused();
  await bar(page).getByRole('button', { name: 'Remove Wild Ace from comparison' }).focus();
  await page.keyboard.press('Enter');
  await expect(bar(page).locator('.compare-bar__picks li')).toHaveText(['Gates of Olympus']);
  await bar(page).getByRole('button', { name: 'Clear all' }).focus();
  await page.keyboard.press('Enter');
  await expect(bar(page)).toBeHidden();
  await expect(page.locator(':focus')).toHaveCount(1);
});

test('without script the cards stay plain guide links and the wheel offers the guides', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/games/');
  await expect(page.locator('[data-compare]').first()).toBeHidden();
  await expect(page.locator('.card a[href="/Wild-Ace"]')).toBeVisible();
  await page.goto('/');
  await expect(page.locator('.discovery-browse')).toHaveAttribute('href', '/games/');
  await context.close();
});

// ---------------- Dost Discovery ----------------

const wheel = (page) => page.locator('.mystery-wheel');
const start = (page) => page.getByRole('button', { name: 'Discover a tip' });
const card = (page) => page.locator('.discovery-card');

async function readCard(page) {
  await start(page).click();
  await expect(card(page)).toBeVisible();
  const title = await card(page).locator('h2').textContent();
  await card(page).getByRole('button', { name: 'Close' }).click();
  await expect(wheel(page)).toHaveAttribute('data-state', 'idle');
  return title;
}

test('W01: every card once per round, and a new round never repeats the last card', async ({ page }) => {
  test.setTimeout(90000);
  await serveCards(page);
  await page.goto('/');
  await page.locator('.mystery-wheel').scrollIntoViewIfNeeded();
  const n = allCards.length;
  const titles = [];
  for (let i = 0; i < n * 3 + 1; i += 1) titles.push(await readCard(page));
  for (let round = 0; round < 3; round += 1) expect(new Set(titles.slice(round * n, round * n + n)).size).toBe(n);
  expect(titles[n]).not.toBe(titles[n - 1]);
  expect(titles[2 * n]).not.toBe(titles[2 * n - 1]);
  // The order survives a reload in the same tab.
  const before = JSON.parse(await page.evaluate(() => sessionStorage.getItem('spindost-discovery')));
  await page.reload();
  await page.locator('.mystery-wheel').scrollIntoViewIfNeeded();
  const next = await readCard(page);
  expect(next).toBe(allCards.find((c) => c.id === before.queue[0]).title);
});

test('W02: repeated presses and a hidden tab still give exactly one kept card', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await serveCards(page);
  await page.goto('/');
  await page.locator('.mystery-wheel').scrollIntoViewIfNeeded();
  await expect(wheel(page)).toHaveAttribute('data-state', 'idle');
  await start(page).click();
  await expect(wheel(page)).toHaveAttribute('data-state', /spinning|settling/);
  for (let i = 0; i < 5; i += 1) await start(page).dispatchEvent('click');
  await page.locator('.mystery-wheel__spin').dispatchEvent('click');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const kept = JSON.parse(await page.evaluate(() => sessionStorage.getItem('spindost-discovery')));
  await expect(card(page)).toBeVisible({ timeout: 6000 });
  const after = JSON.parse(await page.evaluate(() => sessionStorage.getItem('spindost-discovery')));
  expect(after.queue.length).toBe(allCards.length - 1);
  expect(after.last).toBe(kept.last);
  await expect(card(page).locator('h2')).toHaveText(allCards.find((c) => c.id === kept.last).title);
  await expect(page.locator('[data-mystery-status]')).toHaveText(`Tip: ${allCards.find((c) => c.id === kept.last).title}`);
  // The wheel stops on the centre of a segment.
  const turned = await page.locator('.mystery-wheel__wheel').evaluate((el) => parseFloat(el.style.transform.slice(7)));
  expect(turned % 45).toBeCloseTo(22.5, 5);
  await expect(card(page)).toContainText('No prize is awarded by this wheel');
  await expect(card(page)).not.toContainText(/claim|you won|reward|jackpot for you/i);
  await expect(card(page).getByRole('link', { name: 'Download Android APK' })).toHaveAttribute('href', JSON.parse(readFileSync(new URL('../src/content/mystery-wheel.json', import.meta.url), 'utf8')).apkUrl);
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  await expect(start(page)).toBeFocused();
  await page.waitForTimeout(2500);
  await expect(wheel(page)).toHaveAttribute('data-state', 'idle'); // nothing starts by itself
});

test('W03: under reduced motion the card appears at once, and Discover another tip needs a press', async ({ page }) => {
  await serveCards(page);
  await page.goto('/');
  await page.locator('.mystery-wheel').scrollIntoViewIfNeeded();
  await expect(wheel(page)).toHaveAttribute('data-state', 'idle');
  const t = Date.now();
  await start(page).click();
  await expect(card(page)).toBeVisible();
  expect(Date.now() - t).toBeLessThan(1500);
  await expect(card(page).getByRole('link', { name: /^Read the full guide: / })).toBeVisible();
  const first = await card(page).locator('h2').textContent();
  await card(page).getByRole('button', { name: 'Discover another tip' }).click();
  await expect(card(page)).toBeVisible();
  await expect(card(page).locator('h2')).not.toHaveText(first);
});

test('W04: the published cards are all approved and each link opens an existing guide section', async ({ page, request }) => {
  const built = await (await request.get('/data/discovery.json')).json();
  expect(built.cards.map((c) => c.id).sort()).toEqual(source.cards.map((c) => c.id).sort());
  expect(built.cards.every((c) => !c.draft)).toBe(true);
  for (const c of built.cards) {
    const [path, anchor] = c.guide.url.split('#');
    await page.goto(c.guide.url);
    if (anchor) {
      expect(guides.get(path.slice(1)).status).toBe('verified');
      await expect(page.locator(`#${anchor} h2`)).toHaveText(c.guide.title.split(': ').slice(1).join(': '));
    } else await expect(page.locator('h1')).toHaveText(c.guide.title);
  }
});

test('WHEEL-05 to 07: failed load offers a retry, no cards switches the wheel off, one card shows directly', async ({ page }) => {
  let mode = 'fail';
  await page.route('**/data/discovery.json', (route) => (mode === 'fail' ? route.abort() : route.fulfill({ json: { contentVersion: 'one', cards: allCards.slice(0, 1) } })));
  await page.goto('/');
  await page.locator('.mystery-wheel').scrollIntoViewIfNeeded();
  await expect(wheel(page)).toHaveAttribute('data-state', 'error');
  await expect(page.locator('.discovery-browse')).toBeVisible();
  mode = 'one';
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(wheel(page)).toHaveAttribute('data-state', 'idle');
  await start(page).click();
  await expect(card(page).locator('h2')).toHaveText(allCards[0].title);
  // No published card: the wheel is switched off and the guides link stays.
  await page.unrouteAll();
  await serveCards(page, []);
  await page.goto('/');
  await page.locator('.mystery-wheel').scrollIntoViewIfNeeded();
  await expect(wheel(page)).toHaveAttribute('data-state', 'empty');
  await expect(start(page)).toBeDisabled();
  await expect(page.locator('[data-discovery-message]')).toContainText('No tips are published yet');
});

test('Lite mode skips the spin and the moving lights, and is kept for the tab', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.locator('.mystery-wheel').scrollIntoViewIfNeeded();
  const lite = page.getByRole('button', { name: 'Lite mode' });
  await expect(lite).toHaveAttribute('aria-pressed', 'false');
  await lite.click();
  await expect(lite).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.mystery-wheel-spotlights span').first()).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.mystery-wheel__effects')).toBeHidden();
  await expect(wheel(page)).toHaveAttribute('data-state', 'idle');
  const t = Date.now();
  await start(page).click();
  await expect(card(page)).toBeVisible();
  expect(Date.now() - t).toBeLessThan(1500);
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Lite mode' })).toHaveAttribute('aria-pressed', 'true');
});

test('learn articles restate guide facts, link their examples and sources, and drafts say so', async ({ page }) => {
  const learn = JSON.parse(readFileSync(new URL('../src/content/learn.json', import.meta.url), 'utf8'));
  await page.goto('/learn/');
  await expect(page.locator('.learn__list li')).toHaveCount(learn.articles.length);
  for (const a of learn.articles) {
    await page.goto(`/learn/${a.slug}/`);
    await expect(page.locator('h1')).toHaveText(a.title);
    await expect(page.locator('.learn__examples a')).toHaveCount(a.examples.length);
    await expect(page.locator('.learn__sources a')).toHaveCount(new Set(a.sources).size);
    await expect(page.locator('.learn-draft')).toHaveCount(a.status === 'published' ? 0 : 1);
    await expect(page.locator('main')).not.toContainText(/play now|deposit now|bet now|guaranteed (win|profit)|winning (tips|strategy|tricks)|earn money/i);
  }
});

test('P01: an untouched homepage requests no comparison or card data and nothing external', async ({ page }) => {
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto('/', { waitUntil: 'networkidle' });
  expect(requests.filter((u) => u.includes('/data/'))).toEqual([]);
  expect(requests.filter((u) => !u.startsWith('http://127.0.0.1:4173') && !u.startsWith(tagManager))).toEqual([]);
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
});
