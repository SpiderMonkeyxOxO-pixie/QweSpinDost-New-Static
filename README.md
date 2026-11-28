# SpinDost Web 2.0 (static prototype)

Needs Node 20.19+ or 22.12+ and Google Chrome (for tests).

```
npm install
npm run dev
```

Open http://127.0.0.1:5173.

| Page | Address |
|---|---|
| Homepage | `/` |
| Standard page | `/about/` |
| Blog archive | `/blog/` |
| Article | `/blog/sample-article/` |
| Category | `/blog/category/sample/` |
| Search | `/search/` (layout only, no search service) |
| FAQ | `/faq/` |
| Contact | `/contact/` (no form; nothing is submitted) |
| 404 | any unknown address |

## SEO behaviour
Titles, descriptions, canonical, Open Graph and JSON-LD come from `src/content/site.json`. `npm run build` writes `sitemap.xml` and `robots.txt`. Everything is `noindex` and disallowed unless built with `SITE_INDEXABLE=true`. Confirm `productionOrigin` before any release.

## WordPress mapping (later)
`src/components/header|footer` → `header.php` / `footer.php`; other components → template parts; page shells → `front-page`, `page`, `home`, `single`, `category`, `search`, `404`; `tokens.css` → `theme.json`; `site.json` metadata → CMS fields or an SEO plugin.

## Before release
- Replace all `pending` content and placeholder artwork (see `docs/`).
- Set the Content-Security-Policy and other security headers on the server; the prototype only has a meta CSP.
- Run Lighthouse and a security scan on the hosted build.
