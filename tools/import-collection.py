"""Copy V9's fifteen featured Hubei Provincial Museum records into this page.

Reads only: ../楚凤新生V9/index.html (the embedded record list) and ../楚凤新生V9/assets/hubei/*.webp.
NOTE (2026-11-05): ../楚凤新生V9 has been deleted at the user's request; src/collection.json is now the source of truth.
Writes:     src/collection.json and public/collection/*.webp. V9 itself is left untouched.
"""
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
V9 = ROOT.parent / '楚凤新生V9'
KEEP = ['id', 'name', 'type', 'date', 'place', 'excavationYear', 'technique', 'dimensions', 'description',
        'source', 'sourceChannel', 'sourceURL', 'accession', 'license', 'retrieved', 'imageWidth', 'imageHeight']

bundle = (V9 / 'index.html').read_text(encoding='utf-8')
raw = re.search(r"JSON\.parse\('(\[\{\"id\":\"GAC-.*?\}\])'\)", bundle).group(1)
records = json.loads(raw.replace("\\'", "'").replace('\\\\', '\\'))
# Photo backdrop colours V9 measured, so dark-ground photos get a dark card.
backdrops = dict(re.findall(r'"(GAC-[\w-]+)":\["(#[0-9a-f]{6})"', bundle))

out_dir = ROOT / 'public' / 'collection'
out_dir.mkdir(parents=True, exist_ok=True)
items = []
for record in sorted(records, key=lambda r: r.get('order', 0)):
    item = {k: record[k] for k in KEEP if k in record}
    for suffix in ('', '-full'):
        name = f"{record['id']}{suffix}.webp"
        shutil.copy2(V9 / 'assets' / 'hubei' / name, out_dir / name)
    item['image'] = f"/collection/{record['id']}.webp"
    item['fullImage'] = f"/collection/{record['id']}-full.webp"
    colour = backdrops.get(record['id'], '#ffffff')
    item['dark'] = sum(int(colour[i:i + 2], 16) for i in (1, 3, 5)) < 3 * 90
    items.append(item)

(ROOT / 'src' / 'collection.json').write_text(json.dumps(items, ensure_ascii=False, indent=1), encoding='utf-8')
print(len(items), 'records;', sum(i['dark'] for i in items), 'on dark ground')
