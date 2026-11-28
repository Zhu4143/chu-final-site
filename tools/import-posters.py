"""Bring the team's three motion posters into the page (卷二 · 映).

    python -I tools/import-posters.py <漆木彩绘凤鸟盖豆.mp4> <虎座鸟架鼓.mp4> <漆羽流光.mkv>

Reads the three videos only. Keeps a copy of each original in source/posters/ (not shipped), and
writes public/posters/:

    <id>-<width>.av1.mp4    AV1, for browsers that decode it (smallest; not for 漆羽流光, see below)
    <id>-<width>.h264.mp4   H.264 fallback (plays everywhere)
    <id>-<width>.webp       the first frame, shown before the video loads

at a desktop and a phone width. Every poster is
  - graded toward the page (deeper blacks so its edges sit in the page's lacquer black; 漆羽流光's
    background is crushed to pure black, so the page can screen-blend it over its own dust),
  - made a seamless loop: the last `fade` seconds cross-fade into the opening (video and audio),
  - loudness-matched (-20 LUFS, quiet: sound is off until a visitor turns it on).
漆羽流光 has no sound of its own; score() writes one that follows its picture (particles
gathering, the vessel forming, dissolving, forming again) to source/posters/qiyu-score.wav.

Needs ffmpeg (libx264, libsvtav1) and numpy.
"""
import json
import shutil
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'source' / 'posters'
OUT = ROOT / 'public' / 'posters'
SR = 48000

POSTERS = [
    # id, original name, grade, loop fade (s), sizes [(width, height)], (h264 crf, av1 crf)
    dict(id='gaidou', keep='gaidou.mp4', fade=.5, sizes=[(1280, 720), (854, 480)], crf=(23, 34),
         grade="eq=contrast=1.03:saturation=.96,curves=master='0/0 0.05/0.028 0.3/0.28 1/1',vignette=angle=PI/7"),
    dict(id='gujia', keep='gujia.mp4', fade=.4, sizes=[(1280, 720), (854, 480)], crf=(23, 34),
         grade="eq=contrast=1.03,curves=master='0/0 0.05/0.028 0.3/0.28 1/1'"),
    # Its fine particles defeat AV1 (bigger than H.264 at the same look), so H.264 only.
    dict(id='qiyu', keep='qiyu.mkv', fade=1.2, sizes=[(720, 1080), (540, 810)], crf=(33, None),
         # Denoise the upscaler's grain (it costs bits and reads as noise) and crush the background.
         grade="scale=720:1080:flags=lanczos,hqdn3d=1.5:1.5:3:3,curves=master='0/0 0.075/0 0.25/0.21 1/1'"),
]


def run(*cmd):
    subprocess.run([str(c) for c in cmd], check=True)


def probe(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-count_packets', '-show_entries',
                          'stream=codec_type,nb_read_packets,r_frame_rate', '-of', 'json', str(path)],
                         capture_output=True, text=True, check=True).stdout
    streams = json.loads(out)['streams']
    video = next(s for s in streams if s['codec_type'] == 'video')
    num, den = map(int, video['r_frame_rate'].split('/'))
    return int(video['nb_read_packets']) / (num / den), any(s['codec_type'] == 'audio' for s in streams)


# ---------------------------------------------------------------- score for 漆羽流光

def envelope(path, fps=24):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-vf', 'scale=120:180', '-f', 'rawvideo',
                          '-pix_fmt', 'gray', '-'], capture_output=True, check=True).stdout
    f = np.frombuffer(raw, np.uint8).reshape(-1, 180, 120).astype(np.float32)
    motion = np.r_[0, np.abs(np.diff(f, axis=0)).mean(axis=(1, 2))]
    return motion / max(motion.max(), 1e-6), fps


def pluck(freq, dur, gain=1., bright=.5, rng=None):
    """Karplus–Strong: a plucked string, close to a guzheng note."""
    n = int(dur * SR)
    period = max(2, int(SR / freq))
    buf = (rng.random(period) * 2 - 1) * gain
    out = np.empty(n)
    decay = .996 + .0035 * (1 - bright)
    for i in range(n):
        out[i] = buf[i % period]
        buf[i % period] = decay * .5 * (buf[i % period] + buf[(i + 1) % period])
    attack = np.minimum(1, np.arange(n) / (SR * .004))
    return out * attack


