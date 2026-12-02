# SpinDost static website

Mobile-first static brand site (primary viewport 390px). Local prototype; WordPress comes later.

## Commands
- `npm run dev` – http://127.0.0.1:5173
- `npm run build` / `npm run preview` – output in `dist/`
- `npm test` – Playwright, uses installed Chrome
- `npm run shots` – screenshots (dev server must be running)

## Structure
- `index.html`, `pages/**` – page shells; every page needs an entry in `src/content/site.json`
- `src/components/*.html` – template parts, pulled in with `<!-- include:name -->`
- `src/css/` – tokens, base, layout (composition), components. `src/js/main.js`
- `src/content/` – page metadata, nav and asset manifest

## Rules
- HTML, CSS, vanilla JS. Ask before adding any dependency. No frameworks, no remote scripts, fonts or trackers, except Google Tag Manager (owner decision, 2026-11-30): `gtmId` in `src/content/site.json`, set-up in `public/gtm-init.js`, which starts GTM only after the homepage hero has painted (owner decision, 2026-12-02; at once on other pages), added to normal builds only (not dev or demo), with the CSP opened for Google's domains. The privacy policy names it; update it if the tags in the container change what is collected.
- Do not invent a logo, app screenshots, ratings, statistics, affiliations or brand claims. Unknown content is marked `class="pending"` with an ID from `docs/CONTENT_INVENTORY.md`.
- Use only artwork SpinDost owns or has licensed. Reference sites are for layout study; copy no code or art.
- No download mechanisms, fingerprinting or restriction-bypass features. No external deployment without the owner's instruction.
- Every page is `index,follow` and `robots.txt` allows crawling (owner decision, 2026-11-29). The sitemap lists every page except the 404 page and duplicates with a canonical. `SITE_INDEXABLE=false` turns indexing off for a build; demo builds are always noindex.
- Brand: night #071410, deep emerald #092E25, green #058D76, gold #F4B632, white #F5F5F5. Gold is for actions and the reel/diamond accents.
- Anti-generic: no repeated equal card rows, glassmorphism, decorative glows, eyebrow labels or emoji icons.
- Touch targets at least 44px; no horizontal overflow from 320 to 1920px.

