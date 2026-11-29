// Turns src/content/game-pages/<Slug>.json into pages served at /<Slug>.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const contentDir = resolve(root, 'src/content/game-pages');
const shellDir = resolve(root, 'pages/guides');
export const researchedOn = '2026-11-28';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Stable anchor for a guide section, used by the Dost Discovery cards ("Why is there more than one RTP?" → why-is-there-more-than-one-rtp).
export const sectionId = (heading) => heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : '');

export function readGamePages() {
  if (!existsSync(contentDir)) return [];
  return readdirSync(contentDir).filter((f) => f.endsWith('.json')).sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
    .map((f) => ({ ...JSON.parse(readFileSync(resolve(contentDir, f), 'utf8')), slug: f.slice(0, -5) }));
}

export const pageEntries = () => Object.fromEntries(readGamePages().map((g) => [`pages/guides/${g.slug}.html`, {
  path: `/${g.slug}`,
  title: g.title,
  description: g.description,
  crumbs: [['Games', '/games/'], [g.name, `/${g.slug}`]],
  // Unidentified games and duplicates stay out of search and the sitemap.
  sitemap: g.status === 'verified' && !g.duplicateOf,
  // A duplicate points search engines at its primary page.
  canonical: g.duplicateOf ? `/${g.duplicateOf}` : undefined,
  game: g.slug,
}]));

// Vite needs a real HTML file per page; these shells are generated and not committed.
export function writeShells() {
  rmSync(shellDir, { recursive: true, force: true });
  mkdirSync(shellDir, { recursive: true });
  for (const g of readGamePages()) {
    writeFileSync(resolve(shellDir, `${g.slug}.html`), `<!doctype html>
<html lang="en">
  <head>
    <!-- head -->
  </head>
  <body>
    <!-- include:header -->
    <main id="main" class="game-page">
      <!-- game-page -->
    </main>
    <!-- include:footer -->
  </body>
</html>
`);
  }
}

