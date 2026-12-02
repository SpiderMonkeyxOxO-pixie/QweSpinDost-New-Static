import { readFileSync, existsSync, renameSync, mkdirSync, rmSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, dirname, join, relative } from 'node:path';
import { defineConfig } from 'vite';
import { heroPreload, holdLazyImages, renderBlocks } from './scripts/home.mjs';
import { renderAbout, aboutSchema, faqSchema, contactSchema } from './scripts/about.mjs';
import { legalEntries, writeLegalShells, renderLegal } from './scripts/legal.mjs';
import { postEntries, writePostShells, postData, blogData, renderPosts, readPosts } from './scripts/posts.mjs';
import { readGamePages, pageEntries, writeShells, renderGamePage, structuredData, webPageExtras } from './scripts/game-pages.mjs';
import { writeData } from './scripts/compare.mjs';
import { learnEntries, writeLearnShells, renderLearn } from './scripts/learn.mjs';

const root = import.meta.dirname;
const readSite = () => {
  const site = JSON.parse(readFileSync(resolve(root, 'src/content/site.json'), 'utf8'));
  return { ...site, pages: { ...site.pages, ...pageEntries(), ...postEntries(), ...legalEntries(), ...learnEntries() } };
};
writeShells();
writePostShells();
writeLegalShells();
writeLearnShells();

// Every page is index,follow (owner decision, 2026-11-29). SITE_INDEXABLE=false turns it off for a build;
// demo builds stay noindex because they carry the simulated agent dashboard with sample names.
let indexable = process.env.SITE_INDEXABLE !== 'false';
// `npm run build:demo` adds the simulated agent dashboard, for the owner's own review deploys only.
let demo = false;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jsonLd = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

