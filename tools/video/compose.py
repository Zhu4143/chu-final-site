"""
Edit the intro video: captured takes (work/video/frames/<take>/), the copy (script.json, set as
animated on-screen type, no voice), the music (9月27日.mp3), cut and hit on its beat grid. Writes work/video/picture.mp4 (silent),
work/video/sound.wav and the final MP4.

Beat grid: 112.92 BPM, first beat .186 s, the drop on the downbeat at 15.064 s, a bar = 2.125 s.

    python -I tools/video/compose.py <music.mp3> <out.mp4>
"""
import json
import math
import os
import subprocess
import sys
import wave

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))          # chu-final-site
WORK = os.path.join(os.path.dirname(ROOT), 'work', 'video')
FRAMES = os.path.join(WORK, 'frames')
W, H, FPS = 1920, 1080, 30
BEAT = 60 / 112.92
BAR = BEAT * 4
DROP = 15.064
END = 79.5
HIT = 75.63                                            # the last big hit: the end card


def bar(j):
    return DROP + BAR * j


# The takes, in music seconds (takes.mjs captured exactly these stretches).
TAKES = [('intro', 0, DROP), ('story', DROP, bar(7)), ('museum', bar(7), bar(8)), ('phones', bar(8), bar(14)),
         ('pods', bar(14), bar(16)), ('watches', bar(16), bar(20)), ('volume', bar(20), bar(24)), ('finale', bar(24), END)]
# A giant brush character slams in on each bar after the drop.
GLYPHS = {0: '散', 1: '纹', 2: '鼓', 3: '豆', 4: '印', 5: '归', 6: '鉴', 7: '器',
          8: '绘', 9: '附', 10: '漆', 11: '列', 12: '选', 13: '转', 14: '合', 15: '陈',
          16: '织', 17: '环', 18: '佩', 19: '展', 20: '藏', 21: '物', 22: '述', 23: '我'}
# Section starts get a bigger flash and a boom.
SECTIONS = [DROP, bar(8), bar(16), bar(20), bar(24)]
FONT_BRUSH = r'C:\Windows\Fonts\STXINGKA.TTF'
FONT_SERIF = r'C:\Windows\Fonts\STZHONGS.TTF'
GOLD = np.array([255, 196, 120], np.float32)


def ease(x):
    x = min(1, max(0, x))
    return x * x * (3 - 2 * x)


def env(t, at, attack, decay):
    """0 → 1 over `attack` from `at`, then down over `decay`."""
    d = t - at
    if d < 0:
        return 0.0
    if d < attack:
        return d / attack
    return math.exp(-(d - attack) / decay)


def frame_of(t):
    for name, a, b in TAKES:
        if a <= t < b:
            path = os.path.join(FRAMES, name, 'f%04d.jpg' % min(int(round((t - a) * FPS)), int(round((b - a) * FPS)) - 1))
            return name, path
    return None, None


# ---------- overlays, rendered once ----------
def glyph_image(ch, size=760):
    font = ImageFont.truetype(FONT_BRUSH, size)
    box = font.getbbox(ch)
    img = Image.new('L', (box[2] - box[0] + 40, box[3] - box[1] + 40))
    ImageDraw.Draw(img).text((20 - box[0], 20 - box[1]), ch, font=font, fill=255)
    return img


def text_image(text, size, font=FONT_SERIF, spacing=0.12):
    f = ImageFont.truetype(font, size)
    widths = [f.getlength(c) for c in text]
    w = int(sum(widths) + spacing * size * (len(text) - 1)) + 40
    img = Image.new('L', (w, int(size * 1.5)))
    d = ImageDraw.Draw(img)
    x = 20
    for c, cw in zip(text, widths):
        d.text((x, int(size * .2)), c, font=f, fill=255)
        x += cw + spacing * size
    return img


def gradient(stops, width, angle_deg, period):
    """A CSS-like linear gradient (stops: [(pos, '#rrggbb')]) as a function of the shift along it."""
    xs = np.array([p for p, _ in stops], np.float32)
    cols = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for _, c in stops], np.float32)

    def at(h, w, shift):
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        a = math.radians(angle_deg - 90)
        u = ((xx * math.cos(a) + yy * math.sin(a)) / (w * period) + shift) % 1
        return np.stack([np.interp(u, xs, cols[:, c]) for c in range(3)], -1)
    return at