## Design skills
Not installed here. Read as guidance from `D:\SpinDost-Site\.claude\skills\` (impeccable, design-taste-frontend, anti-slop-ui, ui-ux-pro-max, design-system, brand, ui-styling).

## Top games
- `python scripts/build-games.py` builds the site icons from `icons/*.webp`; name differences are listed in `scripts/icon_map.py`.
- No download buttons on the homepage (owner decision). Never fill ratings, sizes or versions without a source.
- Artwork rights are unconfirmed: keep `rightsConfirmed` false. The build only prints a reminder; the owner chose to index regardless.

## Layout (restructured 2026-11-28, following the structure of tadagaming.com; no code, art or copy taken from it)
Light theme. Homepage: banner, welcome + figures, categories, newest games, What We Offer, News, Agent banner, contact form. Offer amounts and terms are never invented (C-38).
Blocks with game data and the `/games/` catalogue come from `scripts/home.mjs`; figures are computed from the guides, never typed.
Inner pages use a plain green `.page-hero`. Previous design is kept in `D:\Spindost-Static-backup-before-restructure`.

- The homepage RTP carousel (`rtp.html`) reads each verified guide's `RTP` fact. No live RTP, player counts or winnings.

## Dost Discovery wheel (was the mystery wheel)
- Homepage, beside the RTP block: `scripts/mystery-wheel.mjs`, `src/content/mystery-wheel.json`, `src/css/mystery-wheel.css`, `src/js/mystery-wheel.js`; images in `public/assets/wheel/`.
- A spin (about 2s, none under reduced motion) reveals a knowledge card from `src/content/discovery.json`. The card is picked before the animation starts, from a shuffle bag kept in sessionStorage. Never add prizes, "claim" wording, odds or reward names: the wording is "Random knowledge cards. No prizes."
- Each card restates one section of a verified guide (`guideId` = `Slug#section-anchor`) and links to it. The owner approved all 12 cards on 2026-11-29 (`status: published`). A new card stays `draft` until the owner checks it: drafts show only in `npm run dev` and `build:demo`, labelled as drafts. Never fabricate a guide link for a card.
- `learnId` names a Learn article; once that article is published, the card links to it instead of the game section.
- "Lite mode" switch under the heading: no spin, no lights or glitter; kept in sessionStorage for the tab. Hidden when the device already asks for reduced motion.
- The card popup still holds the second download button (owner request), disabled while `apkUrl` is empty. Since 2026-12-01 both download buttons open the owner's download page (`downloadUrl` in `hero.json`, `apkUrl` in `mystery-wheel.json`; https only).

## Learn articles
- `src/content/learn.json` → `/learn/` and `/learn/<slug>/` (`scripts/learn.mjs`). Twelve short explainers (what RTP means, why figures differ, ...). Every fact must come from a verified guide: `examples` are guide sections, `sources` are guide sources (`Slug:position`); the build stops if one does not resolve.
- All are `draft` (with a visible draft note, but indexed like every page) until the owner approves each one; then set `status: published`.

## Game comparison
- "Compare" buttons sit inside the card box but beside (never inside) the card link, on `/games/` and the homepage RTP cards, for verified guides only. They are purple (#7a2fd0) with the gold border: an owner-requested exception to the green text-button rule. Up to 2 games; selection is kept in sessionStorage for the tab.
- Data: `scripts/compare.mjs` writes `public/data/compare/<Slug>.json` and `public/data/discovery.json` (generated, gitignored) from the guides. Each detail is linked to its own source from evidence in the guide: first `factSources` in the guide file (`{ "<fact label>": [source positions] }`, set by an editor), then a source named in the fact ("listed by SlotCatalog", "developer-stated"), then a guide sentence that carries the figure and names a source. Pages about related titles ("Golden Bank 2") are left out. With no evidence the guide's whole source list is shown and labelled as such; never guess. Never average or rank RTP figures.
- Tests: `tests/features.spec.js` (acceptance checks C01–C06, W01–W04, P01). The privacy policy mentions the session storage.

## Vouchers popup
- "Sign-In Bonus" opens the second popup there. Its picture of a sign-up screen is not a form: never add inputs that collect phone numbers, passwords or OTPs.
- "Refer & Earn" opens the fifth popup. Never add commission rates the owner has not supplied.
- "VIP Level Up Bonus" opens the fourth popup. Benefits depend on recharges, so keep its 18+ and spending lines.
- "Other Freebies" opens the third popup. Keep its line saying the website's own wheel awards no prize.
- "Promo Code & Vouchers" opens `src/components/offer-popup.html` (`src/js/offer-popup.js`, images in `public/assets/popup/`). Wording is the owner's; keep the "app still in development" line until the app is released.

## Agent overview
- `src/sim/` is a simulated dashboard with sample names, for `npm run dev` and `npm run build:demo` (owner's review deploys, noindex). The normal build must never include it, and a demo build is always noindex.
- Published figures come only from `src/js/agent-live.js` once `apiUrl` is set in `src/content/agent-overview.json`. `apiUrl` is `/agent-stats.json`: the owner edits `public/agent-stats.json` (total commission, agents, conversion counts, leaderboard with consent and optional `avatar` from `public/assets/agent-avatars/`). Nothing shows unless `verified` is true; otherwise the section reads "Not published yet".
- Labels are totals ("Total commission", "Invitation leaderboard"); the leaderboard rotates one agent at a time. No source line is shown (owner decision).

## Game guides
- One file per game in `src/content/game-pages/<Slug>.json`, served at `/<Slug>` (template: `scripts/game-pages.mjs`).
- Run `python scripts/check-content.py` after editing content. Search targets are listed in `docs/KEYWORD_MAP.md`.
- Only sourced facts. Unverified pages are indexed too (owner decision) but keep their unconfirmed wording and no studio label.
- Game pages have a "Visit home" button and no download button; the only download button on the site is in the homepage hero.

## News / blog
- `src/content/posts.json` drives the homepage News section, `/blog/` and one page per post (`scripts/posts.mjs`).
- Per post: slug, title, seoTitle (60 chars or fewer), category (one of the three pillars in `src/content/blog-pillars.json`: Game guides & how-tos, Understanding the numbers, SpinDost news & agents), date and updated (YYYY-MM-DD), image (1200x690 in `public/assets/blog/`, with imageId and imageAlt), excerpt (meta description, 120 to 155 chars), keywords, about, lead (40 to 60 word direct answer), body blocks and sources (`GuideSlug:position`). `placeholder: true` marks a post as unfinished.
- Body blocks: a string is a paragraph; `{ h }` a heading phrased as a question; `{ table }` a fact table; `{ faq }` quick answers; `{ links }` internal links only. Question headings and quick answers become FAQPage markup; each post also gets BlogPosting (author "SpinDost editorial team") and the blog page gets Blog. Posts are listed in `llms.txt`.
- Facts in posts come only from verified guides (with their sources) or the owner facts below. Until a cover image exists the placeholder shows with a pending caption.
- No studio list or logo wall in the footer (owner removed it). Never show regulator or certification badges without proof the owner holds them.
- Social bar icons: `public/assets/social/*.webp`; add each https link in `src/content/social.json` (empty = icon not clickable).
- Homepage New Games carousel: `src/content/new-games.json` + `public/assets/new-games/<image>.webp` (600x880). Set `url` to a page path to make a card clickable.
- Hero: artwork in `src/content/banners.json` (`Aa-static/Hero-img/<image>-desk.png`, `<image>-mobile.png`, then `python scripts/build-banners.py`); wording and app strip in `src/content/hero.json`. The download button links to `downloadUrl` and stays disabled when it is empty. No winning, bonus or unverified rating/download-count claims.
- Main logo is `src/assets-source/logo/app-icon.png` (owner decision); `python scripts/build-logo.py` writes header mark, favicons, share image.
- The blog is labelled "Blogs" (not "News"). All text buttons: #009b49, white text, gold border, drawn as raised keys (shading, darker bottom edge, lift on hover, press on tap; an arrow on buttons that open another page), except the hero download button (no border).
- Unidentified games show no label on cards and sit under "More games"; never label them confirmed without a source.
- About page text and its schema both come from `src/content/about.json` (`scripts/about.mjs`).
- Owner facts: Android app still in development (never say it is available); part of the Yono network, not Yono SBI or any bank; player support spindostcontact@gmail.com (48 hours); agent enquiries SpindostOfficialAgent@gmail.com. FAQ lives in `src/content/faq.json`.
- Policy pages: `src/content/legal.json` (`scripts/legal.mjs`). Update the privacy policy if analytics, cookies, a form service or accounts are ever added.
- Mobile first: base styles are for phones; add wider layouts with `min-width` queries only. Cleanup of 2026-11-28 removed unused sections and files (previous copy: `D:\Spindost-Static-backup-before-sanitize`).