function head(site, page, isBuild) {
  const url = site.productionOrigin + (page.canonical ?? page.path);
  // Node ids follow the page's own address, so a duplicate never reuses its primary page's ids.
  const self = site.productionOrigin + page.path;
  // The catalogue lists every verified, indexable guide.
  const guides = page.path === '/games/' ? listedGuides() : [];
  const graph = [
    { '@type': 'WebSite', '@id': `${site.productionOrigin}/#website`, name: site.name, alternateName: site.alternateName, url: `${site.productionOrigin}/` },
    { '@type': 'WebPage', '@id': `${self}#webpage`, name: page.title, description: page.description, url, isPartOf: { '@id': `${site.productionOrigin}/#website` }, ...(page.crumbs.length && { breadcrumb: { '@id': `${self}#breadcrumb` } }), ...(guides.length && { mainEntity: { '@id': `${self}#guides` } }), ...(page.game && webPageExtras(page.game, site.productionOrigin)) },
  ];
  if (page.path === '/about/') {
    const about = aboutSchema(site.productionOrigin);
    Object.assign(graph.find((n) => n['@type'] === 'WebPage'), about.page);
    graph.push(...about.graph);
  }
  if (page.path === '/faq/') graph.push(faqSchema(site.productionOrigin));
  if (page.path === '/contact/') {
    graph.find((n) => n['@type'] === 'WebPage')['@type'] = 'ContactPage';
    graph.push(contactSchema(site.productionOrigin));
  }
  if (page.game) graph.push(...structuredData(page.game, site.productionOrigin));
  if (page.post) graph.push(...postData(page.post, site.productionOrigin));
  if (page.path === '/blog/') graph.push(...blogData(site.productionOrigin));
  if (guides.length) {
    graph.push({
      '@type': 'ItemList', '@id': `${self}#guides`, name: 'Game guides',
      itemListElement: guides.map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.name, url: `${site.productionOrigin}/${g.page}` })),
    });
  }
  if (page.crumbs.length) {
    graph.push({
      '@type': 'BreadcrumbList', '@id': `${self}#breadcrumb`,
      itemListElement: [['Home', '/'], ...page.crumbs].map(([name, path], i) => ({
        '@type': 'ListItem', position: i + 1, name, item: site.productionOrigin + path,
      })),
    });
  }
  // Google Tag Manager (owner decision, 2026-11-30): normal builds only, never dev or demo review deploys.
  const gtm = isBuild && !demo && site.gtmId;
  const g = 'https://www.googletagmanager.com https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com';
  const csp = gtm
    ? `default-src 'self'; script-src 'self' https://www.googletagmanager.com; style-src-attr 'unsafe-inline'; img-src 'self' data: ${g}; connect-src 'self' ${g}; object-src 'none'; base-uri 'self'; form-action 'self'`
    : "default-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'";
  return [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    // CSP is added to builds only; the dev server needs inline styles and a websocket.
    isBuild ? `<meta http-equiv="Content-Security-Policy" content="${csp}">` : '',
    // The first hero slide is the homepage's largest paint; start it before the stylesheets and scripts.
    page.path === '/' ? heroPreload() : '',
    // gtm-init.js sets up the data layer and starts GTM once the hero has painted (see that file).
    gtm ? `<script async src="/gtm-init.js" data-gtm-id="${esc(site.gtmId)}"></script>` : '',
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.description)}">`,
    `<meta name="robots" content="${indexable ? 'index,follow' : 'noindex,nofollow'}">`,
    '<meta name="referrer" content="strict-origin-when-cross-origin">',
    '<meta name="theme-color" content="#04382a">',
    page.path === '/404.html' ? '' : `<link rel="canonical" href="${url}">`,
    '<meta property="og:type" content="website">',
    `<meta property="og:site_name" content="${esc(site.name)}">`,
    `<meta property="og:locale" content="${site.locale}">`,
    `<meta property="og:title" content="${esc(page.title)}">`,
    `<meta property="og:description" content="${esc(page.description)}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${site.productionOrigin}${site.ogImage}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<link rel="icon" href="/assets/icons/favicon.png" type="image/png" sizes="64x64">',
    '<link rel="apple-touch-icon" href="/assets/icons/apple-touch-icon.png">',
    '<link rel="preload" href="/assets/fonts/instrument-sans-400.woff2" as="font" type="font/woff2" crossorigin>',
    '<link rel="stylesheet" href="/src/css/tokens.css">',
    '<link rel="stylesheet" href="/src/css/base.css">',
    '<link rel="stylesheet" href="/src/css/layout.css">',
    '<link rel="stylesheet" href="/src/css/components.css">',
    page.path === '/' ? '<link rel="stylesheet" href="/src/css/mystery-wheel.css">' : '',
    // Pages with game cards that can be compared.
    page.path === '/' || page.path === '/games/' ? '<link rel="stylesheet" href="/src/css/compare.css">' : '',
    // The simulated agent dashboard is for local design review. It must never be added to a build.
    (!isBuild || demo) && page.path === '/' ? '<script type="module" src="/src/sim/agent-simulation.js"></script>' : '',
    jsonLd({ '@context': 'https://schema.org', '@graph': graph }),
  ].filter(Boolean).join('\n    ');
}

const navLinks = (site, page) => site.nav
  .map((n) => `<li><a href="${n.href}"${n.href === page.path ? ' aria-current="page"' : ''}>${esc(n.label)}</a></li>`)
  .join('');

function breadcrumb(page) {
  if (!page.crumbs.length) return '';
  const items = [['Home', '/'], ...page.crumbs];
  return `<nav class="crumbs wrap" aria-label="Breadcrumb"><ol>${items.map(([name, path], i) =>
    i === items.length - 1 ? `<li aria-current="page">${esc(name)}</li>` : `<li><a href="${path}">${esc(name)}</a></li>`).join('')}</ol></nav>`;
}

const readGames = () => JSON.parse(readFileSync(resolve(root, 'src/content/games.json'), 'utf8'));

const listedGuides = () => readGamePages().filter((g) => g.status === 'verified' && !g.duplicateOf)
  .map((g) => ({ name: g.name, page: g.slug }));

// <!-- include:name --> pulls in src/components/name.html (a future WordPress template part).
function include(html) {
  return html.replace(/<!--\s*include:([\w-]+)\s*-->/g, (_, name) =>
    include(readFileSync(resolve(root, `src/components/${name}.html`), 'utf8')));
}

// Clean URLs: /about/ is served from pages/about/index.html.
function sourceFor(site, pathname) {
  return Object.entries(site.pages).find(([, p]) => p.path === pathname)?.[0];
}

const wantsMissingPage = (req, base) =>
  req.headers.accept?.includes('text/html') && !existsSync(join(base, req.url.split('?')[0]));

// The static servers force a 200 status, so the 404 page is sent here directly.
function sendNotFound(res, html) {
  res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
  res.end(html);
}

function rewrite(server) {
  server.middlewares.use(async (req, res, next) => {
    const [pathname, query] = req.url.split('?');
    const file = sourceFor(readSite(), pathname);
    if (file && file !== 'index.html') {
      req.url = `/${file}${query ? `?${query}` : ''}`;
    } else if (!file && !pathname.startsWith('/@') && wantsMissingPage(req, root) && !existsSync(join(root, 'public', pathname))) {
      try {
        const source = resolve(root, 'pages/404.html');
        return sendNotFound(res, await server.transformIndexHtml('/pages/404.html', readFileSync(source, 'utf8')));
      } catch (error) {
        return next(error);
      }
    }
    next();
  });
}

function spindost() {
  let isBuild = false;
  let outDir;
  return {
    name: 'spindost-pages',
    configResolved(config) {
      isBuild = config.command === 'build';
      demo = isBuild && config.mode === 'demo';
      // A demo build is never the public, search-indexed site.
      if (demo) indexable = false;
      // Game artwork rights are still unconfirmed: the owner chose to index anyway, so this is a reminder only.
      if (isBuild && indexable && !readGames().rightsConfirmed) {
        console.warn('Note: rightsConfirmed is false in src/content/games.json. Game artwork rights are not yet confirmed.');
      }
      outDir = resolve(config.root, config.build.outDir);
      // Comparison and knowledge-card data. Draft cards are only shown by the dev server and demo builds.
      writeData({ includeDrafts: !isBuild || demo });
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const site = readSite();
        const key = relative(root, ctx.filename).replace(/\\/g, '/');
        const page = site.pages[key];
        if (!page) throw new Error(`No entry for ${key} in src/content/site.json`);
        html = renderLearn(renderLegal(html.replace('<!-- about -->', () => renderAbout()), page), page);
        html = renderPosts(renderBlocks(include(page.game ? html.replace('<!-- game-page -->', () => renderGamePage(page.game)) : html)), page);
        // Homepage: lazy images wait until the hero has been painted (see holdLazyImages in scripts/home.mjs).
        if (page.path === '/') html = holdLazyImages(html);
        return html
          .replaceAll('<!-- head -->', head(site, page, isBuild))
          .replaceAll('<!-- nav-links -->', navLinks(site, page))
          .replaceAll('<!-- breadcrumb -->', breadcrumb(page))
          .replaceAll('<!-- year -->', String(new Date().getFullYear()));
      },
    },
    configureServer(server) {
      rewrite(server);
      server.watcher.add([resolve(root, 'src/components'), resolve(root, 'src/content')]);
      server.watcher.on('change', (f) => {
        if (/src[\\/](components|content)[\\/]/.test(f)) server.ws.send({ type: 'full-reload' });
      });
    },
    closeBundle() {
      if (!isBuild) return;
      const site = readSite();
      // Move dist/pages/* up to the site root so built URLs match the dev server.
      const pagesDir = join(outDir, 'pages');
      const walk = (dir) => readdirSync(dir).flatMap((n) => {
        const f = join(dir, n);
        return statSync(f).isDirectory() ? walk(f) : [f];
      });
      if (existsSync(pagesDir)) {
        for (const file of walk(pagesDir)) {
          const target = join(outDir, relative(pagesDir, file).replace(/^guides[\\/]/, ''));
          mkdirSync(dirname(target), { recursive: true });
          renameSync(file, target);
        }
        rmSync(pagesDir, { recursive: true });
      }
      // Every page except the 404 page and duplicates, whose canonical points at their main page.
      const urls = Object.values(site.pages).filter((p) => p.path !== '/404.html' && !p.canonical)
        .map((p) => `  <url><loc>${site.productionOrigin}${p.path}</loc></url>`).join('\n');
      writeFileSync(join(outDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
      const guides = readGamePages().filter((g) => g.status === 'verified' && !g.duplicateOf)
        .map((g) => `- [${g.name}](${site.productionOrigin}/${g.slug}): ${g.description}`).join('\n');
      const posts = readPosts().filter((p) => !p.placeholder)
        .map((p) => `- [${p.title}](${site.productionOrigin}/blog/${p.slug}/): ${p.excerpt}`).join('\n');
      writeFileSync(join(outDir, 'llms.txt'), `# ${site.name}\n\n> Informational reference pages about individual games, and articles on how games work and how to read their figures. SpinDost (also written Spin Dost) is part of the Yono network and is not connected with Yono SBI or any bank.\n\n## Game guides\n${guides}\n${posts ? `\n## Blog\n${posts}\n` : ''}`);
      writeFileSync(join(outDir, 'robots.txt'), indexable
        ? `User-agent: *\nAllow: /\nSitemap: ${site.productionOrigin}/sitemap.xml\n`
        : 'User-agent: *\nDisallow: /\n');
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const [pathname] = req.url.split('?');
        if (!pathname.includes('.') && pathname !== '/' && existsSync(join(outDir, `${pathname}.html`))) req.url = `${pathname}.html`;
        if (wantsMissingPage(req, outDir)) return sendNotFound(res, readFileSync(join(outDir, '404.html')));
        next();
      });
    },
  };
}

export default defineConfig({
  appType: 'mpa',
  plugins: [spindost()],
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: {
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: Object.keys(readSite().pages).map((p) => resolve(root, p)),
    },
  },
});
