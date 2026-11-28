"""
Import the Watch Ultra 2 band packs into the page. Reads only; never changes the packs.

  WatchUltra2-表带拉直动画-20261031.zip  four animated GLBs (~30 MB each): watch, band, Band_* clips
  → public/models/watch-ultra2.glb   the black-gold GLB with the band images re-encoded (JPEG
                               colour, smaller MR), the two alpha variants pointing at the colour
                               image, unused images dropped (~21 MB, ~16 MB of it geometry and the
                               five unroll morphs; meshopt compression would shrink that further)
  → public/watch/<id>/base.jpg, mr.png    each style's band colour and roughness/metal
  → public/watch/alpha-a.png, alpha-b.png the two see-through masks (the same for every style)

Usage: python -I tools/import-watch.py <animation zip> <work dir>
"""
import io
import json
import os
import struct
import sys
import zipfile

from PIL import Image

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STYLES = ['01-black-gold', '02-ivory-red', '03-red-cloud', '04-jade-bronze']


def read_glb(data):
    n = struct.unpack('<I', data[12:16])[0]
    j = json.loads(data[20:20 + n])
    m = struct.unpack('<I', data[20 + n:24 + n])[0]
    return j, bytearray(data[28 + n:28 + n + m])


def write_glb(j, binary):
    while len(binary) % 4:
        binary += b'\0'
    j['buffers'] = [{'byteLength': len(binary)}]
    text = json.dumps(j, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 28 + len(text) + len(binary))
    return out + struct.pack('<II', len(text), 0x4E4F534A) + text + struct.pack('<II', len(binary), 0x004E4942) + bytes(binary)


def image(j, binary, i):
    v = j['bufferViews'][j['images'][i]['bufferView']]
    o = v.get('byteOffset', 0)
    return Image.open(io.BytesIO(bytes(binary[o:o + v['byteLength']])))


def encode(img, fmt, **kw):
    b = io.BytesIO()
    img.save(b, fmt, **kw)
    return b.getvalue()


def roles(j, sid):
    names = {im.get('name'): i for i, im in enumerate(j['images'])}
    return names[f'{sid}-basecolor'], names[f'{sid}-basecolor-Image_22'], names[f'{sid}-basecolor-Image_25'], names[f'{sid}-metallic-roughness']


def main(zip_path, work):
    os.makedirs(work, exist_ok=True)
    out = os.path.join(HERE, 'public', 'watch')
    os.makedirs(out, exist_ok=True)
    with zipfile.ZipFile(zip_path) as z:
        files = {i.filename.rsplit('/', 1)[-1]: i for i in z.infolist()}
        for k, sid in enumerate(STYLES):
            j, binary = read_glb(z.read(files[f'{sid}-animated.glb']))
            base, va, vb, mr = roles(j, sid)
            colour, rough = image(j, binary, base).convert('RGB'), image(j, binary, mr).convert('RGB')
            os.makedirs(os.path.join(out, sid), exist_ok=True)
            colour.save(os.path.join(out, sid, 'base.jpg'), quality=88)
            rough.resize((512, 2048), Image.LANCZOS).save(os.path.join(out, sid, 'mr.png'), optimize=True)
            if k:
                print('style', sid)
                continue
            # The alpha masks are the same for every style.
            for name, i in (('alpha-a', va), ('alpha-b', vb)):
                image(j, binary, i).getchannel('A').resize((512, 2048), Image.LANCZOS).save(os.path.join(out, f'{name}.png'), optimize=True)
            # The hero GLB: colour as JPEG (one image for all three band textures), MR smaller.
            for t in j['textures']:
                if t['source'] in (va, vb):
                    t['source'] = base
            for i, data, mime in ((base, encode(colour, 'JPEG', quality=88), 'image/jpeg'),
                                  (mr, encode(rough.resize((512, 2048), Image.LANCZOS), 'PNG', optimize=True), 'image/png')):
                o = len(binary)
                binary += data
                while len(binary) % 4:
                    binary += b'\0'
                j['bufferViews'].append({'buffer': 0, 'byteOffset': o, 'byteLength': len(data)})
                j['images'][i] = {'name': j['images'][i].get('name'), 'mimeType': mime, 'bufferView': len(j['bufferViews']) - 1}
            with open(os.path.join(work, 'watch-base.glb'), 'wb') as f:
                f.write(write_glb(j, binary))
            prune(os.path.join(work, 'watch-base.glb'), os.path.join(HERE, 'public', 'models', 'watch-ultra2.glb'))
            print('hero', sid)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])


def prune(path_in, path_out):
    """Drop images no texture uses and repack the binary with only referenced buffer views."""
    with open(path_in, 'rb') as f:
        j, binary = read_glb(f.read())
    used = sorted({t['source'] for t in j['textures']})
    remap = {old: new for new, old in enumerate(used)}
    j['images'] = [j['images'][i] for i in used]
    for t in j['textures']:
        t['source'] = remap[t['source']]
    views = set()
    for a in j['accessors']:
        if 'bufferView' in a:
            views.add(a['bufferView'])
        if 'sparse' in a:
            views.add(a['sparse']['indices']['bufferView'])
            views.add(a['sparse']['values']['bufferView'])
    views |= {im['bufferView'] for im in j['images']}
    order = sorted(views)
    vmap, out = {}, bytearray()
    new_views = []
    for old in order:
        v = j['bufferViews'][old]
        o = v.get('byteOffset', 0)
        while len(out) % 4:
            out += b'\0'
        nv = dict(v, byteOffset=len(out))
        out += binary[o:o + v['byteLength']]
        vmap[old] = len(new_views)
        new_views.append(nv)
    j['bufferViews'] = new_views
    for a in j['accessors']:
        if 'bufferView' in a:
            a['bufferView'] = vmap[a['bufferView']]
        if 'sparse' in a:
            a['sparse']['indices']['bufferView'] = vmap[a['sparse']['indices']['bufferView']]
            a['sparse']['values']['bufferView'] = vmap[a['sparse']['values']['bufferView']]
    for im in j['images']:
        im['bufferView'] = vmap[im['bufferView']]
    with open(path_out, 'wb') as f:
        f.write(write_glb(j, out))
