/** Open the page under the virtual clock and give a small API to drive it frame by frame. */
import { launch } from './cdp.mjs';
import { readFileSync, writeFileSync } from 'node:fs';

export const FPS = 30;
const HELPERS = `
  // Scroll so the story's state lands on st (fractions are part-way through a move); the page's
  // own timeline: holds .8 / 1 / 1.9 (the three displays), moves 1.35.
  window.__go = st => {
    const holds = k => k === 0 ? .8 : [9, 12, 15].includes(k) ? 1.9 : 1;
    let x = 0; for (let k = 0; k < Math.floor(st); k++) x += holds(k) + 1.35;
    const f = st - Math.floor(st); x += f === 0 ? holds(Math.floor(st)) / 2 : holds(Math.floor(st)) + 1.35 * f;
    let total = 0; for (let k = 0; k <= 15; k++) total += holds(k) + (k < 15 ? 1.35 : 0);
    const range = document.querySelector('.spacer').offsetHeight - innerHeight;
    window.scrollTo({ top: x / total * range, behavior: 'instant' });
  };
  window.__state = () => +document.querySelector('[data-readout="state"]').textContent;
  window.__click = (x, y) => {
    const el = document.elementFromPoint(x, y);
    for (const type of ['pointermove', 'pointerdown', 'pointerup', 'click'])
      el.dispatchEvent(new (type === 'click' ? MouseEvent : PointerEvent)(type, { clientX: x, clientY: y, bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
  };
  window.__pointer = (type, x, y, target) => (target ? document.querySelector(target) : document.elementFromPoint(x, y))
    .dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: type === 'pointerup' ? 0 : 1 }));
`;

export async function openPage(url = 'http://127.0.0.1:5211/') {
  const c = await launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
  await c.send('Page.addScriptToEvaluateOnNewDocument', { source: readFileSync(new URL('./clock.js', import.meta.url), 'utf8') });
  await c.send('Page.navigate', { url });
  return { ...c, HELPERS };
}

export function api(c) {
  const step = async (n = 1) => { for (let i = 0; i < n; i++) await c.evaluate(`__advance(${1000 / FPS})`); };
  const shot = async file => {
    const { data } = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 93 });
    if (file) writeFileSync(file, Buffer.from(data, 'base64'));
  };
  /** Advance until the state is within eps of st (uncaptured), at most `max` frames. */
  const settle = async (st, max = 400, eps = .002) => {
    for (let i = 0; i < max; i++) { if (Math.abs(await c.evaluate('__state()') - st) < eps) return i; await step(); }
    return max;
  };
  return { step, shot, settle, js: e => c.evaluate(e) };
}
