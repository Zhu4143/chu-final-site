import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildTargets, SEQUENCE } from './targets.js';
import { createParticles } from './particles.js';
import { GradeShader } from './grade.js';
import { createHandoff } from './handoff.js';
import { createTitle } from './title.js';
import './style.css';
import { createVolume } from './volume.js';
import { createPosters } from './posters.js';
import { createShelf } from './craft/shelf.js';
import { createPods } from './craft/pods.js';
import { createWatches, watchArtSamples } from './craft/watch.js';

// The 3D viewer (viewer.html, same server) loads in its own process when its host differs from
// ours (127.0.0.1 vs localhost), so its heavy start-up cannot stall the particles playing over it.
// Only the local server has a second name for itself; a public host loads the viewer from its own origin.
const VIEWER_PATH = '/viewer.html?inspect=phoenix-imagery-reference';
const twinHost = { localhost: '127.0.0.1', '127.0.0.1': 'localhost' }[location.hostname];
const INSPECT_URL = twinHost ? `${location.protocol}//${twinHost}${location.port ? `:${location.port}` : ''}${VIEWER_PATH}` : VIEWER_PATH;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Layout follows width only; touch-screen laptops keep the desktop framing and full count.
const mobile = matchMedia('(max-width: 760px)').matches;
// Phones and tablets: iOS reloads a tab that outgrows its memory, so they also get smaller textures.
const handheld = mobile || matchMedia('(pointer: coarse)').matches;
const TEXTURE_CAP = 1024;
const COUNT = handheld ? 70_000 : 160_000;
const END = SEQUENCE.length - 1; // the watch row; 卷二 follows
const VESSEL = 6;                  // 归: the vessel again, where the inspection hand-off starts
const SHELF = 9, PODS = 12, WATCHES = END;
const STAGES = [SHELF, PODS, WATCHES];

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const chapters = $$('.chapter');
const railItems = $$('.rail button');
const loader = $('.loader');
const readout = { state: $('[data-readout="state"]'), progress: $('[data-readout="progress"]'), name: $('[data-readout="name"]') };
const NAMES = ['器', '散', '纹', '鼓', '豆', '印', '归', '绘', '附', '列', '展', '合', '陈', '织', '环', '佩'];
$$('[data-inspect]').forEach(a => { a.href = VIEWER_PATH; });

// Split headline characters so they can rise one by one.
$$('.chapter h2').forEach(el => {
  el.innerHTML = [...el.textContent].map((ch, i) => ch === ' ' ? ' ' : `<span style="--i:${i}">${ch}</span>`).join('');
});

/* ---------- scroll timeline: holds (reading) and transitions (morphing) ---------- */
const HOLD = 1, MOVE = 1.35;
const SEGMENTS = [];
let length = 0;
// The shelf holds longest: it is where people stop to pull cases out.
for (let k = 0; k <= END; k++) {
  SEGMENTS.push({ from: k, to: k, start: length, end: length += HOLD * (k === 0 ? .8 : STAGES.includes(k) ? 1.9 : 1) });
  if (k < END) SEGMENTS.push({ from: k, to: k + 1, start: length, end: length += MOVE });
}
$('.spacer').style.height = `${length * 72 + 100}vh`;
const stateAt = scroll => {
  const x = scroll * length;
  for (const s of SEGMENTS) if (x <= s.end) return s.from + (s.to - s.from) * ((x - s.start) / (s.end - s.start));
  return END;
};
const scrollFor = state => {
  const seg = SEGMENTS.find(s => s.from === state && s.to === state);
  return (seg.start + seg.end) / 2 / length;
};
// The story owns the spacer; 卷二 (the ordinary sections) follows it in normal flow.
const spacer = $('.spacer');
const scrollRange = () => Math.max(1, spacer.offsetHeight - innerHeight);
// A rail item is one chapter, or a group of three (phone, AirPods, watch): data-state is where it
// jumps to, data-to the last chapter it stays lit for.
const railSpan = railItems.map(b => [+b.dataset.state, +(b.dataset.to ?? b.dataset.state)]);
railItems.forEach((button, k) => button.addEventListener('click', () => {
  scrollTo({ top: scrollFor(railSpan[k][0]) * scrollRange(), behavior: reduced ? 'auto' : 'smooth' });
}));
$('[data-action="begin"]')?.addEventListener('click', () => scrollTo({ top: scrollFor(1) * scrollRange(), behavior: 'smooth' }));
const volume = createVolume({
  reduced,
  goto: { shelf: () => scrollTo({ top: scrollFor(SHELF) * scrollRange(), behavior: reduced ? 'auto' : 'smooth' }) },
});
createPosters({ reduced });

