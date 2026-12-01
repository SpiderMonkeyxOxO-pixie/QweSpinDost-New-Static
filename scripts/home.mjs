// Homepage and game-catalogue blocks, built from the game guide content so every number and name is real.
import { readFileSync } from 'node:fs';
import { readGamePages } from './game-pages.mjs';
import { renderFaqs } from './about.mjs';
import { mysteryWheel } from './mystery-wheel.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const icon = (g) => `/assets/games/${esc(g.slug.toLowerCase())}.webp`;

const categories = [
  ['slots', 'Slots', (c) => /slot/i.test(c)],
  ['fishing', 'Fishing and shooting', (c) => /fish|shoot/i.test(c)],
  ['crash', 'Crash games', (c) => /crash/i.test(c)],
  ['other', 'Other formats', () => true],
];

const listed = () => readGamePages().filter((g) => !g.duplicateOf);
const verified = () => listed().filter((g) => g.status === 'verified');
const categoryOf = (g) => categories.find(([, , match]) => match(g.category ?? ''))[0];
const newest = (n) => verified().filter((g) => /^\d{4}/.test(g.released ?? ''))
  .sort((a, b) => b.released.localeCompare(a.released)).slice(0, n);
// Studio names vary between listings ("JILI", "TaDa Gaming (JILI)"), so JILI and TaDa count once.
const studios = () => new Set(verified().map((g) => (/jili|tada/i.test(g.provider) ? 'JILI / TaDa' : g.provider.replace(/\s*\(.*\)/, '')))).size;

// Compare control, a sibling of the card link so selecting never opens the guide. Only verified guides can be
// compared. It stays hidden until src/js/compare.js runs, so without script the card is a plain link.
const compareButton = (g, copy = false) => g.status === 'verified' && !g.duplicateOf
  ? `<button type="button" class="compare-toggle" data-compare="${esc(g.slug)}" aria-pressed="false" hidden${copy ? ' tabindex="-1"' : ''}><span class="compare-toggle__box" aria-hidden="true"></span>Compare<span class="visually-hidden"> ${esc(g.name)}</span></button>`
  : '';

const card = (g) => `<li class="card">
  <a href="/${esc(g.slug)}">
    <img src="${icon(g)}" width="360" height="360" alt="" loading="lazy" decoding="async">
    <span class="card__name">${esc(g.name)}</span>
    <span class="card__meta">${g.status === 'verified' ? esc(g.provider.replace(/\s*\(.*\)/, '')) : ''}</span>
    <span class="card__action">Game info</span>
  </a>
  ${compareButton(g)}
</li>`;

const readContent = (file) => JSON.parse(readFileSync(new URL(`../src/content/${file}`, import.meta.url), 'utf8'));

// Banner artwork from src/content/banners.json: wide art on desktop, tall art on phones.
const slides = () => readContent('banners.json').map((b, i) => `<li class="slide">
  <picture>
    <source media="(min-width: 900px)" srcset="/assets/banners/${esc(b.image)}-desktop.webp" width="1920" height="640">
    <img class="slide__image" src="/assets/banners/${esc(b.image)}-mobile.webp" width="1080" height="1350" alt="" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}>
  </picture>
</li>`).join('\n');

// Hero wording and app strip from src/content/hero.json. Empty values are left out.
// The download button links to `downloadUrl` (https only); empty keeps it disabled.
function heroContent() {
  const h = readContent('hero.json');
  if (h.downloadUrl && !/^https:\/\/\S+$/.test(h.downloadUrl)) throw new Error('downloadUrl in src/content/hero.json must be an https address');
  const inner = `${h.ribbon ? `<span class="download__ribbon" aria-hidden="true">${esc(h.ribbon)}</span>` : ''}
    <svg class="download__android" aria-hidden="true"><use href="#i-android"/></svg>Download Android App`;
  const facts = [h.rating && `${esc(h.rating)} Rating`, h.downloads && `${esc(h.downloads)} Downloads`].filter(Boolean);
  return `<div class="hero-copy">
  <h1>${h.headline.map((line) => `<span>${esc(line)}</span>`).join(' ')}</h1>
  <p class="hero-copy__lead">${esc(h.description)}</p>
  ${h.downloadUrl
    ? `<a class="download" href="${esc(h.downloadUrl)}" rel="noopener">
    ${inner}
  </a>`
    : `<button type="button" class="download" disabled aria-describedby="download-state">
    ${inner}
  </button>
  <span class="visually-hidden" id="download-state">Download is not available yet</span>`}
  ${h.announcement ? `<p class="hero-copy__news"><svg aria-hidden="true"><use href="#i-fire"/></svg>${esc(h.announcement)}</p>` : ''}
  <div class="appstrip">
    <img src="/assets/brand/logo-mark.webp" width="40" height="40" alt="SpinDost logo">
    <p class="appstrip__name"><strong>${esc(h.appName)}</strong>${facts.length ? `<span>${facts.join('<i></i>')}</span>` : ''}</p>
    ${h.availableOn ? `<p class="appstrip__os">${esc(h.availabilityLabel || 'Available on')}<svg role="img" aria-label="${esc(h.availableOn)}"><use href="#i-android"/></svg></p>` : ''}
  </div>
</div>`;
}

const stats = () => [
  [listed().length, 'game pages'],
  [verified().length, 'with sourced details'],
  [studios(), 'studios covered'],
].map(([value, label]) => `<div><dd>${value}</dd><dt>${label}</dt></div>`).join('');