def make_title_card(masks, w, h):
    """楚凤新生 as on the page: black lacquer body, flowing vermilion, gold line with a travelling glint."""
    body = gradient([(0, '#3a1910'), (.6, '#120806'), (1, '#070303')], w, 105, 1.0)(h, w, 0)
    red = gradient([(0, '#5e0c05'), (.22, '#a3240f'), (.38, '#e2482a'), (.47, '#ff8a4c'), (.56, '#d63c22'), (.74, '#8f1c0b'), (1, '#5e0c05')], w, 115, 2.8)
    gold = gradient([(0, '#6e4a22'), (.26, '#b88a4c'), (.4, '#e9c88c'), (.47, '#fff7e2'), (.51, '#ffe0a0'), (.6, '#c99a58'), (.8, '#7d5428'), (1, '#6e4a22')], w, 100, 3.2)
    alpha = np.maximum.reduce([masks['body'], masks['red'], masks['gold']])

    def card(k):
        rgb = body * masks['body'][:, :, None]
        r = masks['red'][:, :, None]
        rgb = rgb * (1 - r) + red(h, w, -.1 + k * .08) * r
        g = masks['gold'][:, :, None]
        rgb = rgb * (1 - g) + gold(h, w, -.35 + k * .22) * g
        return rgb, alpha
    return card


def copy_line(text, size=58, spacing=.16):
    """One line of copy as per-character masks: (x offset from the line's centre, mask, glow)."""
    font = ImageFont.truetype(FONT_SERIF, size)
    widths = [font.getlength(c) for c in text]
    total = sum(widths) + spacing * size * (len(text) - 1)
    chars, x = [], -total / 2
    for c, cw in zip(text, widths):
        m = Image.new('L', (int(size * 1.4), int(size * 1.5)))
        ImageDraw.Draw(m).text((int(size * .2), int(size * .2)), c, font=font, fill=255)
        chars.append((x + cw / 2, m, m.filter(ImageFilter.GaussianBlur(7))))
        x += cw + spacing * size
    return chars


def paste_add(base, mask, colour, cx, cy, alpha, scale=1.0, glow=0.0):
    """Additive gold-ish layer from an L mask, centred on (cx, cy)."""
    if alpha <= 0.003:
        return
    m = mask if scale == 1 else mask.resize((max(1, int(mask.width * scale)), max(1, int(mask.height * scale))), Image.BILINEAR)
    if glow:
        m = Image.blend(m, m.filter(ImageFilter.GaussianBlur(18)), glow)
    x0, y0 = int(cx - m.width / 2), int(cy - m.height / 2)
    xa, ya, xb, yb = max(0, x0), max(0, y0), min(W, x0 + m.width), min(H, y0 + m.height)
    if xb <= xa or yb <= ya:
        return
    a = np.asarray(m, np.float32)[ya - y0:yb - y0, xa - x0:xb - x0, None] / 255 * alpha
    base[ya:yb, xa:xb] += a * colour


def paste_over(base, mask, colour, cx, cy, alpha):
    """Normal blend of a solid colour through an L mask (subtitles)."""
    if alpha <= 0.003:
        return
    x0, y0 = int(cx - mask.width / 2), int(cy - mask.height / 2)
    a = np.asarray(mask, np.float32)[:, :, None] / 255 * alpha
    region = base[y0:y0 + mask.height, x0:x0 + mask.width]
    region[:] = region * (1 - a) + colour * a


