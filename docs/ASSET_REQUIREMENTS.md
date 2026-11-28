# Asset requirements

Use only artwork SpinDost owns or is licensed to use. Put originals in the folder shown; the site serves optimised copies.

| What | Size | Where the original goes | Then |
|---|---|---|---|
| Main logo | 512 × 512 PNG, transparent corners | `src/assets-source/logo/app-icon.png` | `python scripts/build-logo.py` |
| Hero artwork, desktop | 3:1 (1920 × 640 or larger), subject on the right | `Aa-static/Hero-img/<name>-desk.png` | `python scripts/build-banners.py` |
| Hero artwork, phone | 4:5 (1080 × 1350 or larger), subject in the top half | `Aa-static/Hero-img/<name>-mobile.png` | same |
| New Games cards | 600 × 880, transparent corners | `public/assets/new-games/<name>.webp` | list in `src/content/new-games.json` |
| Game icons | square, 500 × 500 preferred (current ones are 164 × 170) | `icons/<Name>.webp` | `python scripts/build-games.py` |
| Blog cover | 1200 × 690 WebP | `public/assets/blog/` | set in `src/content/posts.json` |
| Social bar icon | 96 × 96 WebP | `public/assets/social/` | `src/content/social.json` |

Fonts: Instrument Sans Regular and Bold, self-hosted under the SIL Open Font License.
