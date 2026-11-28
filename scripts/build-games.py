"""Builds the game icons used on the site from icons/*.webp (needs Pillow).
Icons are centred on a square without stretching; they are not upscaled."""
import sys
from pathlib import Path
from PIL import Image

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from icon_map import icon_map  # noqa: E402

root = Path(__file__).resolve().parent.parent
out = root / 'public/assets/games'
(out / 'thumb').mkdir(parents=True, exist_ok=True)
mapping = icon_map(root)
for slug, source in mapping.items():
    icon = Image.open(source).convert('RGBA')
    side = max(icon.size)
    square = Image.new('RGBA', (side, side))
    square.paste(icon, ((side - icon.width) // 2, (side - icon.height) // 2))
    name = f'{slug.lower()}.webp'
    square.save(out / name, quality=90, method=6)
    square.save(out / 'thumb' / name, quality=82, method=6)
print(len(mapping), 'icons built')
