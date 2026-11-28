/**
 * Capture the footage for the intro video, take by take, one frame per 1/30 s of virtual time.
 * Times are music seconds (9月27日.mp3: 112.92 BPM, first beat .186 s, the drop on the downbeat at
 * 15.064 s); each take writes work/video/frames/<take>/f0000.jpg… for exactly its stretch.
 *
 *   node takes.mjs [take …]     (default: all)
 */
import { openPage, api, FPS } from './page.mjs';
import { mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BEAT = 60 / 112.92, BAR = BEAT * 4, DROP = 15.064;
export const bar = j => DROP + BAR * j;
const OUT = fileURLToPath(new URL('../../../work/video/frames/', import.meta.url));

async function boot(url, { untilReady = true, settleMs = 22000 } = {}) {
  const c = await openPage(url);
  if (untilReady) while (!(await c.evaluate(`document.body.classList.contains('is-ready')`))) await new Promise(r => setTimeout(r, 50));
  await c.evaluate(c.HELPERS).catch(() => {});
  if (settleMs) await new Promise(r => setTimeout(r, settleMs));
  return c;
}

function mouse(c) {
  const ev = (type, x, y, extra = {}) => c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', ...extra });
  return {
    click: async (x, y) => { await ev('mouseMoved', x, y, { button: 'none' }); await ev('mousePressed', x, y, { clickCount: 1, buttons: 1 }); await ev('mouseReleased', x, y, { clickCount: 1 }); },
    down: (x, y) => ev('mousePressed', x, y, { clickCount: 1, buttons: 1 }),
    move: (x, y, held = true) => ev('mouseMoved', x, y, held ? { buttons: 1 } : { button: 'none' }),
    up: (x, y) => ev('mouseReleased', x, y, { clickCount: 1 }),
  };
}

/** Capture [from, to) music seconds; events: [[musicTime, async fn]] fire on their frame, before it is drawn. */
async function take(c, name, from, to, events = [], each = null) {
  const p = api(c), dir = OUT + name;
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const n = Math.round((to - from) * FPS);
  const at = events.map(([t, fn]) => [Math.round((t - from) * FPS), fn]);
  const t0 = Date.now();
  for (let f = 0; f < n; f++) {
    for (const [k, fn] of at) if (k === f) await fn();
    if (each) await each(f);
    await p.step();
    await p.shot(`${dir}/f${String(f).padStart(4, '0')}.jpg`);
  }
  console.log(`${name}: ${n} frames, ${Math.round((Date.now() - t0) / 1000)} s`);
}

const TAKES = {
  // 0 → drop: the page opening, the title gathering out of dust, the vessel.
  async story() {
    const c = await boot('http://127.0.0.1:5211/', { settleMs: 0 });
    await c.evaluate('__live(false)');
    const p = api(c), go = st => () => p.js(`__go(${st})`);
    await take(c, 'intro', 0, DROP);
    // The drop: one chapter a bar, the vessel back at 归, then the hand-off into the inspection page.
    await take(c, 'story', DROP, bar(7), [
      [bar(0), go(1)], [bar(1), go(2)], [bar(2), go(3)], [bar(3), go(4)], [bar(4), go(5)], [bar(5), go(6)],
      [bar(6) + BEAT * 2, () => p.js(`document.querySelector('[data-inspect]').click()`)],
    ]);
    c.close();
  },
  // The museum's particle inspection page, on its own.
  async museum() {
    const c = await boot('http://127.0.0.1:5211/viewer.html?inspect=phoenix-imagery-reference', { untilReady: false, settleMs: 15000 });
    await c.evaluate('__live(false)');
    await api(c).step(30);
    // Turn the vessel slowly by hand.
    const m = mouse(c);
    await m.down(1300, 600);
    await take(c, 'museum', bar(7), bar(8), [], f => m.move(1300 - f * 6, 600));
    await m.up(1300 - 64 * 6, 600);
    c.close();
  },
  // Phone cases, AirPods, watch bands.
  async craft() {
    const c = await boot('http://127.0.0.1:5211/');
    await c.evaluate('__live(false)');
    const p = api(c), m = mouse(c), go = st => () => p.js(`__go(${st})`);
    await p.js('__go(6)'); await p.settle(6, 900); await p.step(30);
    await take(c, 'phones', bar(8), bar(14), [
      [bar(8), go(7)], [bar(9), go(8)], [bar(10), go(8.55)], [bar(11), go(9)],
      [bar(12), () => m.click(1255, 520)],
      [bar(13), () => p.js(`document.querySelector('.ch-shelf [data-pick-view]').click()`)],
      [bar(13) + BEAT * 1.5, () => m.down(960, 540)],
    ], async f => {
      // Spin the case by hand through the last bar.
      const t = bar(8) + f / FPS - (bar(13) + BEAT * 1.5);
      if (t > 0 && t < BAR - BEAT * 1.5) await m.move(960 + t * 520, 540 + Math.sin(t * 3) * 40);
    });
    await m.up(1500, 540);
    await p.js(`document.querySelector('[data-showcase-close]').click()`); await p.step(40);
    await p.js(`document.querySelector('.ch-shelf [data-pick-back]').click()`); await p.step(20);
    await take(c, 'pods', bar(14), bar(16), [
      [bar(14), go(11)], [bar(15), go(12)],
      [bar(15) + BEAT * 2.5, () => m.click(1260, 405)],
    ]);
    await p.js(`document.querySelector('.ch-pods [data-pick-back]').click()`); await p.step(30);
    await take(c, 'watches', bar(16), bar(20), [
      [bar(16), go(13)], [bar(17), go(14)], [bar(18), go(15)],
      [bar(19), () => m.click(1415, 535)],
      [bar(19) + BEAT * 2, () => p.js(`document.querySelector('.ch-watch [data-pick-straight]').click()`)],
    ]);
    c.close();
  },
  // 卷二, then back to the top for the title.
  async volume() {
    const c = await boot('http://127.0.0.1:5211/');
    await c.evaluate('__live(false)');
    const p = api(c), m = mouse(c);
    await p.js('__go(15)'); await p.settle(15, 900); await p.step(20);
    const top = id => p.js(`document.getElementById('${id}').getBoundingClientRect().top + scrollY`);
    const [col, story, about, sources] = [await top('collection'), await top('story'), await top('about'), await top('sources')];
    let scrollFrom = 0, scrollTo = 0, scrollStart = 0, scrollLen = 1;
    const glide = (to, len) => async () => { scrollFrom = await p.js('scrollY'); scrollTo = to; scrollStart = frame; scrollLen = len * FPS; };
    let frame = 0, galleryFrom = null;
    await take(c, 'volume', bar(20), bar(24), [
      [bar(20), async () => p.js(`scrollTo(0, ${(await p.js(`document.querySelector('[data-gallery]').getBoundingClientRect().top + scrollY`)) - 330})`)],
      [bar(20) + BEAT, async () => { galleryFrom = frame; }],
      [bar(21) + BEAT, async () => {
        galleryFrom = null;
        const [x, y] = await p.js(`(() => { const r = [...document.querySelector('[data-gallery-track]').children].find(e => e.getBoundingClientRect().left > 400).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 3]; })()`);
        await m.click(x, y);
      }],
      [bar(22), async () => { await p.js(`document.querySelector('[data-exhibit-close]')?.click()`); await glide(story - 40, BAR)(); }],
      [bar(23), glide(about - 40, BEAT * 2)],
      [bar(23) + BEAT * 2, glide(sources - 120, BEAT * 2)],
    ], async f => {
      frame = f;
      if (scrollLen > 1 && f >= scrollStart && f <= scrollStart + scrollLen) {
        const k = (f - scrollStart) / scrollLen, e = k * k * (3 - 2 * k);
        await p.js(`scrollTo(0, ${scrollFrom + (scrollTo - scrollFrom) * e})`);
      }
      if (galleryFrom !== null) await p.js(`document.querySelector('[data-gallery-track]').scrollLeft = ${(f - galleryFrom) * 14}`);
    });
    // Rewind: straight back to the top; the story runs backwards through every shape to the title.
    await take(c, 'finale', bar(24), 79.5, [[bar(24), () => p.js('scrollTo(0, 0)')]]);
    c.close();
  },
};

const pick = process.argv.slice(2);
for (const name of pick.length ? pick : Object.keys(TAKES)) await TAKES[name]();
