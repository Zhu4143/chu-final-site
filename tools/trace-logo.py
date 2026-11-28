"""Trace the phoenix logo (black strokes on white) and build the site's logo from it. numpy + Pillow only.

    python -I tools/trace-logo.py source/logo/phoenix-logo.jpg

Blurs the bitmap a little (so the JPEG edges do not wobble), finds each stroke's outline at the 50 %
level with sub-pixel marching squares, simplifies it (Ramer–Douglas–Peucker) and draws smooth cubic
Béziers through it, keeping the sharp tips of the brush strokes as corners. Then, with the strokes in
brush order (STROKES: where each starts, when, for how long), it writes
  source/logo/strokes.json   the traced outlines (record)
  public/logo.svg            the logo in gold, for the header and the browser tab
  index.html                 the loader's drawing, between <!-- logo-draw --> and <!-- /logo-draw -->
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
GOLD = [(0, '#f7e3b2'), (.45, '#d9b072'), (1, '#9a6a35')]

# Brush order. Each traced stroke is found by its centre; its outline starts at the point nearest
# `start` (a brush tip), and the loader paints it from there over `dur` seconds after `at`.
# The pen runs once round the whole outline, so a stroke is fully painted about half way through.
STROKES = [
    dict(centre=(733, 407), start=(444, 146), at=.1, dur=1.7),    # crest, head, neck, body, down to the tail tip
    dict(centre=(606, 134), start=(430, 37), at=.45, dur=1.0),    # the upper crest feather
    dict(centre=(339, 308), start=(274, 88), at=.75, dur=1.1),    # upper wing
    dict(centre=(360, 475), start=(96, 294), at=.95, dur=1.1),    # middle wing
    dict(centre=(406, 781), start=(150, 553), at=1.2, dur=1.5),   # the long tail sweep and its inner curl
]
VIEW = 1000           # output viewBox is 0 0 VIEW VIEW, the logo centred with a small margin


def outline(ink):
    """Closed iso-lines at 0.5 of a float image (1 = ink), via marching squares with linear interpolation."""
    h, w = ink.shape
    a = np.pad(ink, 1)                      # pad with paper so every outline closes
    tl, tr, br, bl = a[:-1, :-1], a[:-1, 1:], a[1:, 1:], a[1:, :-1]
    code = (tl > .5) * 8 + (tr > .5) * 4 + (br > .5) * 2 + (bl > .5) * 1
    # Edge points: top (between tl,tr), right (tr,br), bottom (bl,br), left (tl,bl), in padded coords.
    def lerp(p, q):
        with np.errstate(divide='ignore', invalid='ignore'):
            return np.clip((.5 - p) / (q - p), 0, 1)
    ys, xs = np.nonzero((code > 0) & (code < 15))
    edges = {}
    def pt(y, x, e):
        if e == 0: return (x + lerp(tl[y, x], tr[y, x]), y)
        if e == 1: return (x + 1, y + lerp(tr[y, x], br[y, x]))
        if e == 2: return (x + lerp(bl[y, x], br[y, x]), y + 1)
        return (x, y + lerp(tl[y, x], bl[y, x]))
    # Segment table, oriented so ink is on the left.
    table = {1: [(3, 2)], 2: [(2, 1)], 3: [(3, 1)], 4: [(1, 0)], 5: [(3, 0), (1, 2)], 6: [(2, 0)], 7: [(3, 0)],
             8: [(0, 3)], 9: [(0, 2)], 10: [(0, 1), (2, 3)], 11: [(0, 1)], 12: [(1, 3)], 13: [(1, 2)], 14: [(2, 3)]}
    key = lambda y, x, e: {0: ('h', y, x), 1: ('v', y, x + 1), 2: ('h', y + 1, x), 3: ('v', y, x)}[e]
    nxt, where = {}, {}
    for y, x in zip(ys, xs):
        for e0, e1 in table[int(code[y, x])]:
            k0, k1 = key(y, x, e0), key(y, x, e1)
            nxt[k0] = k1
            where.setdefault(k0, pt(y, x, e0)); where.setdefault(k1, pt(y, x, e1))
    loops, seen = [], set()
    for start in nxt:
        if start in seen:
            continue
        loop, k = [], start
        while k not in seen and k in nxt:
            seen.add(k); loop.append(where[k]); k = nxt[k]
        if len(loop) > 8:
            loops.append(np.array(loop) - 1)  # undo the padding
    return loops


def rdp(points, eps):
    if len(points) < 3:
        return points
    a, b = points[0], points[-1]
    d = points - a
    ab = b - a
    n = np.hypot(*ab)
    dist = np.abs(ab[0] * d[:, 1] - ab[1] * d[:, 0]) / n if n else np.hypot(d[:, 0], d[:, 1])
    i = int(np.argmax(dist))
    if dist[i] > eps:
        return np.vstack([rdp(points[:i + 1], eps)[:-1], rdp(points[i:], eps)])
    return np.array([a, b])


def simplify_closed(loop, eps):
    # Split the ring at its two mutually farthest points so RDP keeps the shape's extremes.
    i = int(np.argmax(np.hypot(*(loop - loop[0]).T)))
    j = int(np.argmax(np.hypot(*(loop - loop[i]).T)))
    i, j = sorted((i, j))
    a = rdp(loop[i:j + 1], eps)
    b = rdp(np.vstack([loop[j:], loop[:i + 1]]), eps)
    return np.vstack([a[:-1], b[:-1]])


def bezier_path(pts, corner_deg=55):
    """Smooth closed path through `pts` (Catmull–Rom → cubic Bézier), with sharp corners kept sharp."""
    n = len(pts)
    prev, nxt = np.roll(pts, 1, 0), np.roll(pts, -1, 0)
    v1, v2 = pts - prev, nxt - pts
    cos = (v1 * v2).sum(1) / (np.hypot(*v1.T) * np.hypot(*v2.T) + 1e-9)
    corner = cos < np.cos(np.radians(corner_deg))
    tangent = (nxt - prev) / 6
    out = [f'M{pts[0][0]:.1f} {pts[0][1]:.1f}']
    for k in range(n):
        p0, p1 = pts[k], pts[(k + 1) % n]
        c1 = p0 + (0 if corner[k] else tangent[k])
        c2 = p1 - (0 if corner[(k + 1) % n] else tangent[(k + 1) % n])
        out.append(f'C{c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p1[0]:.1f} {p1[1]:.1f}')
    return ''.join(out) + 'Z'


def main():
    src = Path(sys.argv[1])
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / 'source' / 'logo' / 'strokes.json'
    img = Image.open(src).convert('L').filter(ImageFilter.GaussianBlur(1.3))
    ink = 1 - np.asarray(img, np.float32) / 255
    loops = outline(ink)
    ys, xs = np.nonzero(ink > .5)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    size = max(x1 - x0, y1 - y0) * 1.08
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    scale = VIEW / size
    strokes = []
    for loop in loops:
        area = .5 * np.sum(loop[:, 0] * np.roll(loop[:, 1], -1) - np.roll(loop[:, 0], -1) * loop[:, 1])
        if abs(area) < 60:
            continue
        pts = simplify_closed(loop, .55)
        pts = (pts - [cx, cy]) * scale + VIEW / 2
        c = pts.mean(0)
        strokes.append({'pts': pts.round(1).tolist(), 'area': round(abs(area) * scale * scale),
                        'centre': [round(c[0]), round(c[1])], 'hole': bool(area < 0)})
    out.parent.mkdir(parents=True, exist_ok=True)
    json.dump({'viewBox': f'0 0 {VIEW} {VIEW}', 'strokes': strokes}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    build(strokes)


def ordered(strokes):
    """The traced strokes in brush order, each path starting at its brush tip."""
    out = []
    for spec in STROKES:
        stroke = min(strokes, key=lambda s: np.hypot(*(np.array(s['centre']) - spec['centre'])))
        pts = np.array(stroke['pts'])
        k = int(np.argmin(np.hypot(*(pts - spec['start']).T)))
        out.append({**spec, 'd': bezier_path(np.roll(pts, -k, 0))})
    if len(out) != len(strokes):
        sys.exit(f'{len(strokes)} strokes traced, {len(out)} in STROKES: update STROKES')
    return out


def gradient(id_):
    stops = ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in GOLD)
    return f'<linearGradient id="{id_}" x1="0" y1="0" x2="{VIEW}" y2="{VIEW}" gradientUnits="userSpaceOnUse">{stops}</linearGradient>'


def build(strokes):
    strokes = ordered(strokes)
    paths = ''.join(f'<path d="{s["d"]}"/>' for s in strokes)
    (ROOT / 'public' / 'logo.svg').write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {VIEW} {VIEW}"><defs>{gradient("g")}</defs>'
        f'<g fill="url(#g)">{paths}</g></svg>\n', encoding='utf-8')

    # The loader: each stroke once, in <defs>, used four times — painted through a soft mask that a
    # wide pen reveals (ink), a thin light leading the pen (edge), light running round the outlines
    # while the page is still loading (flow), and a sheen sweeping across the finished logo.
    ids = [f'logo-s{i}' for i in range(len(strokes))]
    timing = lambda s: f'style="--at:{s["at"]}s;--dur:{s["dur"]}s"'
    defs = ''.join(f'<path id="{i}" d="{s["d"]}" pathLength="1"/>' for i, s in zip(ids, strokes))
    masks = ''.join(f'<mask id="{i}-m" maskUnits="userSpaceOnUse" x="0" y="0" width="{VIEW}" height="{VIEW}">'
                    f'<use href="#{i}" class="logo-pen" {timing(s)}/></mask>' for i, s in zip(ids, strokes))
    every = ''.join(f'<use href="#{i}"/>' for i in ids)
    svg = (f'<svg class="logo-draw" width="240" height="240" viewBox="0 0 {VIEW} {VIEW}" aria-hidden="true"><defs>{gradient("logo-gold")}'
           '<linearGradient id="logo-sheen-g"><stop offset="0" stop-color="#fff4da" stop-opacity="0"/>'
           '<stop offset=".5" stop-color="#fff8ea" stop-opacity=".9"/><stop offset="1" stop-color="#fff4da" stop-opacity="0"/></linearGradient>'
           '<filter id="logo-soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="7"/></filter>'
           f'{defs}{masks}<mask id="logo-all" maskUnits="userSpaceOnUse" x="0" y="0" width="{VIEW}" height="{VIEW}"><g fill="#fff">{every}</g></mask></defs>'
           '<g class="logo-ink" fill="url(#logo-gold)">'
           + ''.join(f'<use href="#{i}" mask="url(#{i}-m)"/>' for i in ids) + '</g>'
           '<g class="logo-edge">' + ''.join(f'<use href="#{i}" {timing(s)}/>' for i, s in zip(ids, strokes)) + '</g>'
           f'<g class="logo-flow">{every}</g>'
           f'<g mask="url(#logo-all)"><g transform="rotate(24 {VIEW / 2} {VIEW / 2})"><rect class="logo-sheen" x="-700" y="-300" width="360" height="1600" fill="url(#logo-sheen-g)"/></g></g>'
           '</svg>')
    index = ROOT / 'index.html'
    html = index.read_text(encoding='utf-8')
    a, b = html.index('<!-- logo-draw -->') + len('<!-- logo-draw -->'), html.index('<!-- /logo-draw -->')
    index.write_text(html[:a] + svg + html[b:], encoding='utf-8')
    print('public/logo.svg', (ROOT / 'public' / 'logo.svg').stat().st_size, 'bytes; loader drawing', len(svg), 'chars')


if __name__ == '__main__':
    main()
