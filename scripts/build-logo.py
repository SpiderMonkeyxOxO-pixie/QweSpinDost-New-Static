"""Writes the header mark, large badge, favicons and share image from the app icon (needs Pillow)."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
out = root / 'public/assets'
icon = Image.open(root / 'src/assets-source/logo/app-icon.png').convert('RGBA')
icon.resize((132, 132), Image.LANCZOS).save(out / 'brand/logo-mark.webp', quality=90, method=6)
icon.save(out / 'brand/piece-badge.webp', quality=88, method=6)
icon.resize((64, 64), Image.LANCZOS).save(out / 'icons/favicon.png', optimize=True)
icon.resize((180, 180), Image.LANCZOS).save(out / 'icons/apple-touch-icon.png', optimize=True)
share = Image.new('RGB', (1200, 630), '#01331e')
large = icon.resize((480, 480), Image.LANCZOS)
share.paste(large, (360, 75), large)
share.save(out / 'social/og-default.png', optimize=True)
