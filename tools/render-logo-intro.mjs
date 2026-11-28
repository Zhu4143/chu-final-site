/**
 * Render the loader's logo painting (the SVG in index.html with its .is-live CSS animation) into
 * public/logo/draw.mp4. The page plays this video instead of animating the SVG, because a video
 * keeps playing smoothly while the main thread is busy building the particles.
 *
 *   node tools/render-logo-intro.mjs        (needs Chrome and ffmpeg; run after tools/trace-logo.py)
 *
 * Frames are stepped on a virtual clock (tools/video/clock.js), 30 per second, on pure black: the
 * page shows the video with mix-blend-mode: lighten, so black becomes the page's own ink.
 */
import { launch } from './video/cdp.mjs';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SIZE = 512, FPS = 30, SECONDS = 3.0;

const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
const svg = html.slice(html.indexOf('<!-- logo-draw -->'), html.indexOf('<!-- /logo-draw -->'));
const css = readFileSync(join(ROOT, 'src', 'style.css'), 'utf8').replace(/@font-face\s*{[^}]*}/g, '');
const work = mkdtempSync(join(tmpdir(), 'logo-intro-'));
const page = join(work, 'logo.html');
writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>${css}
  html, body { margin: 0; background: #000; overflow: hidden; }
  .loader { position: static; display: block; background: #000; }
  .logo-stage { width: ${SIZE}px; transition: none; }
</style><div class="loader is-live"><div class="logo-stage">${svg}</div></div>`);

const c = await launch({ width: SIZE, height: SIZE, port: 9371, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
await c.send('Page.addScriptToEvaluateOnNewDocument', { source: readFileSync(join(ROOT, 'tools', 'video', 'clock.js'), 'utf8') });
await c.send('Page.navigate', { url: pathToFileURL(page).href });
await new Promise(r => setTimeout(r, 800));
await c.evaluate('__live(false)');
// Restart every animation from zero on the virtual clock.
await c.evaluate(`document.getAnimations().forEach(a => { a.cancel(); a.play(); a.pause(); a.currentTime = 0; }); 0`);
const frames = join(work, 'frames');
mkdirSync(frames);
for (let f = 0; f < SECONDS * FPS; f++) {
  const { data } = await c.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(frames, `f${String(f).padStart(4, '0')}.png`), Buffer.from(data, 'base64'));
  await c.evaluate(`__advance(${1000 / FPS})`);
}
c.close();

const out = join(ROOT, 'public', 'logo');
mkdirSync(out, { recursive: true });
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(frames, 'f%04d.png'),
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, 'draw.mp4')]);
// A still of the last frame, to check the hand-over to the SVG.
execFileSync('ffmpeg', ['-v', 'error', '-y', '-sseof', '-0.05', '-i', join(out, 'draw.mp4'), '-frames:v', '1', join(work, 'last.png')]);
console.log('public/logo/draw.mp4', (readFileSync(join(out, 'draw.mp4')).length / 1024).toFixed(0), 'KB;', 'frames in', frames);
if (!process.argv.includes('--keep')) rmSync(work, { recursive: true, force: true });
