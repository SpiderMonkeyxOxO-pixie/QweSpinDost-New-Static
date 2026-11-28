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
- HTML, CSS, vanilla JS. Ask before adding any dependency. No frameworks, no remote scripts, fonts or trackers.
- Do not invent a logo, app screenshots, ratings, statistics, affiliations or brand claims. Unknown content is marked `class="pending"` with an ID from `docs/CONTENT_INVENTORY.md`.
- Use only artwork SpinDost owns or has licensed. Reference sites are for layout study; copy no code or art.
- No download mechanisms, fingerprinting or restriction-bypass features. No external deployment without the owner's instruction.
- Builds stay `noindex` unless `SITE_INDEXABLE=true`.
- Brand: night #071410, deep emerald #092E25, green #058D76, gold #F4B632, white #F5F5F5. Gold is for actions and the reel/diamond accents.
- Anti-generic: no repeated equal card rows, glassmorphism, decorative glows, eyebrow labels or emoji icons.
- Touch targets at least 44px; no horizontal overflow from 320 to 1920px.

## Design skills
Not installed here. Read as guidance from `D:\SpinDost-Site\.claude\skills\` (impeccable, design-taste-frontend, anti-slop-ui, ui-ux-pro-max, design-system, brand, ui-styling).

## Top games
- `python scripts/build-games.py` builds the site icons from `icons/*.webp`; name differences are listed in `scripts/icon_map.py`.
- No download buttons on the homepage (owner decision). Never fill ratings, sizes or versions without a source.
- Artwork rights are unconfirmed: keep `rightsConfirmed` false.

## Layout (restructured 2026-11-28, following the structure of tadagaming.com; no code, art or copy taken from it)
Light theme. Homepage: banner, welcome + figures, categories, newest games, What We Offer, News, Agent banner, contact form. Offer amounts and terms are never invented (C-38).
Blocks with game data and the `/games/` catalogue come from `scripts/home.mjs`; figures are computed from the guides, never typed.
Inner pages use a plain green `.page-hero`. Previous design is kept in `D:\Spindost-Static-backup-before-restructure`.

- The homepage RTP carousel (`rtp.html`) reads each verified guide's `RTP` fact. No live RTP, player counts or winnings.

## Mystery wheel
- Homepage, beside the RTP block: `scripts/mystery-wheel.mjs`, `src/content/mystery-wheel.json`, `src/css/mystery-wheel.css`, `src/js/mystery-wheel.js`; images in `public/assets/wheel/`.
- Decoration only. Never add prizes, "claim" wording or reward names: the popup says no prize is awarded.
- Its popup holds a second download button (owner request), disabled while `apkUrl` is empty.

## Vouchers popup
- "Sign-In Bonus" opens the second popup there. Its picture of a sign-up screen is not a form: never add inputs that collect phone numbers, passwords or OTPs.
- "Refer & Earn" opens the fifth popup. Never add commission rates the owner has not supplied.
- "VIP Level Up Bonus" opens the fourth popup. Benefits depend on recharges, so keep its 18+ and spending lines.
- "Other Freebies" opens the third popup. Keep its line saying the website's own wheel awards no prize.
- "Promo Code & Vouchers" opens `src/components/offer-popup.html` (`src/js/offer-popup.js`, images in `public/assets/popup/`). Wording is the owner's; keep the "app still in development" line until the app is released.

## Agent overview
- `src/sim/` is a simulated dashboard with sample names, for `npm run dev` and `npm run build:demo` (owner's review deploys, noindex). The normal build must never include it, and a demo build refuses `SITE_INDEXABLE=true`.
- Published figures come only from `src/js/agent-live.js` once `apiUrl` is set in `src/content/agent-overview.json`. `apiUrl` is `/agent-stats.json`: the owner edits `public/agent-stats.json` (total commission, agents, conversion counts, leaderboard with consent and optional `avatar` from `public/assets/agent-avatars/`). Nothing shows unless `verified` is true; otherwise the section reads "Not published yet".
- Labels are totals ("Total commission", "Invitation leaderboard"); the leaderboard rotates one agent at a time. No source line is shown (owner decision).

## Game guides
- One file per game in `src/content/game-pages/<Slug>.json`, served at `/<Slug>` (template: `scripts/game-pages.mjs`).
- Run `python scripts/check-content.py` after editing content. Search targets are listed in `docs/KEYWORD_MAP.md`.
- Only sourced facts. Pages with `status` other than `verified` stay noindex and out of the sitemap.
- Game pages have a "Visit home" button and no download button; the only download button on the site is in the homepage hero.

## News / blog
- `src/content/posts.json` drives the homepage News section, `/blog/` and one page per post (`scripts/posts.mjs`).
- Per post: slug, title, category, date (YYYY-MM-DD), image (1200x690 in `public/assets/blog/`), excerpt, body paragraphs. `placeholder: true` keeps it noindex.
- No studio list or logo wall in the footer (owner removed it). Never show regulator or certification badges without proof the owner holds them.
- Social bar icons: `public/assets/social/*.webp`; add each https link in `src/content/social.json` (empty = icon not clickable).
- Homepage New Games carousel: `src/content/new-games.json` + `public/assets/new-games/<image>.webp` (600x880). Set `url` to a page path to make a card clickable.
- Hero: artwork in `src/content/banners.json` (`Aa-static/Hero-img/<image>-desk.png`, `<image>-mobile.png`, then `python scripts/build-banners.py`); wording and app strip in `src/content/hero.json`. The download button stays disabled with no URL. No winning, bonus or unverified rating/download-count claims.
- Main logo is `src/assets-source/logo/app-icon.png` (owner decision); `python scripts/build-logo.py` writes header mark, favicons, share image.
- The blog is labelled "Blogs" (not "News"). All text buttons: #009b49, white text, gold border, except the hero download button (no border).
- Unidentified games show no label on cards and sit under "More games"; never label them confirmed without a source.
- About page text and its schema both come from `src/content/about.json` (`scripts/about.mjs`).
- Owner facts: Android app still in development (never say it is available); part of the Yono network, not Yono SBI or any bank; player support spindostcontact@gmail.com (48 hours); agent enquiries SpindostOfficialAgent@gmail.com. FAQ lives in `src/content/faq.json`.
- Policy pages: `src/content/legal.json` (`scripts/legal.mjs`). Update the privacy policy if analytics, cookies, a form service or accounts are ever added.
- Mobile first: base styles are for phones; add wider layouts with `min-width` queries only. Cleanup of 2026-11-28 removed unused sections and files (previous copy: `D:\Spindost-Static-backup-before-sanitize`).
