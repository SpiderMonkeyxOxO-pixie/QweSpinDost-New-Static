// Blog: src/content/posts.json drives the homepage section, the blog page (grouped by the pillars in
// src/content/blog-pillars.json) and one page per post.
// A post's body is a list of blocks: a string is a paragraph; { h } a question-style heading; { table } a fact
// table; { faq } quick answers; { links } internal links. Sources are "GuideSlug:position" references to a
// verified game guide's own sources. Question headings and quick answers also become FAQPage markup.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { readGamePages } from './game-pages.mjs';

const root = resolve(import.meta.dirname, '..');
const blogDir = resolve(root, 'pages/blog');
const marker = '<!-- generated from src/content/posts.json -->';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const AUTHOR = 'SpinDost editorial team';

// Newest first. Posts without a date keep their order in the file.
export const readPosts = () => JSON.parse(readFileSync(resolve(root, 'src/content/posts.json'), 'utf8'))
  .filter((p) => /^[a-z0-9-]+$/.test(p.slug))
  .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
export const readPillars = () => JSON.parse(readFileSync(resolve(root, 'src/content/blog-pillars.json'), 'utf8'));

const dateLabel = (date) => (/^\d{4}-\d{2}-\d{2}$/.test(date) ? date.split('-').reverse().join(' / ') : '');
const dateTag = (p) => (dateLabel(p.date)
  ? `<time datetime="${p.date}">${dateLabel(p.date)}</time>`
  : '<span class="pending">Date to be added</span>');

