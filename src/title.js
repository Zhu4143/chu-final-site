/**
 * The hero title 楚凤新生, built from the team's lettering in three layers (gold line, vermilion
 * band, lacquer body; see .title-art in style.css), plus a 2D particle double of its gold and
 * vermilion inks. The particles assemble the title on arrival and carry it away as dust when the
 * page scrolls; while the title rests, the crisp layers take over and the canvas sleeps.
 */
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

async function sampleMask(url, count, width, color, jitter) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const height = Math.round(width * image.naturalHeight / image.naturalWidth);
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, width, height);
  const alpha = ctx.getImageData(0, 0, width, height).data;
  const cells = [];
  for (let i = 3; i < alpha.length; i += 4) if (alpha[i] > 140) cells.push((i - 3) / 4);
  const points = [];
  for (let k = 0; k < count; k++) {
    const cell = cells[Math.floor(Math.random() * cells.length)];
    const u = (cell % width + Math.random()) / width, v = (Math.floor(cell / width) + Math.random()) / height;
    // Five brightness steps per ink, so drawing can batch by colour.
    const level = Math.floor(Math.random() * 5) / 4;
    const tone = color.map(c => Math.round(c * (1 - jitter / 2 + level * jitter)));
    points.push({
      u, v, fill: `rgb(${tone})`,
      angle: Math.random() * Math.PI * 2, reach: 160 + Math.random() * 520,
      drift: Math.random(), delay: u * .45 + Math.random() * .25, size: Math.random() < .08 ? 2.4 : 1.1 + Math.random() * .7,
    });
  }
  return points;
}

export function createTitle({ el, reduced }) {
  const canvas = Object.assign(document.createElement('canvas'), { className: 'title-dust' });
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  let points = [], assemble = reduced ? 1 : 0, started = false, drawn = true;

  Promise.all([
    sampleMask('/title-gold.png', 6200, 520, [255, 214, 150], .5),
    sampleMask('/title-red.png', 3200, 520, [236, 70, 34], .4),
  ]).then(([gold, red]) => { points = gold.concat(red).sort((a, b) => (a.fill < b.fill ? -1 : 1)); }).catch(() => { assemble = 1; });

  // Cursor light on the lettering.
  addEventListener('pointermove', event => {
    const r = el.getBoundingClientRect();
    const x = (event.clientX - r.left) / r.width, y = (event.clientY - r.top) / r.height;
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    const near = Math.max(0, 1 - Math.hypot(Math.max(0, Math.abs(x - .5) - .5), Math.max(0, Math.abs(y - .5) - .5) * 2) * 3);
    el.style.setProperty('--hover', near.toFixed(2));
  }, { passive: true });

  function resize() {
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawn = true;
  }
  addEventListener('resize', resize);
  resize();

  function update(state, dt, time) {
    if (started && assemble < 1) assemble = Math.min(1, assemble + dt / 2.6);
    const scatter = reduced ? 0 : smooth(.03, .7, state);
    const solid = smooth(.82, 1, assemble) * (1 - smooth(0, .22, scatter));
    el.style.setProperty('--solid', solid.toFixed(3));
    const busy = !reduced && points.length && (assemble < 1 || scatter > .001) && scatter < .999;
    if (!busy) {
      if (drawn) { ctx.clearRect(0, 0, innerWidth, innerHeight); drawn = false; }
      return;
    }
    drawn = true;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.globalCompositeOperation = 'lighter';
    const r = el.getBoundingClientRect();
    // Fade the dust out as the crisp lettering takes over, and again as it blows away.
    const presence = (1 - solid * .92) * (1 - smooth(.55, 1, scatter));
    let fill = '';
    for (const p of points) {
      const a = Math.min(1, Math.max(0, (assemble - p.delay * .6) / .4));
      const arrive = 1 - (1 - a) ** 3;
      const out = Math.min(1, Math.max(0, (scatter - p.drift * .35) / .65));
      const blow = out * out;
      const swirl = p.angle + (1 - arrive) * 2.2 + time * .15 * (1 - arrive);
      const fly = (1 - arrive) * p.reach;
      let x = r.left + p.u * r.width + Math.cos(swirl) * fly;
      let y = r.top + p.v * r.height + Math.sin(swirl) * fly * .6;
      // Carried up and toward the artefact, curling as it goes.
      x += blow * (380 + p.drift * 620) + Math.sin(time * .8 + p.angle * 3) * 18 * out;
      y += -blow * (160 + p.reach * .35) + Math.cos(time * .7 + p.angle * 2) * 14 * out;
      const twinkle = .65 + .35 * Math.sin(time * 3 + p.angle * 7);
      ctx.globalAlpha = Math.min(1, presence * twinkle * (.25 + arrive * .75) * (1 - out * .6));
      if (p.fill !== fill) ctx.fillStyle = fill = p.fill;
      ctx.fillRect(x, y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  return { update, start() { started = true; } };
}