export function structuredData(slug, origin) {
  const g = readGamePages().find((x) => x.slug === slug);
  if (!g || g.status !== 'verified' || g.duplicateOf) return [];
  const url = `${origin}/${g.slug}`;
  // Provider strings may carry a note such as "(also listed as ...)"; only the leading name is the organisation.
  const provider = g.provider?.replace(/\s*\(.*\)\s*$/, '');
  const creator = provider && { '@type': 'Organization', name: provider, ...(safeUrl(g.providerUrl) && { url: g.providerUrl }) };
  // The page's fact table says whether the company is the developer or the publisher.
  const role = g.facts?.some(([label]) => label === 'Publisher') ? 'publisher' : 'author';
  // No ratings, offers or download properties: none are known.
  return [
    {
      '@type': 'VideoGame', '@id': `${url}#game`, name: g.name, description: g.answer, url,
      image: `${origin}/assets/games/${g.slug.toLowerCase()}.webp`,
      mainEntityOfPage: { '@id': `${url}#webpage` },
      ...(creator && { [role]: creator }),
      ...(g.category && { genre: g.category }),
      ...(/^\d{4}(-\d{2}-\d{2})?$/.test(g.released ?? '') && { datePublished: g.released }),
    },
    { '@type': 'FAQPage', '@id': `${url}#faq`, isPartOf: { '@id': `${url}#webpage` }, mainEntity: g.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ];
}

export function webPageExtras(slug, origin) {
  const g = readGamePages().find((x) => x.slug === slug);
  if (!g || g.status !== 'verified' || g.duplicateOf) return {};
  const url = `${origin}/${g.slug}`;
  return {
    dateModified: researchedOn, mainEntity: { '@id': `${url}#game` },
    citation: (g.sources ?? []).filter((x) => safeUrl(x.url)).map((x) => ({ '@type': 'CreativeWork', name: x.title, url: x.url })),
  };
}

function related(all, game) {
  const others = all.filter((g) => g.slug !== game.slug && g.status === 'verified' && !g.duplicateOf);
  const rank = (g) => (g.provider && g.provider === game.provider ? 2 : 0) + (g.category && g.category === game.category ? 1 : 0);
  // Rotate by position first so links are spread across the whole set.
  const start = all.findIndex((g) => g.slug === game.slug) % Math.max(others.length, 1);
  return [...others.slice(start), ...others.slice(0, start)].sort((a, b) => rank(b) - rank(a)).slice(0, 4);
}

const steps = (g) => g.steps?.length ? `<ol class="game-steps">${g.steps.map((x) => `<li><strong>${esc(x.title)}</strong><span>${esc(x.text)}</span></li>`).join('')}</ol>` : '';

// A drawing of the sourced reel layout, never of the game's own screen.
const grid = (g) => {
  const { reels, rows } = g.layout ?? {};
  if (!Number.isInteger(reels) || !Number.isInteger(rows) || reels < 1 || reels > 8 || rows < 1 || rows > 8) return '';
  return `<figure class="game-grid"><div style="--reels:${reels}" aria-hidden="true">${'<i></i>'.repeat(reels * rows)}</div><figcaption>${reels} reels by ${rows} rows</figcaption></figure>`;
};

const terms = (g) => g.terms?.length ? `<dl class="game-terms">${g.terms.map((t) => `<div><dt>${esc(t.term)}</dt><dd>${esc(t.meaning)}</dd></div>`).join('')}</dl>` : '';

export function renderGamePage(slug) {
  const all = readGamePages();
  const index = all.findIndex((x) => x.slug === slug);
  const g = all[index];
  const icon = slug.toLowerCase();
  const accents = JSON.parse(readFileSync(resolve(root, 'src/content/game-accents.json'), 'utf8'));
  // The composition follows what the page has to show.
  const layout = g.steps?.length ? 'story' : g.layout ? 'board' : ['dossier', 'spread'][index % 2];
  const facts = g.facts?.length ? `<dl class="game-facts">${g.facts.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>` : '';
  const sections = g.sections.map((x) => `<section class="game-section" id="${sectionId(x.heading)}"><h2>${esc(x.heading)}</h2>${(x.paragraphs ?? []).map((p) => `<p>${esc(p)}</p>`).join('')}${x.list?.length ? `<ul>${x.list.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}</section>`);
  // Visual blocks sit at different depths depending on the layout.
  const extras = [steps(g), grid(g), terms(g)].filter(Boolean);
  extras.forEach((block, i) => sections.splice(Math.min(sections.length, (layout === 'board' ? 0 : 1) + i * 2), 0, block));
  const faqs = g.faqs.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const sources = (g.sources ?? []).filter((x) => safeUrl(x.url)).map((x) => `<li><a href="${esc(x.url)}" rel="noopener nofollow">${esc(x.title)}</a></li>`).join('');
  const list = related(all, g);
  const links = list.map((r) => `<li><a href="/${esc(r.slug)}"><img src="/assets/games/thumb/${esc(r.slug.toLowerCase())}.webp" width="176" height="176" alt="" loading="lazy"><span>${esc(r.name)}</span></a></li>`).join('');
  const shared = list.length && list.every((r) => r.category === g.category) && g.category;
  return `<div class="game-page__inner game--${layout}" style="--hue:${Number(accents[icon]) || 150}">
      <header class="game-hero">
        <!-- breadcrumb -->
        <div class="wrap game-hero__grid">
          <img class="game-hero__art" src="/assets/games/${esc(icon)}.webp" width="360" height="360" alt="${esc(g.name)} icon artwork" fetchpriority="high">
          <div class="game-hero__copy">
            <h1>${esc(g.name)}</h1>
            <p class="game-answer">${esc(g.answer)}</p>
            <a class="button button--gold" href="/">Visit home</a>
          </div>
        </div>
      </header>
      <div class="wrap game-body">
        ${facts}
        <article class="game-article">
          ${sections.join('\n          ')}
          <section class="game-section"><h2>${esc(g.name)}: quick answers</h2><div class="faq-list">${faqs}</div></section>
          ${sources ? `<section class="game-section game-sources"><h2>Sources</h2><ul>${sources}</ul></section>` : ''}
          <p class="game-note">Researched on <time datetime="${researchedOn}">28 November 2026</time>. This page is information only and does not mean SpinDost is affiliated with the developer. Names and trademarks belong to their owners. Real-money versions of any game are for adults only.</p>
        </article>
      </div>
      ${links ? `<nav class="wrap game-related" aria-label="Related game guides"><h2>${shared ? `More ${esc(shared.toLowerCase())} guides` : `Read next after ${esc(g.name)}`}</h2><ul>${links}</ul></nav>` : ''}
      </div>`;
}