def main(music, out):
    script = json.load(open(os.path.join(HERE, 'script.json'), encoding='utf-8'))
    # Each line stays up long enough to read (about 5 characters a second), until the next.
    copy = []
    for i, line in enumerate(script):
        nxt = script[i + 1]['at'] if i + 1 < len(script) else HIT
        copy.append((line['at'], min(line['at'] + .9 + .2 * len(line['text']), nxt - .3), copy_line(line['text'])))
    glyphs = {j: glyph_image(c) for j, c in GLYPHS.items()}

    # The end card: the page's own title, its three masks coloured as the page's CSS does.
    tw = 1150
    masks = {}
    for n in ('body', 'red', 'gold'):
        im = Image.open(os.path.join(ROOT, 'public', f'title-{n}.png')).convert('RGBA')
        th = int(im.height * tw / im.width)
        masks[n] = np.asarray(im.resize((tw, th), Image.LANCZOS), np.float32)[:, :, 3] / 255
    title_card = make_title_card(masks, tw, th)
    card_en = text_image('CHU  ·  PHOENIX  REBORN', 30, FONT_SERIF, 0.35)
    card_line = text_image('光散为尘  聚而为器', 40)

    enc = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
                            '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17',
                            '-pix_fmt', 'yuv420p', os.path.join(WORK, 'picture.mp4')], stdin=subprocess.PIPE)
    rng = np.random.default_rng(7)
    prev = None
    total = int(END * FPS)
    for f in range(total):
        t = f / FPS
        name, path = frame_of(min(t, HIT - 1e-3) if t >= HIT else t)
        img = Image.open(path).convert('RGB')

        # --- camera: a slow push per bar, a punch on every beat after the drop, bigger on the bar ---
        j = math.floor((t - DROP) / BAR) if t >= DROP else -1
        bar_t = (t - bar(j)) / BAR if j >= 0 else t / DROP
        zoom = 1 + .035 * bar_t if j >= 0 else 1 + .07 * ease(t / DROP)
        beat_k = math.floor((t - .186) / BEAT)
        tb = .186 + beat_k * BEAT
        if DROP <= t < HIT:
            zoom += .012 * env(t, tb, .02, .14) + .03 * env(t, bar(j), .02, .2)
        shake = 0
        for s in SECTIONS + [HIT]:
            shake += 14 * env(t, s, .01, .25)
        if zoom != 1 or shake:
            dx, dy = (rng.normal(0, shake), rng.normal(0, shake)) if shake > .5 else (0, 0)
            cw, ch = W / zoom, H / zoom
            x0, y0 = (W - cw) / 2 + dx, (H - ch) / 2 + dy
            img = img.transform((W, H), Image.EXTENT, (x0, y0, x0 + cw, y0 + ch), Image.BILINEAR)
        a = np.asarray(img, np.float32)

        # --- rewind: echo trails while the story runs back to the title ---
        if bar(24) <= t < bar(24) + 2.2 and prev is not None:
            k = .62 * (1 - ease((t - bar(24)) / 2.2))
            a = np.maximum(a, prev * k)

        # --- chromatic split on the big hits ---
        split = sum(int(16 * env(t, s, .01, .18)) for s in SECTIONS + [HIT]) + int(5 * env(t, tb, .01, .08) * (DROP <= t < HIT))
        if split:
            a[:, :, 0] = np.roll(a[:, :, 0], -split, axis=1)
            a[:, :, 2] = np.roll(a[:, :, 2], split, axis=1)

        # --- giant brush character per bar ---
        if 0 <= j < 24 and j in glyphs:
            k = t - bar(j)
            slam = 1 + .5 * math.exp(-k / .09)
            alpha = .5 * math.exp(-k / .1) + .13 * (1 - ease(k / BAR))
            paste_add(a, glyphs[j], GOLD, W * .62, H * .52, alpha, slam * .95, glow=.35)

        # --- flashes: the drop and sections strong, every bar soft ---
        flash = sum((.7 if s == DROP else .45) * env(t, s, .015, .2) for s in SECTIONS) + (.14 * env(t, bar(j), .01, .1) if j >= 0 and t < HIT else 0)
        if flash > .003:
            a += flash * np.array([255, 226, 180], np.float32)

        # --- the end card ---
        if t >= HIT:
            k = t - HIT
            dim = min(1, .35 + k * 2)
            a *= (1 - dim)
            s = 1.06 - .06 * ease(k / .5)
            rgb, al = title_card(k)
            if s != 1:
                size = (int(tw * s), int(th * s))
                rgb = np.asarray(Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).resize(size, Image.BILINEAR), np.float32)
                al = np.asarray(Image.fromarray((al * 255).astype(np.uint8)).resize(size, Image.BILINEAR), np.float32) / 255
            al = al[:, :, None] * min(1, k * 4)
            x0, y0 = int(W / 2 - rgb.shape[1] / 2), int(H * .44 - rgb.shape[0] / 2)
            reg = a[y0:y0 + rgb.shape[0], x0:x0 + rgb.shape[1]]
            reg[:] = reg * (1 - al) + rgb * al
            paste_over(a, card_line, np.array([236, 214, 178], np.float32), W / 2, H * .44 + th / 2 + 70, min(1, max(0, (k - .5) * 2.5)))
            paste_over(a, card_en, np.array([200, 160, 100], np.float32), W / 2, H * .44 + th / 2 + 135, min(1, max(0, (k - .8) * 2.5)) * .8)
            a += .6 * env(t, HIT, .01, .25) * np.array([255, 226, 180], np.float32)

        # --- the copy: characters rise in one by one, glow, and leave together ---
        for sa, sb, chars in copy:
            if sa <= t <= sb + .45:
                leave = 1 - ease((t - sb) / .45)
                for k, (cx, mask, glow) in enumerate(chars):
                    ck = ease((t - sa - k * .045) / .38)
                    if ck <= 0:
                        continue
                    y = H - 150 + 22 * (1 - ck) - 10 * (1 - leave)
                    paste_over(a, glow, np.array([0, 0, 0], np.float32), W / 2 + cx, y, ck * leave * .8)
                    paste_add(a, glow, np.array([255, 170, 80], np.float32), W / 2 + cx, y, ck * leave * .35 * (1 + 1.5 * (1 - ck)))
                    paste_over(a, mask, np.array([250, 236, 208], np.float32), W / 2 + cx, y, ck * leave)

        # --- vignette, fade in from black, fade out ---
        fade = ease(t / 1.6) * (1 - ease((t - (END - 1.4)) / 1.4))
        a *= fade
        prev = a.copy()
        enc.stdin.write(np.clip(a, 0, 255).astype(np.uint8).tobytes())
        if f % 150 == 0:
            print(f'{f}/{total}', name, flush=True)
    enc.stdin.close()
    enc.wait()
    sound(music)
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', os.path.join(WORK, 'picture.mp4'),
                    '-i', os.path.join(WORK, 'sound.wav'), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest',
                    '-movflags', '+faststart', out], check=True)
    print('wrote', out)


