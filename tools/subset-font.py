"""Subset the brush-kai font down to the characters this site actually uses.

Usage:  python tools/subset-font.py

The full Ma Shan Zheng (马善政毛笔楷书, SIL OFL) is a 5.6 MB TrueType face. The site only sets
chapter headings in it, so this keeps the glyphs that appear in index.html / viewer.html and the
scripts, plus common punctuation, and writes public/fonts/mashanzheng-subset.woff2 — a few hundred
KB instead of five megabytes.

Re-run it after any copy change that introduces new characters, or the missing ones fall back to
the serif stack.
"""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'source' / 'fonts' / 'MaShanZheng-Regular.ttf'   # full face, kept out of public/ so it is not shipped
OUT = ROOT / 'public' / 'fonts' / 'mashanzheng-subset.woff2'

TEXT_FILES = [ROOT / 'index.html', ROOT / 'viewer.html', *sorted((ROOT / 'src').rglob('*.js'))]
PUNCT = '，。、；：？！“”‘’（）【】《》〈〉—…·「」『』／·'


def main():
    chars = set(PUNCT)
    chars.update(chr(c) for c in range(0x20, 0x7F))          # latin, digits, basic punctuation
    for p in TEXT_FILES:
        if not p.exists():
            continue
        s = p.read_text(encoding='utf-8')
        chars.update(re.findall(r'[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]', s))
    text = ''.join(sorted(chars))
    (ROOT / 'source' / 'fonts' / '.charset.txt').write_text(text, encoding='utf-8')

    if not SRC.exists():
        sys.exit(f'missing {SRC} — download Ma Shan Zheng first')

    cmd = [sys.executable, '-m', 'fontTools.subset', str(SRC),
           f'--text-file={ROOT / "source" / "fonts" / ".charset.txt"}',
           f'--output-file={OUT}', '--flavor=woff2',
           '--layout-features=*', '--desubroutinize', '--no-hinting']
    subprocess.run(cmd, check=True)
    print(f'{OUT.name}: {len(chars)} glyphs, {OUT.stat().st_size / 1024:.0f} KB')


if __name__ == '__main__':
    main()
