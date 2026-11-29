// Learn articles: src/content/learn.json → /learn/ and /learn/<slug>/. Each article only restates facts from
// verified game guides; its examples link to those guide sections and its sources are the guides' own.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { readGamePages, sectionId } from './game-pages.mjs';

const root = resolve(import.meta.dirname, '..');
const shellDir = resolve(root, 'pages/learn');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const longDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// Articles with their examples and sources resolved. Anything that does not resolve stops the build.
export function readLearn() {
  const { articles } = JSON.parse(readFileSync(resolve(root, 'src/content/learn.json'), 'utf8'));
  const guides = new Map(readGamePages().filter((g) => g.status === 'verified' && !g.duplicateOf).map((g) => [g.slug, g]));
  return articles.map((a) => {
    if (!/^[a-z0-9-]+$/.test(a.slug)) throw new Error(`learn.json: bad slug ${a.slug}`);
    const examples = a.examples.map((ref) => {
      const [slug, anchor] = ref.split('#');
      const section = guides.get(slug)?.sections.find((s) => sectionId(s.heading) === anchor);
      if (!section) throw new Error(`learn.json: ${a.slug} example ${ref} is not a verified guide section`);
      return { url: `/${slug}#${anchor}`, label: `${guides.get(slug).name}: ${section.heading}` };
    });
    const sources = [...new Set(a.sources)].map((ref) => {
      const [slug, n] = ref.split(':');
      const s = guides.get(slug)?.sources?.[Number(n) - 1];
      if (!s || !/^https:\/\//.test(s.url)) throw new Error(`learn.json: ${a.slug} source ${ref} does not exist`);
      return s;
    });
    return { ...a, examples, sources, published: a.status === 'published' };
  });
}

export const learnEntries = () => {
  const list = readLearn();
  return {
    'pages/learn/index.html': {
      path: '/learn/', title: 'Learn: reading game figures and sources | SpinDost',
      description: 'Short guides on what RTP means, why figures differ, how to identify a game and how to read the sources behind each number.',
      crumbs: [['Learn', '/learn/']], sitemap: list.some((a) => a.published),
    },
    ...Object.fromEntries(list.map((a) => [`pages/learn/${a.slug}/index.html`, {
      path: `/learn/${a.slug}/`, title: a.seoTitle || `${a.title} | SpinDost Learn`, description: a.description,
      crumbs: [['Learn', '/learn/'], [a.title, `/learn/${a.slug}/`]],
      // Drafts stay out of search and the sitemap until the owner approves them.
      sitemap: a.published,
      learn: a.slug,
    }])),
  };
};

// Vite needs a real HTML file per page; these shells are generated and not committed.
export function writeLearnShells() {
  rmSync(shellDir, { recursive: true, force: true });
  const shell = `<!doctype html>
<html lang="en">
  <head>
    <!-- head -->
  </head>
  <body>
    <!-- include:header -->
    <main id="main" class="page">
      <!-- learn -->
      <!-- include:support -->
    </main>
    <!-- include:footer -->
  </body>
</html>
`;
  mkdirSync(shellDir, { recursive: true });
  writeFileSync(resolve(shellDir, 'index.html'), shell);
  for (const a of readLearn()) {
    mkdirSync(resolve(shellDir, a.slug), { recursive: true });
    writeFileSync(resolve(shellDir, a.slug, 'index.html'), shell);
  }
}

const draftNote = '<p class="learn-draft">Draft for review: this article has not been approved for publication yet.</p>';

function article(a) {
  return `<div class="page-hero">
        <!-- breadcrumb -->
        <h1 class="wrap">${esc(a.title)}</h1>
      </div>
      <article class="wrap prose learn">
        <p class="learn__topic">${esc(a.topic)}</p>
        ${a.published ? '' : draftNote}
        <p class="learn__summary">${esc(a.summary)}</p>
        ${a.sections.map((s) => `<h2>${esc(s.heading)}</h2>${s.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}`).join('\n        ')}
        <h2>Read the examples in full</h2>
        <ul class="learn__examples">${a.examples.map((e) => `<li><a href="${esc(e.url)}">${esc(e.label)}</a></li>`).join('')}</ul>
        <h2>Sources</h2>
        <ul class="learn__sources">${a.sources.map((s) => `<li><a href="${esc(s.url)}" rel="noopener nofollow">${esc(s.title)}</a></li>`).join('')}</ul>
        <p class="learn__note">Updated <time datetime="${esc(a.updatedAt)}">${esc(longDate(a.updatedAt))}</time>. Every fact here comes from the linked game guides and their sources. Information only: figures are not live, can differ between operators and do not predict results. Real-money games are for adults only.</p>
        <p><a class="text-link" href="/learn/">All learn articles<svg aria-hidden="true"><use href="#i-arrow"/></svg></a></p>
      </article>`;
}

function index(list) {
  const topics = [...new Set(list.map((a) => a.topic))];
  return `<div class="page-hero">
        <!-- breadcrumb -->
        <h1 class="wrap">Learn</h1>
      </div>
      <div class="wrap prose learn">
        <p class="learn__summary">Short guides to reading game figures: what RTP means, why numbers differ between sources, how to tell games apart and how to check where a figure came from.</p>
        ${topics.map((t) => `<h2>${esc(t)}</h2><ul class="learn__list">${list.filter((a) => a.topic === t).map((a) => `<li><a href="/learn/${a.slug}/">${esc(a.title)}</a>${a.published ? '' : ' <span class="learn__badge">Draft</span>'}<p>${esc(a.description)}</p></li>`).join('')}</ul>`).join('\n        ')}
      </div>`;
}

export const renderLearn = (html, page) => {
  if (!html.includes('<!-- learn -->')) return html;
  const list = readLearn();
  return html.replace('<!-- learn -->', () => (page.learn ? article(list.find((a) => a.slug === page.learn)) : index(list)));
};
