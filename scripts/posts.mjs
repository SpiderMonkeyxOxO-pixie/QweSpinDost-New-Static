// News and blog: src/content/posts.json drives the homepage section, the blog page and one page per post.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const blogDir = resolve(root, 'pages/blog');
const marker = '<!-- generated from src/content/posts.json -->';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Newest first. Posts without a date keep their order in the file.
export const readPosts = () => JSON.parse(readFileSync(resolve(root, 'src/content/posts.json'), 'utf8'))
  .filter((p) => /^[a-z0-9-]+$/.test(p.slug))
  .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

const dateLabel = (date) => (/^\d{4}-\d{2}-\d{2}$/.test(date) ? date.split('-').reverse().join(' / ') : '');
const dateTag = (p) => (dateLabel(p.date)
  ? `<time datetime="${p.date}">${dateLabel(p.date)}</time>`
  : '<span class="pending">Date to be added</span>');

export const postEntries = () => Object.fromEntries(readPosts().map((p) => [`pages/blog/${p.slug}/index.html`, {
  path: `/blog/${p.slug}/`,
  title: `${p.title} | SpinDost Blogs`,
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

export function postData(slug, origin) {
  const p = readPosts().find((x) => x.slug === slug);
  if (!p || p.placeholder) return [];
  return [{ '@type': 'BlogPosting', headline: p.title, image: origin + p.image, ...(dateLabel(p.date) && { datePublished: p.date }), mainEntityOfPage: `${origin}/blog/${p.slug}/` }];
}

const card = (p) => `<li class="news-card">
  <img src="${esc(p.image)}" width="1200" height="690" alt="" loading="lazy" decoding="async">
  <div class="news-card__body">
    <p class="news-card__meta"><span class="news-card__tag">${esc(p.category)}</span>${dateTag(p)}</p>
    <h3><a href="/blog/${p.slug}/">${esc(p.title)}</a></h3>
  </div>
</li>`;

function article(slug) {
  const p = readPosts().find((x) => x.slug === slug);
  const body = p.body?.length ? p.body.map((t) => `<p>${esc(t)}</p>`).join('') : '<p><span class="pending">Article text to be added</span></p>';
  return `<div class="page-hero">
        <!-- breadcrumb -->
        <h1 class="wrap">${esc(p.title)}</h1>
      </div>
      <article class="wrap prose">
        <p class="news-card__meta"><span class="news-card__tag">${esc(p.category)}</span>${dateTag(p)}</p>
        <img class="post-cover" src="${esc(p.image)}" width="1200" height="690" alt="">
        ${body}
        <p><a class="text-link" href="/blog/">Back to all blogs<svg aria-hidden="true"><use href="#i-arrow"/></svg></a></p>
      </article>`;
}

export const renderPosts = (html, page) => (page.post ? html.replace('<!-- post -->', () => article(page.post)) : html)
  .replace('<!-- posts-latest -->', () => readPosts().slice(0, 3).map(card).join(''))
  .replace('<!-- posts-all -->', () => readPosts().map(card).join(''));
