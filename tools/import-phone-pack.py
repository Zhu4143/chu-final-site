"""Bring the team's iPhone 17 Pro Max realism pack into the page at web sizes.

Usage: python tools/import-phone-pack.py "<path to iPhone17PM-真实感贴图包-*.zip>"
Reads the zip only. Writes public/phone-realism/case-height.webp, the case's micro-height used as
a low-strength bump map. (The phone itself is now the supplied GLB with its own lens and sensor
materials, so the pack's part textures are no longer needed.)
"""
import io
import sys
import zipfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
out = ROOT / 'public' / 'phone-realism'
out.mkdir(parents=True, exist_ok=True)

# source file in the pack → (output name, longest side, greyscale)
WANT = {
    'textures/case-micro-height.png': ('case-height', 1024, True),
}

archive = zipfile.ZipFile(sys.argv[1])
for info in archive.infolist():
    tail = '/'.join(info.filename.replace('\\', '/').split('/')[-2:])
    if tail not in WANT:
        continue
    name, size, grey = WANT.pop(tail)
    image = Image.open(io.BytesIO(archive.read(info)))
    image = image.convert('L' if grey else 'RGB')
    image.thumbnail((size, size), Image.LANCZOS)
    target = out / f'{name}.webp'
    image.save(target, quality=90, method=6)
    print(f'{name}.webp', image.size, f'{target.stat().st_size // 1024} KB')
assert not WANT, f'missing from the pack: {list(WANT)}'
