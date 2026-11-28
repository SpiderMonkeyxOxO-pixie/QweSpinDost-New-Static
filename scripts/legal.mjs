// Policy pages from src/content/legal.json, one shell per page in pages/<slug>/.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const read = () => JSON.parse(readFileSync(resolve(root, 'src/content/legal.json'), 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const mail = (html) => html.replace(/[a-z0-9._-]+@[a-z0-9-]+\.com/gi, (m) => `<a href="mailto:${m}">${m}</a>`);
const text = (s) => mail(esc(s));

export const legalEntries = () => Object.fromEntries(read().pages.map((p) => [`pages/${p.slug}/index.html`, {
  path: `/${p.slug}/`, title: p.title, description: p.description, crumbs: [[p.label, `/${p.slug}/`]], legal: p.slug,
}]));

export function writeLegalShells() {
  for (const p of read().pages) {
    mkdirSync(resolve(root, 'pages', p.slug), { recursive: true });
    writeFileSync(resolve(root, 'pages', p.slug, 'index.html'), `<!doctype html>
<html lang="en">
  <!-- generated from src/content/legal.json -->
  <head>
    <!-- head -->
  </head>
  <body>
    <!-- include:header -->
    <main id="main" class="page">
      <!-- legal -->
    </main>
    <!-- include:footer -->
  </body>
</html>
`);
  }
}

export function renderLegal(html, page) {
  if (!page.legal) return html;
  const data = read();
  const p = data.pages.find((x) => x.slug === page.legal);
  const date = new Date(`${data.effective}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const sections = p.sections.map(([heading, paragraphs, list]) => `<h2>${esc(heading)}</h2>${paragraphs.map((t) => `<p>${text(t)}</p>`).join('')}${list ? `<ul>${list.map((t) => `<li>${text(t)}</li>`).join('')}</ul>` : ''}`).join('\n');
  const others = data.pages.filter((x) => x.slug !== p.slug).map((x) => `<a href="/${x.slug}/">${esc(x.label)}</a>`).join(', ');
  return html.replace('<!-- legal -->', () => `<div class="page-hero">
        <!-- breadcrumb -->
        <h1 class="wrap">${esc(p.label)}</h1>
      </div>
      <article class="wrap legal">
        <p class="game-note">Effective <time datetime="${data.effective}">${date}</time></p>
        <p class="about-answer">${text(p.intro)}</p>
        ${sections}
        ${p.missing ? `<h2>Details to be added</h2><p><span class="pending">${esc(p.missing)}</span></p>` : ''}
        <p class="legal__more">See also: ${others}.</p>
      </article>`);
}