/* ---------- camera keyframes per state ---------- */
// dir: where the camera sits relative to the target; fit: world size that must stay in frame.
const KEYS = [
  { target: [0, 0, 0], dir: [.42, .16, 1], fit: [2.2, 3.45], shift: [.2, 0], aperture: .018 },
  { target: [0, .1, -1.6], dir: [.18, .05, 1], fit: [3.2, 3.2], shift: [0, 0], aperture: .026 },
  { target: [0, 0, 0], dir: [0, .02, 1], fit: [3.9, 3.9], shift: [.19, 0], aperture: .014 },
  { target: [0, 0, 0], dir: [-.38, .12, 1], fit: [3.7, 3.9], shift: [.19, 0], aperture: .016 },
  { target: [0, 0, 0], dir: [0, 0, 1], fit: [3.4, 4.15], shift: [.19, 0], aperture: .012 },
  { target: [0, 0, 0], dir: [0, 0, 1], fit: [4.3, 4.3], shift: [.19, 0], aperture: .012 },
  { target: [0, .1, 0], dir: [-.5, -.2, 1], fit: [2.2, 3.45], shift: [.19, 0], aperture: .02 },
  // 绘: the artwork as a hanging scroll.
  { target: [0, 0, 0], dir: [0, 0, 1], fit: [2.1, 3.55], shift: [.19, 0], aperture: .012, phone: [1.9, 5.4] },
  // 附: the camera swings round as the artwork wraps onto the case.
  { target: [0, 0, 0], dir: [-.95, .2, 1], fit: [1.7, 2.1], shift: [.19, 0], aperture: .022, phone: [1.7, 3.3] },
  // 列: the shelf, a little from above; dust drifts behind it.
  { target: [0, -.06, 0], dir: [0, .2, 1], fit: [3.6, 3.0], shift: [.2, 0], aperture: .03, phone: [3.05, 3.6] },
  // 展: the AirPods artwork, wide.
  { target: [0, 0, 0], dir: [0, 0, 1], fit: [3.8, 3.1], shift: [.19, 0], aperture: .012, phone: [3.6, 5.6] },
  // 合: the camera swings round as it wraps onto the cover.
  { target: [0, 0, 0], dir: [-.9, .3, 1], fit: [1.9, 1.75], shift: [.19, 0], aperture: .022, phone: [1.9, 2.8] },
  // 陈: the display, two rows on a stepped plinth.
  { target: [0, -.05, 0], dir: [0, .22, 1], fit: [5.2, 3.4], shift: [.22, 0], aperture: .03, phone: [3.4, 3.9] },
  // 织: the straight band, upright, the particles settling on its print.
  { target: [0, 0, 0], dir: [0, .04, 1], fit: [1.9, 3.5], shift: [.19, 0], aperture: .012, phone: [1.6, 4.2] },
  // 环: it curls into its loop; the camera comes round to a three-quarter view.
  { target: [0, 0, 0], dir: [-.75, .38, 1], fit: [2.3, 2.05], shift: [.19, 0], aperture: .022, phone: [1.9, 2.6] },
  // 佩: the four in a row, as in the pack's render.
  { target: [0, -.02, 0], dir: [0, .3, 1], fit: [6.2, 2.5], shift: [.17, 0], aperture: .03, phone: [3.3, 3.4] },
];
// Hand-off framing: centred and sized like the inspection page's first view.
const HANDOFF_KEY = { target: [0, -.05, 0], dir: [0, .1, 1], fit: [2.6, 5.1], shift: [0, 0], aperture: .01 };
// Phones stack the artefact above the text; `phone` overrides the fit where the default crowds it.
if (mobile) KEYS.forEach(k => { k.shift = [0, .13]; k.fit = k.phone ?? [k.fit[0] * .92, k.fit[1] * 1.05]; });
const FOV = 34;
const v3 = a => new THREE.Vector3(...a);
function keyCamera(key, aspect) {
  const half = THREE.MathUtils.degToRad(FOV / 2);
  const dist = Math.max(key.fit[1] / 2 / Math.tan(half), key.fit[0] / 2 / Math.tan(half) / aspect);
  return { target: v3(key.target), dir: v3(key.dir).normalize(), dist, shift: key.shift, aperture: key.aperture };
}
const mixCamera = (a, b, f) => ({
  target: a.target.clone().lerp(b.target, f),
  dir: a.dir.clone().lerp(b.dir, f).normalize(),
  dist: THREE.MathUtils.lerp(a.dist, b.dist, f),
  shift: [THREE.MathUtils.lerp(a.shift[0], b.shift[0], f), THREE.MathUtils.lerp(a.shift[1], b.shift[1], f)],
  aperture: THREE.MathUtils.lerp(a.aperture, b.aperture, f),
});