const categoryTiles = () => categories.map(([id, name]) => {
  const games = verified().filter((g) => categoryOf(g) === id);
  if (!games.length) return '';
  const art = games.slice(0, 3).map((g) => `<img src="/assets/games/thumb/${esc(g.slug.toLowerCase())}.webp" width="176" height="176" alt="" loading="lazy">`).join('');
  return `<li><a class="category" href="/games/#${id}"><span class="category__art">${art}</span><span class="category__name">${name}</span><span class="category__count">${games.length} guides</span></a></li>`;
}).join('');

function catalogue() {
  const groups = categories.map(([id, name]) => [id, name, verified().filter((g) => categoryOf(g) === id)]);
  groups.push(['more', 'More games', listed().filter((g) => g.status !== 'verified')]);
  const shown = groups.filter(([, , games]) => games.length);
  const jump = shown.map(([id, name, games]) => `<li><a href="#${id}">${name} <span>${games.length}</span></a></li>`).join('');
  return `<nav class="wrap jump" aria-label="Game categories"><ul>${jump}</ul></nav>
${shown.map(([id, name, games]) => `<section class="wrap catalogue" id="${id}" aria-labelledby="${id}-title"><h2 id="${id}-title">${name}</h2><ul class="cards">${games.map(card).join('')}</ul></section>`).join('\n')}`;
}

// RTP carousel: figures are read from each verified guide's facts, never typed here. Guides without a
// percentage are left out. Order follows the guides, not the size of the figure.
function rtpRows() {
  const items = verified().flatMap((g) => {
    const [label, value] = (g.facts ?? []).find(([key]) => /^RTP\b/.test(key)) ?? [];
    const match = value?.match(/^\d+(?:\.\d+)?%(?: (?:to|or) \d+(?:\.\d+)?%)?/);
    if (!match) return [];
    const note = [label.match(/\((.*)\)/)?.[1], value.slice(match[0].length).replace(/^[,;]\s*/, '').trim()].filter(Boolean).join(' · ');
    return [{ g, figure: match[0], note: note || 'listed in guide sources' }];
  });
  const item = ({ g, figure, note }, copy) => `<li class="rtp-card"${copy ? ' aria-hidden="true"' : ''}><a href="/${esc(g.slug)}"${copy ? ' tabindex="-1"' : ''}>
    <img src="/assets/games/thumb/${esc(g.slug.toLowerCase())}.webp" width="176" height="176" alt="" loading="lazy" decoding="async">
    <span class="rtp-card__game"><strong>${esc(g.name)}</strong><span>${esc(g.provider.replace(/\s*\(.*\)/, ''))}</span></span>
    <span class="rtp-card__figure${figure.includes(' ') ? ' rtp-card__figure--range' : ''}"><span>RTP </span><b>${esc(figure)}</b></span>
    <span class="rtp-card__note">${esc(note)}</span>
  </a>${compareButton(g, copy)}</li>`;
  const half = Math.ceil(items.length / 2);
  // Each row is written twice so the loop has no gap; the copy is hidden from keyboards and screen readers.
  return [items.slice(0, half), items.slice(half)].map((row, i) =>
    `<div class="rtp__row" style="--count:${row.length}"><ul class="rtp__track" aria-label="Published RTP, row ${i + 1}">${row.map((x) => item(x, false)).join('')}${row.map((x) => item(x, true)).join('')}</ul></div>`).join('\n');
}

// Social bar. An icon becomes a link once its https address is filled in src/content/social.json.
function social() {
  const items = JSON.parse(readFileSync(new URL('../src/content/social.json', import.meta.url), 'utf8')).map((s) => {
    const icon = `<img src="/assets/social/${esc(s.id)}.webp" width="96" height="96" alt="${esc(s.label)}">`;
    return /^https:\/\//.test(s.url)
      ? `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${icon}</a></li>`
      : `<li><span title="${esc(s.label)}: link coming soon">${icon}</span></li>`;
  }).join('');
  return `<aside class="social" aria-label="Social media"><ul>${items}</ul></aside>`;
}

// New games carousel from src/content/new-games.json. A card links only when it has a page to open.
function posters() {
  return JSON.parse(readFileSync(new URL('../src/content/new-games.json', import.meta.url), 'utf8')).map((g) => {
    const art = `<img src="/assets/new-games/${esc(g.image)}.webp" width="600" height="880" alt="${esc(g.name)}" loading="lazy" decoding="async">`;
    // Two layers cut to the card's own outline carry the travelling gold and purple light.
    const light = '<span class="poster__light poster__light--glow" aria-hidden="true"></span><span class="poster__light" aria-hidden="true"></span>';
    return `<li class="poster" style="--art:url('/assets/new-games/${esc(g.image)}.webp')">${light}${/^\/[A-Za-z0-9-]+\/?$/.test(g.url) ? `<a href="${esc(g.url)}">${art}</a>` : art}</li>`;
  }).join('');
}

export const renderBlocks = (html) => renderFaqs(html)
  .replace('<!-- posters -->', () => posters())
  .replace('<!-- social -->', () => social())
  .replace('<!-- slides -->', () => slides())
  .replace('<!-- hero-content -->', () => heroContent())
  .replace('<!-- stats -->', () => stats())
  .replace('<!-- mystery-wheel -->', () => mysteryWheel())
  .replace('<!-- rtp-rows -->', () => rtpRows())
  .replace('<!-- categories -->', () => categoryTiles())
  .replace('<!-- catalogue -->', () => catalogue());