def place(track, sound, at):
    i = int(at * SR)
    j = min(len(track), i + len(sound))
    if i < len(track):
        track[i:j] += sound[:j - i]


def bandpass(x, lo, hi):
    spec = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(len(x), 1 / SR)
    spec[(freqs < lo) | (freqs > hi)] = 0
    return np.fft.irfft(spec, len(x))


def reverb(x, seconds, seed):
    rng = np.random.default_rng(seed)
    t = np.arange(int(seconds * SR)) / SR
    ir = rng.standard_normal(len(t)) * np.exp(-t / (seconds / 5))
    ir = bandpass(ir, 200, 9000)
    n = len(x) + len(ir)
    wet = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n)[:len(x)]
    return wet / (np.abs(wet).max() + 1e-9)


def score(video, duration, path):
    """About 15 s in D minor pentatonic (D F G A C): a low drone, a hiss of particles that follows the
    picture's motion, small high pings while dust moves, plucked phrases where the vessel forms."""
    rng = np.random.default_rng(20261107)
    motion, fps = envelope(video)
    n = int(duration * SR)
    t = np.arange(n) / SR
    move = np.interp(t, np.arange(len(motion)) / fps, motion)
    move = np.convolve(move, np.ones(SR // 8) / (SR // 8), mode='same')
    hz = lambda name: {'D2': 73.42, 'A2': 110.0, 'D3': 146.83, 'A3': 220.0, 'D4': 293.66, 'F4': 349.23,
                       'G4': 392.0, 'A4': 440.0, 'C5': 523.25, 'D5': 587.33, 'F5': 698.46, 'A5': 880.0}[name]
    dry = np.zeros(n)

    # Drone: D and A, slowly breathing, a touch of detune.
    swell = .55 + .45 * np.sin(2 * np.pi * t / 7.5 - 1.2)
    drone = sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in
                [(73.42, .5, 0), (73.6, .3, 1), (110, .32, 2), (146.83, .12, .5)])
    dry += drone * swell * .16 * np.minimum(1, t / 1.5)

    # Particle hiss: high band noise, loud only while the dust moves.
    hiss = bandpass(rng.standard_normal(n), 3500, 11000)
    dry += hiss / np.abs(hiss).max() * move ** 1.5 * .11

    # Pings: tiny high notes, denser when more is moving.
    pings = [hz('D5') * 2, hz('F5') * 2, hz('A5') * 1.5, hz('C5') * 4, hz('A5') * 2]
    k = 0.
    while k < duration - .3:
        k += .05 + .35 * rng.random() / (.15 + move[int(k * SR)])
        if k >= duration - .3:
            break
        f = pings[rng.integers(len(pings))]
        d = np.arange(int(.35 * SR)) / SR
        place(dry, np.sin(2 * np.pi * f * d) * np.exp(-d / .06) * .035 * (.3 + move[int(k * SR)]), k)

    # Plucked phrases on the picture's beats (seconds in the original clip).
    phrases = [
        (2.42, ['D4', 'A4', 'D5'], .09, .55),           # the vessel forms out of the dust
        (2.95, ['F5'], 0, .25),
        (3.22, ['D3'], 0, .45),                         # cut in close
        (6.2, ['A4', 'C5', 'D5'], .11, .45),            # back to the whole vessel
        (7.8, ['A4'], 0, .3), (8.45, ['G4'], 0, .28),   # it dissolves, the line falls
        (9.15, ['F4'], 0, .26), (9.9, ['D4'], 0, .3),
        (12.42, ['D3', 'A3', 'D4', 'F4', 'A4'], .07, .6),  # formed again, resolve
    ]
    for at, notes, step, gain in phrases:
        for i, name in enumerate(notes):
            place(dry, pluck(hz(name), 2.6, gain, bright=.55, rng=rng) * .5, at + i * step)

    left = dry * .78 + reverb(dry, 2.6, 1) * .32
    right = dry * .78 + reverb(dry, 2.6, 2) * .32
    stereo = np.stack([left, right], 1)
    stereo /= np.abs(stereo).max() / .89
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((stereo * 32767).astype('<i2').tobytes())


# ---------------------------------------------------------------- encode

def encode(spec, video, audio):
    duration, _ = probe(video)
    fade = spec['fade']
    # The loop: start `fade` in, and let the last `fade` seconds dissolve into the opening.
    body = duration - fade
    vgraph = (f"[0:v]{spec['grade']},split[vm][vh];"
              f"[vm]trim=start={fade},setpts=PTS-STARTPTS[vmain];"
              f"[vh]trim=end={fade},setpts=PTS-STARTPTS[vhead];"
              f"[vmain][vhead]xfade=transition=fade:duration={fade}:offset={body - fade:.4f},format=yuv420p,split={len(spec['sizes'])}"
              + ''.join(f'[v{i}]' for i in range(len(spec['sizes']))) + ';')
    vgraph += ';'.join(f"[v{i}]scale={w}:{h}:flags=lanczos,setsar=1[o{i}]" for i, (w, h) in enumerate(spec['sizes']))
    # Audio is cut to the picture's length first (an original's track can run longer), so the
    # browser's loop restarts on the picture's last frame instead of holding it.
    agraph = (f";[1:a]aresample={SR},atrim=end={duration:.4f},asplit[am][ah];[am]atrim=start={fade},asetpts=PTS-STARTPTS[amain];"
              f"[ah]atrim=end={fade},asetpts=PTS-STARTPTS[ahead];"
              f"[amain][ahead]acrossfade=d={fade}:c1=tri:c2=tri,loudnorm=I=-20:TP=-2:LRA=9,aresample={SR},asplit={len(spec['sizes'])}"
              + ''.join(f'[a{i}]' for i in range(len(spec['sizes']))))
    tmp = SOURCE / f".tmp-{spec['id']}"
    tmp.mkdir(parents=True, exist_ok=True)
    masters = [tmp / f'{w}.mkv' for w, _ in spec['sizes']]
    # One near-lossless master per size, then both codecs from it.
    cmd = ['ffmpeg', '-v', 'error', '-y', '-i', video, '-i', audio, '-filter_complex', vgraph + agraph]
    for i, m in enumerate(masters):
        cmd += ['-map', f'[o{i}]', '-map', f'[a{i}]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '8',
                '-c:a', 'pcm_s16le', m]
    run(*cmd)
    crf264, crfav1 = spec['crf']
    for (w, h), m in zip(spec['sizes'], masters):
        small = w < spec['sizes'][0][0]
        base = OUT / f"{spec['id']}-{w}"
        run('ffmpeg', '-v', 'error', '-y', '-i', m, '-c:v', 'libx264', '-preset', 'slow', '-crf', crf264 + 2 * small,
            '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-g', 48, '-c:a', 'aac', '-b:a', '96k', '-shortest',
            '-movflags', '+faststart', f'{base}.h264.mp4')
        if crfav1 is not None:
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(m), '-c:v', 'libsvtav1', '-preset', '5',
                            '-crf', str(crfav1 + 2 * small), '-g', '48', '-pix_fmt', 'yuv420p', '-c:a', 'aac',
                            '-b:a', '96k', '-shortest', '-movflags', '+faststart', f'{base}.av1.mp4'],
                           check=True, stderr=subprocess.DEVNULL)  # SVT-AV1 prints its banner on stderr
        run('ffmpeg', '-v', 'error', '-y', '-i', m, '-frames:v', 1, '-c:v', 'libwebp', '-quality', 78, f'{base}.webp')
    shutil.rmtree(tmp)
    return duration - fade


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    SOURCE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    report = {}
    for spec, given in zip(POSTERS, sys.argv[1:]):
        original = SOURCE / spec['keep']
        if not original.exists():
            shutil.copy2(given, original)
        _, has_audio = probe(original)
        if has_audio:
            audio = original
        else:
            audio = SOURCE / f"{spec['id']}-score.wav"
            score(original, probe(original)[0], audio)
        report[spec['id']] = round(encode(spec, original, audio), 3)
    for p in sorted(OUT.glob('*.*')):
        print(f'{p.name:28s} {p.stat().st_size / 1e6:6.2f} MB')
    print('loop lengths (s):', report)


if __name__ == '__main__':
    main()
