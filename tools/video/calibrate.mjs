import { openPage, api } from './page.mjs';
const out = process.argv[2];
const c = await openPage();
while (!(await c.evaluate(`document.body.classList.contains('is-ready')`))) await new Promise(r => setTimeout(r, 300));
await c.evaluate(c.HELPERS);
// Let the warm-up and the watch model finish in real time.
await new Promise(r => setTimeout(r, 20000));
await c.evaluate('__live(false)');
const p = api(c);
for (const st of [9, 12, 15]) { await p.js(`__go(${st})`); await p.settle(st); await p.step(40); await p.shot(`${out}/cal-${st}.jpg`); }
// 卷二: the sections after the story.
const ids = await p.js(`[...document.querySelectorAll('section[id], .volume section, .volume [id]')].map(e => (e.id || e.className) + ':' + Math.round(e.getBoundingClientRect().top + scrollY)).join(' | ')`);
console.log(ids);
c.close();
