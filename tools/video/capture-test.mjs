import { launch } from './cdp.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const c = await launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
await c.send('Page.addScriptToEvaluateOnNewDocument', { source: readFileSync(new URL('./clock.js', import.meta.url), 'utf8') });
await c.send('Page.navigate', { url: 'http://127.0.0.1:5211/' });
const t0 = Date.now();
while (!(await c.evaluate(`document.body.classList.contains('is-ready')`))) await new Promise(r => setTimeout(r, 300));
console.log('ready after', Date.now() - t0, 'ms');
await c.evaluate(`__live(false)`);
const t1 = Date.now();
for (let f = 0; f < 60; f++) {
  await c.evaluate(`__advance(1000/30)`);
  const { data } = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
  writeFileSync(`${out}/f${String(f).padStart(4, '0')}.jpg`, Buffer.from(data, 'base64'));
}
console.log('60 frames in', Date.now() - t1, 'ms');
c.close();
