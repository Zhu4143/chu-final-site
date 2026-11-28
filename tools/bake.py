"""Bake every particle target the scroll page uses. Sources are read only.

Record (16 bytes, little-endian), N records per file, read by src/targets.js:
  int16 x,y,z  (normalised to [-1, 1])  | uint8 r,g,b (sRGB) | int8 nx,ny,nz | uint8 group | 3 pad

  vessel.bin  real surface samples of the phoenix vessel GLB (+ lid artwork, as in the museum)
  drum.bin    real surface samples of the paired-bird drum GLB
  lid.bin     the vessel's lid pattern laid flat
  dou.bin     the 云鸟漆豆 graphic from the team's typographic poster
  seal.bin    楚凤新生 split into a 2 x 2 seal; group = reading order (楚 凤 新 生, frame = 4)
"""
import io, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT.parent
MODELS = ROOT / 'public' / 'models'
VESSEL = MODELS / 'optimized' / '443de8b2043b83fd64343c3fc50fd493.glb'
DRUM = MODELS / 'optimized' / '71bf882148d432633b0fddad0f2e668d.glb'
LID = MODELS / 'user-supplied' / 'phoenix-vessel-lid-albedo-v1.png'
DOU = WORK / 'deliveries' / '2026-10-29-海报PS分层' / '追加两处金线镂空' / '中央纹样字_追加两处透明.png'
TITLE = ROOT / 'source' / 'chufeng-xinsheng-gpt.webp'
SEAL_V2 = ROOT / 'source' / 'seal-v2.jpg'
# Same projection as src/viewer/catalog.js -> lidArtwork.
LID_CENTER, LID_RADIUS, LID_HEIGHT = (-.00066, -.0193), (.402, .411), (.815, .84)
N = int(sys.argv[1]) if len(sys.argv) > 1 else 160_000
rng = np.random.default_rng(20261030)
RECORD = np.dtype([('p', '<i2', 3), ('c', 'u1', 3), ('n', 'i1', 3), ('g', 'u1'), ('pad', 'u1', 3)])


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def read_glb(path):
    data = path.read_bytes()
    jlen = struct.unpack('<I', data[12:16])[0]
    gltf = json.loads(data[20:20 + jlen])
    blob = data[20 + jlen + 8:]

    def view(i):
        v = gltf['bufferViews'][i]
        o = v.get('byteOffset', 0)
        return blob[o:o + v['byteLength']], v.get('byteStride')

    def accessor(i):
        a = gltf['accessors'][i]
        raw, stride = view(a['bufferView'])
        comps = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        dtype = np.dtype({5125: np.uint32, 5123: np.uint16, 5126: np.float32}[a['componentType']])
        arr = np.ndarray((a['count'], comps), dtype=dtype, buffer=raw, offset=a.get('byteOffset', 0),
                         strides=(stride or dtype.itemsize * comps, dtype.itemsize))
        return np.array(arr)

    prim = gltf['meshes'][0]['primitives'][0]
    pos = accessor(prim['attributes']['POSITION']).astype(np.float64)
    nor = accessor(prim['attributes']['NORMAL']).astype(np.float64)
    uv = accessor(prim['attributes']['TEXCOORD_0']).astype(np.float64)
    idx = accessor(prim['indices']).reshape(-1, 3)
    mat = gltf['materials'][prim['material']]
    tex = gltf['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]
    raw, _ = view(gltf['images'][tex['source']]['bufferView'])
    image = np.asarray(Image.open(io.BytesIO(raw)).convert('RGB'), dtype=np.float64) / 255
    return pos, nor, uv, idx, image


def sample_image(image, u, v):
    h, w, _ = image.shape  # glTF UV origin is the image's top-left (flipY = false).
    x = np.clip((u % 1) * (w - 1), 0, w - 1).astype(int)
    y = np.clip((v % 1) * (h - 1), 0, h - 1).astype(int)
    return image[y, x]


def bake_model(path, lid=False):
    pos, nor, uv, idx, base = read_glb(path)
    a, b, c = pos[idx[:, 0]], pos[idx[:, 1]], pos[idx[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1) * .5
    tri = rng.choice(len(idx), size=N, p=area / area.sum())
    r, s = np.sqrt(rng.random(N)), rng.random(N)
    w = np.stack([1 - r, r * (1 - s), r * s], 1)
    t = idx[tri]
    p = sum(pos[t[:, k]] * w[:, k:k + 1] for k in range(3))
    n = sum(nor[t[:, k]] * w[:, k:k + 1] for k in range(3))
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    tuv = sum(uv[t[:, k]] * w[:, k:k + 1] for k in range(3))
    color = sample_image(base, tuv[:, 0], tuv[:, 1])
    if lid:  # same mask as src/viewer/lid-artwork.js -> lidSample()
        art = np.asarray(Image.open(LID).convert('RGB'), dtype=np.float64) / 255
        lx = (p[:, 0] - LID_CENTER[0]) / LID_RADIUS[0]
        ly = (p[:, 1] - LID_CENTER[1]) / LID_RADIUS[1]
        mask = (1 - smooth(.97, 1.02, np.hypot(lx, ly))) * smooth(*LID_HEIGHT, -p[:, 2]) * smooth(.02, .32, -n[:, 2])
        color = color * (1 - mask[:, None]) + sample_image(art, lx * .49 + .5, ly * .49 + .5) * mask[:, None]
    # Node rotation is +90deg about X: world = (x, -z, y).
    world = np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)
    wn = np.stack([n[:, 0], -n[:, 2], n[:, 1]], 1)
    lo, hi = world.min(0), world.max(0)
    world -= (lo + hi) / 2
    world /= np.abs(world).max()
    return world, color, wn, np.zeros(N)


def sample_flat(rgb, weight, count, depth):
    """Pick pixels in proportion to weight; returns x, y in pixels plus colours."""
    flat = weight.ravel() / weight.sum()
    pick = rng.choice(flat.size, size=count, p=flat)
    py, px = np.divmod(pick, weight.shape[1])
    color = rgb[py, px]
    z = depth[py, px] + rng.normal(0, .006, count)
    return px + rng.random(count), py + rng.random(count), color, z


def normalise(x, y, w, h):
    half = max(w, h) / 2
    return (x - w / 2) / half, -(y - h / 2) / half


def inks(rgb):
    """Gold line, vermilion band and black lacquer of the team's lettering."""
    mx, mn = rgb.max(2), rgb.min(2)
    sat = (mx - mn) / (mx + 1e-6)
    gold = (rgb[..., 0] > .55) & (rgb[..., 1] > .4) & (rgb[..., 2] < rgb[..., 1]) & (sat < .62)
    red = ~gold & (rgb[..., 0] > .35) & (rgb[..., 0] > rgb[..., 1] * 1.6)
    return gold, red


def bake_lid():
    lid = np.asarray(Image.open(LID).convert('RGB'), dtype=np.float64) / 255
    h, w, _ = lid.shape
    yy, xx = np.mgrid[0:h, 0:w]
    radius = np.hypot((xx + .5) / w * 2 - 1, (yy + .5) / h * 2 - 1)
    mx, mn = lid.max(2), lid.min(2)
    sat = (mx - mn) / (mx + 1e-6)
    # Painted red/gold strokes carry the pattern; the black lacquer keeps a faint disc.
    weight = np.where(radius < .985, .045 + (sat * mx) ** 1.6 * 3.2, 0)
    x, y, color, z = sample_flat(lid, weight, N, (lid.mean(2) - .25) * .05)
    x, y = normalise(x, y, w, h)
    return np.stack([x, y, z], 1), color, np.tile([0, 0, 1.], (N, 1)), np.zeros(N)


def bake_dou():
    im = Image.open(DOU).convert('RGBA')
    im.thumbnail((1400, 1400))
    arr = np.asarray(im, dtype=np.float64) / 255
    rgb, alpha = arr[..., :3], arr[..., 3]
    gold, red = inks(rgb)
    weight = np.where(alpha > .5, np.where(gold, 1.25, np.where(red, .62, .12)), 0)
    x, y, color, z = sample_flat(rgb, weight, N, np.where(gold, .03, np.where(red, .012, -.01)))
    color = np.where(gold[(y.astype(int), x.astype(int))][:, None], np.clip(color * 1.25, 0, 1), color)
    x, y = normalise(x, y, im.width, im.height)
    return np.stack([x, y, z], 1), color, np.tile([0, 0, 1.], (N, 1)), np.zeros(N)


def bake_seal():
    """The 楚凤新生 seal, sampled straight off the stamped artwork in source/seal-v2.jpg.

    The old version retyped the four glyphs into cells and drew its own border. This reads the
    actual seal instead: the red impression is the ink, the frame is told apart by being close to
    the impression's edge, and the cells are found by quadrant — 楚 top right, 凤 below it, 新 and
    生 on the left, which is the order targets.js walks them in (and stamps the border last).
    """
    a = np.asarray(Image.open(SEAL_V2).convert('RGB'), dtype=np.float64) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    red = (r > .30) & (r - g > .12) & (r - b > .12)          # 朱砂印泥，纸底是米色
    ys, xs = np.nonzero(red)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    red, rgb = red[y0:y1, x0:x1], a[y0:y1, x0:x1]
    h, w = red.shape

    edge = np.zeros_like(red)
    m = 30
    edge[:m, :] = edge[-m:, :] = True
    edge[:, :m] = edge[:, -m:] = True
    frame = red & edge

    idx = np.flatnonzero(red.ravel())
    pick = rng.choice(idx, N, replace=False)
    px, py = pick % w, pick // w
    # A quarter-pixel of jitter only: enough to break banding, not enough to blur the strokes.
    jx, jy = (rng.random(N) - .5) * .5, (rng.random(N) - .5) * .5

    half = max(w, h) / 2
    cx, cy = w / 2, h / 2
    x = (px + jx - cx) / half
    y = (cy - (py + jy)) / half
    pos = np.stack([x, y, .012 + rng.normal(0, .006, N)], 1) / 1.06

    # The impression scans a touch brick-red; pull the blue back and lift the whole thing so the
    # seal reads as vermilion paste under the bloom rather than dried brown.
    tint = np.array([1.08, .99, .82])
    colour = np.clip(rgb[py, px] * tint * rng.uniform(.9, 1.06, (N, 1)), 0, 1)

    g_out = np.empty(N, dtype=np.int64)
    in_frame = frame[py, px]
    g_out[in_frame] = 4
    right, upper = px[~in_frame] > cx, py[~in_frame] < cy
    g_out[~in_frame] = np.where(right, np.where(upper, 0, 1), np.where(upper, 2, 3))

    # Open the seal up: pull each of the four glyphs 7% toward its own centre, leaving the frame
    # where it is — just enough to open the tight edge the scan has, not enough to break the
    # four cells apart into separate squares.
    for gi in range(4):
        m = g_out == gi
        if m.any():
            mx, my = pos[m, 0].mean(), pos[m, 1].mean()
            pos[m, 0] = mx + (pos[m, 0] - mx) * .955
            pos[m, 1] = my + (pos[m, 1] - my) * .955

    normal = np.tile([0., 0., 1.], (N, 1))
    order = rng.permutation(N)
    return pos[order], colour[order], normal[order], g_out[order]


def write(name, p, color, n, group):
    rec = np.zeros(N, dtype=RECORD)
    rec['p'] = np.round(np.clip(p, -1, 1) * 32767)
    rec['c'] = np.round(np.clip(color, 0, 1) * 255)
    rec['n'] = np.round(np.clip(n, -1, 1) * 127)
    rec['g'] = group
    path = ROOT / 'public' / 'data' / f'{name}.bin'
    path.write_bytes(rec.tobytes())
    print(f'{path.name}: {N} points, {path.stat().st_size / 1e6:.2f} MB')


if __name__ == '__main__':
    (ROOT / 'public' / 'data').mkdir(parents=True, exist_ok=True)
    # `python tools/bake.py 160000 seal` re-bakes only the seal, leaving the other targets alone.
    only = sys.argv[2] if len(sys.argv) > 2 else None
    if only in (None, 'vessel'): write('vessel', *bake_model(VESSEL, lid=True))
    if only in (None, 'drum'): write('drum', *bake_model(DRUM))
    if only in (None, 'lid'): write('lid', *bake_lid())
    if only in (None, 'dou'): write('dou', *bake_dou())
    if only in (None, 'seal'): write('seal', *bake_seal())