// The supplied cover, or the placeholder until it arrives (marked pending with its inventory id).
const placeholders = ['/assets/blog/placeholder-1.webp', '/assets/blog/placeholder-2.webp', '/assets/blog/placeholder-3.webp'];
function cover(p) {
  const supplied = p.image && existsSync(resolve(root, 'public', p.image.replace(/^\//, '')));
  const index = readPosts().findIndex((x) => x.slug === p.slug);
  return { src: supplied ? p.image : placeholders[Math.max(index, 0) % placeholders.length], supplied };
}

// Sources resolve to a verified guide's own source list; anything that does not resolve stops the build.
function sources(p) {
  const guides = new Map(readGamePages().filter((g) => g.status === 'verified').map((g) => [g.slug, g]));
  return [...new Set(p.sources ?? [])].map((ref) => {
    const [slug, n] = ref.split(':');
    const s = guides.get(slug)?.sources?.[Number(n) - 1];
    if (!s || !/^https:\/\//.test(s.url)) throw new Error(`posts.json: ${p.slug} source ${ref} does not exist`);
    return s;
  });
}

// Question headings with the paragraph that answers them, plus the quick answers.
function questions(p) {
  const out = [];
  (p.body ?? []).forEach((b, i) => {
    if (b?.h?.endsWith('?') && typeof p.body[i + 1] === 'string') out.push({ q: b.h, a: p.body[i + 1] });
    if (b?.faq) out.push(...b.faq);
  });
  return out;
}

export const postEntries = () => Object.fromEntries(readPosts().map((p) => [`pages/blog/${p.slug}/index.html`, {
  path: `/blog/${p.slug}/`,
  title: p.seoTitle || `${p.title} | SpinDost Blogs`,
  description: p.excerpt || 'A SpinDost blog article that has not been published yet.',
  crumbs: [['Blogs', '/blog/'], [p.title, `/blog/${p.slug}/`]],
  // Placeholders stay out of search and the sitemap.
  sitemap: !p.placeholder,
  post: p.slug,
}]));

export function writePostShells() {
  for (const name of existsSync(blogDir) ? readdirSync(blogDir) : []) {
    const file = resolve(blogDir, name, 'index.html');
    if (existsSync(file) && readFileSync(file, 'utf8').includes(marker)) rmSync(resolve(blogDir, name), { recursive: true });
  }
  for (const p of readPosts()) {
    mkdirSync(resolve(blogDir, p.slug), { recursive: true });
    writeFileSync(resolve(blogDir, p.slug, 'index.html'), `<!doctype html>
<html lang="en">
  ${marker}
  <head>
    <!-- head -->
  </head>
  <body>
    <!-- include:header -->
    <main id="main" class="page">
      <!-- post -->
      <!-- include:support -->
    </main>
    <!-- include:footer -->
  </body>
</html>
`);
  }
}

// BlogPosting and FAQPage markup for one post.
export function postData(slug, origin) {
  const p = readPosts().find((x) => x.slug === slug);
  if (!p || p.placeholder) return [];
  const url = `${origin}/blog/${p.slug}/`;
  const org = { '@id': `${origin}/#organization` };
  const qa = questions(p);
  return [
    { '@type': 'Organization', '@id': `${origin}/#organization`, name: 'SpinDost', alternateName: 'Spin Dost', url: `${origin}/`, logo: `${origin}/assets/icons/apple-touch-icon.png` },
    {
      '@type': 'BlogPosting', '@id': `${url}#article`, headline: p.title, description: p.excerpt, url,
      image: origin + cover(p).src, datePublished: p.date, dateModified: p.updated || p.date,
      author: { '@type': 'Organization', name: AUTHOR, parentOrganization: org }, publisher: org,
      mainEntityOfPage: { '@id': `${url}#webpage` }, isPartOf: { '@id': `${origin}/blog/#blog` },
      articleSection: p.category, keywords: (p.keywords ?? []).join(', '), inLanguage: 'en-IN',
      ...(p.about?.length && { about: p.about.map((name) => ({ '@type': 'Thing', name })) }),
      ...(p.sources?.length && { citation: sources(p).map((s) => ({ '@type': 'CreativeWork', name: s.title, url: s.url })) }),
      abstract: p.lead,
    },
    ...(qa.length ? [{ '@type': 'FAQPage', '@id': `${url}#faq`, isPartOf: { '@id': `${url}#webpage` }, mainEntity: qa.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) }] : []),
  ];
}

// Blog page markup: the blog and its posts in order.
export function blogData(origin) {
  return [{
    '@type': 'Blog', '@id': `${origin}/blog/#blog`, name: 'SpinDost Blogs', url: `${origin}/blog/`, inLanguage: 'en-IN',
    blogPost: readPosts().filter((p) => !p.placeholder).map((p) => ({ '@id': `${origin}/blog/${p.slug}/#article` })),
  }];
}

const card = (p) => {
  const c = cover(p);
  return `<li class="news-card">
  <img src="${esc(c.src)}" width="1200" height="690" alt="" loading="lazy" decoding="async">
  <div class="news-card__body">
    <p class="news-card__meta"><span class="news-card__tag">${esc(p.category)}</span>${dateTag(p)}</p>
    <h3><a href="/blog/${p.slug}/">${esc(p.title)}</a></h3>
  </div>
</li>`;
};

function block(b) {
  if (typeof b === 'string') return `<p>${esc(b)}</p>`;
  if (b.h) return `<h2>${esc(b.h)}</h2>`;
  if (b.table) {
    const t = b.table;
    return `<div class="post-table"><table><caption>${esc(t.caption)}</caption><thead><tr>${t.head.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td>${esc(x)}</td>` : `<th scope="row">${esc(x)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  if (b.faq) return `<section class="post-faq" aria-label="Quick answers"><h2>Quick answers</h2><dl>${b.faq.map((x) => `<div><dt>${esc(x.q)}</dt><dd>${esc(x.a)}</dd></div>`).join('')}</dl></section>`;
  if (b.links) {
    // Internal links only. Learn articles are added once they are published.
    const learn = (b.learn ?? []).flatMap((slug) => {
      const all = JSON.parse(readFileSync(resolve(root, 'src/content/learn.json'), 'utf8')).articles;
      const a = all.find((x) => x.slug === slug && x.status === 'published');
      return a ? [[`/learn/${a.slug}/`, `Learn: ${a.title}`]] : [];
    });
    return `<ul class="post-links">${[...b.links, ...learn].map(([href, label]) => {
      if (!href.startsWith('/')) throw new Error(`posts.json: link ${href} must be internal`);
      return `<li><a href="${esc(href)}">${esc(label)}</a></li>`;
    }).join('')}</ul>`;
  }
  throw new Error(`posts.json: unknown block ${JSON.stringify(b)}`);
}

function article(slug) {
  const p = readPosts().find((x) => x.slug === slug);
  const c = cover(p);
  const body = p.body?.length ? p.body.map(block).join('\n        ') : '<p><span class="pending">Article text to be added</span></p>';
  const list = p.sources?.length ? sources(p) : [];
  return `<div class="page-hero">
        <!-- breadcrumb -->
        <h1 class="wrap">${esc(p.title)}</h1>
      </div>
      <article class="wrap prose post">
        <p class="news-card__meta"><span class="news-card__tag">${esc(p.category)}</span>${dateTag(p)}</p>
        ${p.lead ? `<p class="post-lead">${esc(p.lead)}</p>` : ''}
        <figure class="post-cover-figure">
          <img class="post-cover" src="${esc(c.src)}" width="1200" height="690" alt="${c.supplied ? esc(p.imageAlt ?? '') : ''}">
          ${c.supplied ? '' : `<figcaption class="pending">Cover image to be supplied (${esc(p.imageId ?? 'C-21')})</figcaption>`}
        </figure>
        ${body}
        ${list.length ? `<section class="post-sources"><h2>Sources</h2><ul>${list.map((s) => `<li><a href="${esc(s.url)}" rel="noopener nofollow">${esc(s.title)}</a></li>`).join('')}</ul></section>` : ''}
        ${p.placeholder ? '' : `<p class="post-byline">By ${AUTHOR}. Updated <time datetime="${esc(p.updated || p.date)}">${esc(dateLabel(p.updated || p.date))}</time>.</p>`}
        <p><a class="text-link" href="/blog/">Back to all blogs<svg aria-hidden="true"><use href="#i-arrow"/></svg></a></p>
      </article>`;
}

// The blog page, one section per pillar. Posts whose category is not a pillar are listed last.
function byPillar() {
  const posts = readPosts();
  const pillars = readPillars();
  const sections = pillars.map((pl) => [pl, posts.filter((p) => p.category === pl.name)]).filter(([, list]) => list.length);
  const others = posts.filter((p) => !pillars.some((pl) => pl.name === p.category));
  return `${sections.map(([pl, list]) => `<section class="pillar" id="${esc(pl.id)}" aria-labelledby="pillar-${esc(pl.id)}">
          <h2 id="pillar-${esc(pl.id)}">${esc(pl.name)}</h2>
          <p class="pillar__lead">${esc(pl.description)}</p>
          <ul class="news-grid">${list.map(card).join('')}</ul>
        </section>`).join('\n')}${others.length ? `<ul class="news-grid">${others.map(card).join('')}</ul>` : ''}`;
}

export const renderPosts = (html, page) => (page.post ? html.replace('<!-- post -->', () => article(page.post)) : html)
  .replace('<!-- posts-latest -->', () => readPosts().slice(0, 3).map(card).join(''))
  .replace('<!-- posts-all -->', () => readPosts().map(card).join(''))
  .replace('<!-- posts-by-pillar -->', () => byPillar());
