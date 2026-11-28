"""Turn the team's fourteen pattern PNGs into white ink masks for the 文创 stage.

Usage: python tools/import-patterns.py "<path to 纹样(1).zip>"
Reads the zip only. Keeps the untouched originals in source/patterns/raw01..14.png and writes
public/patterns/p01..14.png: white ink, alpha = ink, cropped to the motif, longest side 1024 px.
The zip's file order is the 1-14 numbering used on the team's product posters.
"""
import sys
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
raw_dir = ROOT / 'source' / 'patterns'
out_dir = ROOT / 'public' / 'patterns'
raw_dir.mkdir(parents=True, exist_ok=True)
out_dir.mkdir(parents=True, exist_ok=True)

archive = zipfile.ZipFile(sys.argv[1])
entries = sorted((i for i in archive.infolist() if i.filename.lower().endswith('.png')), key=lambda i: i.filename)
assert len(entries) == 14, f'expected 14 patterns, found {len(entries)}'

for n, entry in enumerate(entries, 1):
    raw = raw_dir / f'raw{n:02d}.png'
    raw.write_bytes(archive.read(entry))
    alpha = np.asarray(Image.open(raw).convert('RGBA'))[..., 3].astype(np.float32)
    # Some files sit on a faint translucent backdrop (alpha < ~40); the ink itself is opaque.
    ink = np.clip((alpha - 90) / 90, 0, 1)
    ys, xs = np.nonzero(ink > .5)
    pad = int(max(np.ptp(xs), np.ptp(ys)) * .02)
    y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad + 1, ink.shape[0])
    x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad + 1, ink.shape[1])
    crop = (ink[y0:y1, x0:x1] * 255).astype(np.uint8)
    mask = Image.fromarray(crop, 'L')
    scale = 1024 / max(mask.size)
    if scale < 1:
        mask = mask.resize((round(mask.width * scale), round(mask.height * scale)), Image.LANCZOS)
    out = Image.new('RGBA', mask.size, (255, 255, 255, 0))
    out.putalpha(mask)
    out.save(out_dir / f'p{n:02d}.png', optimize=True)
    print(f'p{n:02d}', mask.size, f'ink {np.mean(np.asarray(mask) > 127) * 100:.0f}%')