/* ---------- renderer ---------- */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.75));
// three.js downscales any image texture above this size when it uploads it.
if (handheld) renderer.capabilities.maxTextureSize = Math.min(renderer.capabilities.maxTextureSize, TEXTURE_CAP);
renderer.setClearColor(0x000000, 1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, 1, .05, 80);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), .62, .5, .18));
composer.addPass(new OutputPass());
// Graded after the sRGB conversion so haze and grain values read as display values.
const grade = new ShaderPass(GradeShader);
composer.addPass(grade);

let particles, shelf, pods, watches;
const pointer = new THREE.Vector2(9, 9), pointerTarget = new THREE.Vector2(9, 9), away = new THREE.Vector2(9, 9);
let pointerForce = 0, pointerActive = false;
addEventListener('pointermove', e => {
  pointerTarget.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  pointerActive = e.pointerType === 'mouse';
}, { passive: true });
document.addEventListener('pointerleave', () => { pointerActive = false; });

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (particles) {
    particles.uniforms.uViewH.value = h * renderer.getPixelRatio();
    particles.uniforms.uAspect.value = w / h;
  }
  grade.uniforms.uResolution.value.set(w, h);
}
addEventListener('resize', resize);

const title = createTitle({ el: $('.title-art'), reduced });

/* ---------- hand-off into the inspection page ---------- */
const handoff = createHandoff({
  url: INSPECT_URL,
  fallbackUrl: VIEWER_PATH,
  reduced,
  onStart: () => { document.documentElement.classList.add('is-handoff'); },
  onEnd: () => { document.documentElement.classList.remove('is-handoff'); },
});
$$('[data-inspect]').forEach(a => a.addEventListener('click', event => {
  if (!particles || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  handoff.start();
}));

/* ---------- frame loop ---------- */
let state = 0, intro = reduced ? 1 : 0, started = false, spin = -.5, last = performance.now();
const smoothstep = t => t * t * (3 - 2 * t);

function updateCamera(s, time, h) {
  const aspect = camera.aspect;
  const k = Math.min(Math.floor(s), KEYS.length - 2), f = smoothstep(THREE.MathUtils.clamp(s - k, 0, 1));
  let cam = mixCamera(keyCamera(KEYS[k], aspect), keyCamera(KEYS[k + 1], aspect), f);
  // Bow the path outward mid-move so the camera arcs instead of sliding.
  cam.dist *= 1 + Math.sin(f * Math.PI) * .12;
  if (h > 0) cam = mixCamera(cam, keyCamera(HANDOFF_KEY, aspect), smoothstep(h));
  const drift = reduced ? 0 : 1 - h;
  cam.dir.x += (pointer.x < 5 ? pointer.x : 0) * .05 * drift + Math.sin(time * .11) * .02 * drift;
  cam.dir.y += (pointer.y < 5 ? pointer.y : 0) * .03 * drift;
  camera.position.copy(cam.target).addScaledVector(cam.dir.normalize(), cam.dist);
  camera.lookAt(cam.target);
  // Off-centre framing keeps the artefact clear of the text column.
  const w = innerWidth, hgt = innerHeight;
  camera.setViewOffset(w, hgt, -cam.shift[0] * w, cam.shift[1] * hgt, w, hgt);
  particles.uniforms.uFocus.value = cam.dist;
  particles.uniforms.uAperture.value = cam.aperture;
}

function updateChapters(s) {
  chapters.forEach((el, k) => {
    const d = Math.abs(s - k);
    el.classList.toggle('is-active', d < .32);
    el.style.setProperty('--d', Math.min(d, 1).toFixed(3));
  });
  const nearest = Math.min(Math.round(s), END);
  railItems.forEach((b, k) => b.classList.toggle('is-active', nearest >= railSpan[k][0] && nearest <= railSpan[k][1]));
  $('.rail').style.setProperty('--p', Math.min(1, s / END).toFixed(4));
  readout.state.textContent = s.toFixed(3);
  // The spec's own variable around the dispersal: 0 = intact artefact, 1 = fully dispersed.
  readout.progress.textContent = Math.max(0, Math.min(1, s < 1.5 ? s : 2.5 - s)).toFixed(2);
  readout.name.textContent = NAMES[nearest];
  document.body.dataset.state = nearest;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, .05);
  last = now;
  const time = now / 1000;
  const h = handoff.update(dt);
  if (h.hidden) return; // the inspection page fully covers us: stop drawing
  const range = scrollRange();
  const after = THREE.MathUtils.clamp((scrollY - range) / (innerHeight * .6), 0, 1);
  if (h.active) {
    // Entering the inspection from later on: the particles gather back into the vessel first.
    state += (VESSEL - state) * (1 - Math.exp(-dt * 3));
  } else {
    const target = after > 0 ? END : stateAt(THREE.MathUtils.clamp(scrollY / range, 0, 1));
    // Long jumps (the top navigation) catch up faster so the story does not replay behind 卷二.
    state += (target - state) * (reduced ? 1 : 1 - Math.exp(-dt * (Math.abs(target - state) > 1.5 ? 6 : 2.6)));
    document.body.classList.toggle('is-volume', scrollY > range + innerHeight * .25);
    if (Math.abs(target - state) < 1e-4) state = target;
  }

  if (started && intro < 1) intro = Math.min(1, intro + dt / 3.4);
  const pointerOn = pointerActive && !h.active;
  pointer.lerp(pointerOn ? pointerTarget : away, pointerOn ? .12 : .04);
  pointerForce += ((pointerOn ? 1 : 0) - pointerForce) * .06;

  const u = particles.uniforms;
  spin += dt * (reduced ? 0 : .11 + h.focus * .1);
  particles.setState(state);
  u.uTime.value = time;
  u.uSpin.value = spin + state * 1.1;
  u.uDiscSpin.value = reduced ? 0 : time * .035;
  u.uIntro.value = intro;
  u.uMouse.value.copy(pointer);
  u.uMouseForce.value = pointerForce;
  u.uSwirl.value = reduced ? 0 : 1;
  u.uMotion.value = reduced ? 0 : 1;
  u.uScan.value = h.scan;
  u.uScanY.value = Math.sin(time * 1.3) * 1.35;
  u.uBurst.value = h.burst;
  // Dust dims behind the shelf and the displays so the objects read.
  const sm = (a, b) => THREE.MathUtils.smoothstep(state, a, b);
  const stage = sm(8.5, 9) * (1 - sm(9.2, 9.7)) + sm(11.5, 12) * (1 - sm(12.2, 12.7)) + sm(14.5, 15);
  u.uFade.value = (1 - h.burst * .6) * (1 - stage * .55);
  grade.uniforms.uTime.value = time;
  grade.uniforms.uState.value = Math.min(state, 2);

  updateCamera(state, time, h.focus);
  updateChapters(state);
  title.update(state, dt, time);
  volume.update(STAGES.some(k => Math.abs(state - k) < .5) && after < .5);
  composer.render(dt);
  const hide = Math.max(after, h.active ? 1 : 0);
  shelf?.update(state, hide, dt, time, () => {
    pods.update(state, hide, dt, time);
    watches.update(state, hide, dt, time);
  });
}

