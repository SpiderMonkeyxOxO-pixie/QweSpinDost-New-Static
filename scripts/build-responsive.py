"""Smaller copies of homepage artwork for srcset, so phones do not download desktop-sized files (needs Pillow).

Writes <name>-<width>.webp beside each original. Run it after adding or replacing:
- a New Games poster in public/assets/new-games/ (cards show at about 115-250 CSS px; the
  small copy is also the CSS mask behind the card's light effect, which loads eagerly)
- the welcome illustrations in public/assets/illustrations/
scripts/home.mjs uses a poster variant only when its file exists; src/components/welcome.html names its
variants directly, so rerun this script if those illustrations change.
"""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent / 'public/assets'
jobs = [(p, 300) for p in sorted((root / 'new-games').glob('*.webp')) if not p.stem.endswith('-300')]
jobs += [(root / 'illustrations/kraken.webp', 480)]
jobs += [(root / f'illustrations/{n}.webp', 180) for n in ('gold-mask', 'gold-garuda', 'aviator')]

for src, width in jobs:
    img = Image.open(src)
    if img.width <= width:
        continue
    keep_alpha = img.mode in ('RGBA', 'LA') or 'transparency' in img.info
    img = img.convert('RGBA' if keep_alpha else 'RGB')
    small = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    out = src.with_name(f'{src.stem}-{width}.webp')
    small.save(out, quality=80, method=6)
    print(f'{out.relative_to(root)}  {src.stat().st_size // 1024} KB -> {out.stat().st_size // 1024} KB')
