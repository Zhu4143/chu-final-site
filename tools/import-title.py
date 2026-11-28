"""Rebuild the hero title's three masks from the supplied glyph artwork.

Usage:  python tools/import-title.py

Reads source/title-glyphs/楚凤.jpg and 新生.jpg (the two supplied sheets: black lacquer body,
vermilion cloud bands, gold hairline) and writes public/title-body|red|gold.png.

The page does not store colours in those files: each mask is white ink on transparent, and
style.css paints it — a black lacquer body with a slow sheen, flowing vermilion bands, a gilded
line with a travelling glint. So only the *shape* is replaced here. The three layers keep their
exact meaning, and the CSS, the cursor light, the particle double in src/title.js and the rest of
the treatment are untouched.

  body  the whole glyph, filled — the lacquer body
  red   the vermilion cloud bands inside it
  gold  the gold hairline around and inside it

Output geometry matches the old files: 1439 x 491, same aspect, so .title-art's
`aspect-ratio: 1439 / 491` and every mask size stay valid.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'source' / 'title-glyphs'
OUT = ROOT / 'public'

W, H = 1439, 491          # the old canvas, kept so the CSS never has to change
INK_H = 436               # glyph height inside it (26 px breathing room top and bottom)
GAP = 8                   # the sheets already space their pair tightly; match it at the join


def sheets(path):
    """One supplied sheet as (ink, gold, red) masks, trimmed and scaled to INK_H."""
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    r, g = a[..., 0], a[..., 1]
    ink = np.clip((215 - a.min(2)) / 60, 0, 1)     # anything darker than near-white is glyph
    ys, xs = np.nonzero(ink > .5)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    ink, r, g = ink[y0:y1, x0:x1], r[y0:y1, x0:x1], g[y0:y1, x0:x1]
    # gold is the only light with green in it; vermilion is red far above green.
    gold = ink * ((g >= 100) & (r >= 130))
    red = ink * ((r >= 90) & (g < 100) & ((r - g) >= 45))
    s = INK_H / ink.shape[0]

    def fit(m):
        im = Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8), 'L')
        return np.asarray(im.resize((round(m.shape[1] * s), INK_H), Image.LANCZOS), np.float32) / 255

    return fit(ink), fit(gold), fit(red)


def main():
    i1, g1, r1 = sheets(SRC / '楚凤.jpg')
    i2, g2, r2 = sheets(SRC / '新生.jpg')

    strip_w = i1.shape[1] + GAP + i2.shape[1]
    strip = {k: np.zeros((INK_H, strip_w), np.float32) for k in ('ink', 'gold', 'red')}
    for key, left, right in (('ink', i1, i2), ('gold', g1, g2), ('red', r1, r2)):
        strip[key][:, :left.shape[1]] = left
        strip[key][:, left.shape[1] + GAP:left.shape[1] + GAP + right.shape[1]] = right

    k = min(W / strip_w, H / INK_H)                 # fit the strip, never distort it
    sh, sw = round(INK_H * k), round(strip_w * k)
    y0, x0 = (H - sh) // 2, (W - sw) // 2

    def canvas_of(m, feather):
        im = Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8), 'L')
        if (sw, sh) != (strip_w, INK_H):
            im = im.resize((sw, sh), Image.LANCZOS)
        out = Image.new('L', (W, H), 0)
        out.paste(im, (x0, y0))
        return np.asarray(out.filter(ImageFilter.GaussianBlur(feather)), np.float32) / 255

    layers = {
        'body': canvas_of(strip['ink'], .8),
        'red': canvas_of(strip['red'], .6),
        'gold': canvas_of(strip['gold'], .6),
    }
    for name, m in layers.items():
        rgba = np.ones((H, W, 4), np.uint8) * 255
        rgba[..., 3] = (np.clip(m, 0, 1) * 255).astype(np.uint8)
        Image.fromarray(rgba, 'RGBA').save(OUT / f'title-{name}.png', optimize=True)
        print(f'title-{name}.png  ink {100 * (m > .55).mean():.1f}%')


if __name__ == '__main__':
    main()
