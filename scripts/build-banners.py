"""Banner artwork. Uses Aa-static/Hero-img/<image>-desk.png and <image>-mobile.png when present;
otherwise writes a labelled placeholder showing where the subject and the text go (needs Pillow)."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent.parent
out = root / 'public/assets/banners'
MOBILE_WIDTHS = (480, 720, 1080)  # keep in step with scripts/home.mjs
shades = [(4, 99, 83), (4, 56, 42), (7, 82, 64), (3, 70, 58), (6, 60, 52)]

def font(size):
    try:
        return ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', size)
    except OSError:
        return ImageFont.load_default(size)

def placeholder(size, art_box, shade, name):
    img = Image.new('RGB', size, shade)
    d = ImageDraw.Draw(img)
    d.rectangle(art_box, outline=(244, 182, 50), width=4)
    cx, cy = (art_box[0] + art_box[2]) // 2, (art_box[1] + art_box[3]) // 2
    for text, dy, px in ((f'{name} artwork', -34, 48), (f'{size[0]} × {size[1]}', 34, 36)):
        d.text((cx, cy + dy), text, font=font(px), fill=(255, 255, 255), anchor='mm')
    return img

for n, banner in enumerate(json.loads((root / 'src/content/banners.json').read_text('utf-8'))):
    for kind, size, art in (('desktop', (1920, 640), (980, 80, 1810, 540)), ('mobile', (1080, 1350), (60, 50, 1020, 600))):
        stem = f"{banner['image']}-{kind}"
        # Supplied art: Aa-static/Hero-img/<image>-desk.png and <image>-mobile.png
        supplied = root / 'Aa-static/Hero-img' / f"{banner['image']}-{'desk' if kind == 'desktop' else 'mobile'}.png"
        if supplied.exists():
            img = Image.open(supplied).convert('RGB')
            if abs(img.width / img.height - size[0] / size[1]) > 0.02:
                print(f'note: {supplied.name} is {img.size}, a different shape from {size}; it will be cropped')
            img = img.resize(size, Image.LANCZOS)
        else:
            img = placeholder(size, art, shades[n % len(shades)], banner['image'].replace('-', ' ').title())
        img.save(out / f'{stem}.webp', quality=82, method=6)
        if kind == 'mobile':
            # Phones show the art as a square cut from the top (.slide__image: aspect-ratio 1,
            # object-position top), so the srcset variants are that square at three widths.
            square = img.crop((0, 0, size[0], size[0]))
            for w in MOBILE_WIDTHS:
                small = square.resize((w, w), Image.LANCZOS)
                small.save(out / f'{stem}-{w}.webp', quality=80, method=6)
                # AVIF is about half the size at the same look; it is the phone hero, the homepage LCP image.
                small.save(out / f'{stem}-{w}.avif', quality=50)
        print(stem, 'supplied' if supplied.exists() else 'placeholder')