# ---------- sound ----------
SR = 48000


def sfx():
    """Synthesised hits: a noise riser into the drop, low booms on the section starts and the end hit."""
    n = int(END * SR)
    y = np.zeros(n, np.float32)
    rng = np.random.default_rng(3)

    def boom(at, gain):
        k = np.arange(int(1.6 * SR)) / SR
        f = 34 + 70 * np.exp(-k * 9)
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-k * 2.6)
        s += rng.normal(0, 1, len(k)) * np.exp(-k * 28) * .35
        i = int(at * SR)
        y[i:i + len(s)] += (s * gain)[:max(0, min(len(s), n - i))]

    # Riser: noise through a rising band, the last 2.1 s before the drop.
    a, b = int((DROP - 2.1) * SR), int(DROP * SR)
    noise = rng.normal(0, 1, b - a)
    k = np.linspace(0, 1, b - a)
    spec = np.fft.rfft(noise)
    freqs = np.fft.rfftfreq(b - a, 1 / SR)
    riser = np.zeros(b - a)
    for c in range(8):  # piecewise band sweep
        lo, hi = c * (b - a) // 8, (c + 1) * (b - a) // 8
        centre = 300 * (2 ** (c * .7))
        band = np.fft.irfft(spec * np.exp(-((freqs - centre) / (centre * .6)) ** 2), b - a)
        riser[lo:hi] = band[lo:hi]
    y[a:b] += (riser / (np.abs(riser).max() + 1e-9) * (k ** 2.2) * .45).astype(np.float32)
    for s in SECTIONS:
        boom(s, .9 if s == DROP else .6)
    boom(HIT, 1.0)
    return y


def sound(music):
    tmp = os.path.join(WORK, 'mix')
    os.makedirs(tmp, exist_ok=True)
    sf = os.path.join(tmp, 'sfx.wav')
    y = sfx()
    with wave.open(sf, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes())
    inputs = ['-i', music, '-i', sf]
    graph = ';'.join([
        # Music: fade in (its opening starts at full level), out after the last hit.
        f"[0:a]aresample={SR},atrim=0:{END},afade=t=in:st=0:d=4.5,afade=t=out:st={HIT + .9}:d={END - HIT - .9},volume=0.9[m]",
        f"[1:a]aresample={SR},volume=0.8,pan=stereo|c0=c0|c1=c0[fx]",
        "[m][fx]amix=inputs=2:normalize=0,alimiter=limit=0.95,loudnorm=I=-14:TP=-1:LRA=11[out]",
    ])
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *inputs, '-filter_complex', graph,
                    '-map', '[out]', '-ar', str(SR), '-ac', '2', os.path.join(WORK, 'sound.wav')], check=True)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