/* ---------- boot ---------- */
const setLoad = p => {
  loader.style.setProperty('--load', p.toFixed(3));
  loader.querySelector('[data-load]').textContent = String(Math.round(p * 100)).padStart(3, '0');
};

/** The pick panel inside a chapter (phone shelf, AirPods display, watch row). */
const pickUi = root => {
  const el = document.querySelector(root), q = s => el.querySelector(s);
  return {
    root: el, pick: q('[data-pick]'), index: q('[data-pick-index]'), finish: q('[data-pick-finish]'), name: q('[data-pick-name]'),
    sources: q('[data-pick-sources]'), text: q('[data-pick-text]'), like: q('[data-pick-like]'), likeLabel: q('[data-pick-like-label]'),
    back: q('[data-pick-back]'), view: q('[data-pick-view]'), picks: q('[data-picks]'), straight: q('[data-pick-straight]'),
  };
};

async function boot() {
  try {
    setLoad(.05);
    const targets = await buildTargets(COUNT, setLoad);
    particles = createParticles(targets);
    shelf = createShelf({
      canvas: $('.shelf-gl'), camera, reduced, mobile, textureCap: handheld ? TEXTURE_CAP : 0, showcaseRoot: $('[data-showcase]'),
      ui: pickUi('.ch-shelf'),
    });
    pods = createPods({
      scene: shelf.scene, camera, reduced,
      showcase: shelf.showcase, ui: pickUi('.ch-pods'),
    });
    watches = createWatches({
      scene: shelf.scene, camera, reduced,
      showcase: shelf.showcase, ui: pickUi('.ch-watch'), labels: $('.watch-labels'),
    });
    shelf.warm('pod', pods.ready);
    shelf.warm('watch', watches.ready);
    // The watch model is heavy: the band's particles follow once it has loaded.
    watchArtSamples(COUNT, Math.random)
      .then(ink => particles.replaceShape(10, targets.finishWatch(ink)))
      .catch(error => console.error(error));
    scene.add(particles.points);
    $('[data-count]').textContent = COUNT.toLocaleString('en-US');
    resize();
    updateCamera(0, 0, 0);
    composer.render();
    setLoad(1);
    requestAnimationFrame(frame);
    // Let the loader's logo finish painting (index.html sets window.__logoDrawn; at most 4.5 s from
    // opening), then fly it into the header's place as the page appears.
    const reveal = () => {
      const logo = loader.querySelector('.logo-stage'), mark = $('.brand img');
      if (logo && mark && !reduced) {
        const a = logo.querySelector('.logo-draw').getBoundingClientRect(), b = mark.getBoundingClientRect();
        logo.style.transform = `translate(${b.left + b.width / 2 - (a.left + a.width / 2)}px, ${b.top + b.height / 2 - (a.top + a.height / 2)}px) scale(${b.width / a.width})`;
      }
      loader.classList.add('is-done');
      document.body.classList.add('is-ready');
      started = true;
      title.start();
    };
    Promise.race([window.__logoDrawn ?? Promise.resolve(), new Promise(r => setTimeout(r, Math.max(0, 4500 - performance.now())))])
      .then(() => setTimeout(reveal, 250));
  } catch (error) {
    console.error(error);
    loader.classList.add('is-error');
    loader.querySelector('.loader-note').textContent = '当前浏览器无法开启三维画面，请开启硬件加速后刷新。';
  }
}
history.scrollRestoration = 'manual';
scrollTo(0, 0);
boot();
