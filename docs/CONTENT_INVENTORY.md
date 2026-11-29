# Content inventory

Search the code for `data-content="C-xx"` to find each slot. Replace the whole `<span class="pending">` with approved text.

## Needed from the owner

| ID | Content needed | Used in |
|---|---|---|
| C-01 | Platform introduction, two or three sentences in the owner’s words | `src/components/intro.html` |
| C-02 | Key point one | `src/components/intro.html` |
| C-03 | Key point two | `src/components/intro.html` |
| C-04 | Key point three | `src/components/intro.html` |
| C-05 | Product name | `src/components/product.html` |
| C-06 | Supported devices | `src/components/product.html` |
| C-07 | Current version | `src/components/product.html` |
| C-08 | Publisher | `src/components/product.html` |
| C-09 | Age requirement | `src/components/product.html` |
| C-10 | Where the product is available | `src/components/product.html` |
| C-11 | Feature artwork caption | `src/components/media.html` |
| C-12 | Portrait artwork one caption | `src/components/media.html` |
| C-13 | Portrait artwork two caption | `src/components/media.html` |
| C-14 | How a new visitor begins | `src/components/platform.html` |
| C-15 | Approved account and privacy summary | `src/components/platform.html` |
| C-21 | Cover image 1200x690 for "How slot, crash and fishing games work" (supplied 2026-11-29) | `public/assets/blog/how-slot-crash-fishing-games-work.webp` |
| C-22 | Cover image 1200x690 for "Reading game numbers" (supplied 2026-11-29) | `public/assets/blog/rtp-volatility-max-win-explained.webp` |
| C-23 | Cover image 1200x690 for "What's new on SpinDost" (supplied 2026-11-29) | `public/assets/blog/whats-new-on-spindost.webp` |
| C-33 | Category description | `pages/blog/category/sample/index.html` |
| C-34 | Author and publication date | `pages/blog/sample-article/index.html` |
| C-35 | Opening paragraph | `pages/blog/sample-article/index.html` |
| C-38 | Offer terms, eligibility and dates for each item under What We Offer, including any bonus amounts | `src/components/features.html` |
| C-39 | Agent commission figure: only real, sourced data with its date | `src/components/agent-overview.html` |
| C-40 | Number of agents: only real, sourced data with its date | `src/components/agent-overview.html` |
| C-41 | Invitation leaderboard: only real results, with each agent’s consent to be shown | `src/components/agent-overview.html` |
| C-42 | Conversion rate: only real, sourced data with its definition and date | `src/components/agent-overview.html` |

Footer company description added from owner text on 2026-11-28. Owner to confirm: company legal name (the owner text says "Yono Tech Co.Ltd. Inc."; spindost.com says "SPIN DOST Tech Co.Ltd. Inc.") and the 2017 launch.

About page written 2026-11-28 (`src/content/about.json`). Owner to confirm: company legal name and 2017 launch; the page also lacks a registered address and registration details.

Owner answers, 2026-11-28: Android app in development; SpinDost is part of the Yono network, not related to Yono SBI or any bank; support at spindostcontact@gmail.com with replies after 48 hours; live support coming soon.

Policy pages drafted 2026-11-28 (`src/content/legal.json`); not reviewed by a lawyer. Still needed: registered address, hosting provider, governing law and courts.

## Top games

Edit `src/content/games.json` (`provider`, `category`, `description`, `version`, `size`, `requires`); empty fields are left out. Names come from the file names. Order is alphabetical, not a ranking.

Game icons come from `icons/` (changed 2026-11-28): no printed ratings or captured buttons. They are small (164×170 px), so they look soft when shown large. Before release, confirm SpinDost is licensed to use them. A build with `SITE_INDEXABLE=true` fails until `rightsConfirmed` is set in `games.json`.

Also needed: article titles and bodies, category names, final alt text for each image, and confirmation of the production domain.

## Written for the prototype (owner to approve)
Section headings and leads, "Only details approved by SpinDost are published here", the contact-page warning about passwords and one-time codes, the "Spin Dost / SpinDost" FAQ answer, 404 and search messages, and page titles and descriptions in `src/content/site.json`.

## Seen on spindost.com, not used
Read on 2026-11-28. Unconfirmed; do not publish without approval.

- Support email `spindostcontact@gmail.com`; Telegram `t.me/SPINDOST`; links to WhatsApp, Facebook, X, Instagram and YouTube (the X and Instagram icons appear swapped).
- A list of game names, Android app wording, bonus, earnings and withdrawal claims, user counts, ratings, testimonials and certification badges. The bonus figures contradict each other.
- The long "Read More" text describes a different brand ("Gamezy") and should not be migrated.

## Keywords

| Term | Type | Status |
|---|---|---|
| Spin Dost | Primary | Used: homepage title, FAQ, structured data `alternateName` |
| spindost official | Secondary | Hold until the owner confirms this domain is the official site |
| spindost app | Secondary | Hold until app availability is confirmed (FAQ asks the question without answering) |
| spindost apk | Secondary | Hold; no verified APK or download source |
| spin dost yono | Secondary | Hold until any relationship with "Yono" is confirmed |
| yono spin dost | Secondary | Hold, as above |
| yono games | Secondary | Hold, as above |
| spindost and yonogame | Secondary | Hold; the wording implies an affiliation |
