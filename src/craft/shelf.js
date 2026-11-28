/**
 * The solid phone cases, drawn on their own transparent canvas above the particles (so the
 * particles' bloom does not wash them out) with the main camera. Four styles from the style pack.
 *
 *   state 7.45 → 7.85  the hero case's outline fades in as a gold-rimmed ghost while particles land
 *   state 7.7  → 8.15  phone and case build top to bottom behind a gold scan line
 *   state 8.05 → 8.45  the print paints in; fresh ink glows and cools; a halo blooms behind
 *   state 8.6  → 9     it steps onto a shelf; the other three slide in beside it, standing like books
 *   state 9           hover lifts a case, a click pulls it out to face you, a second click returns it
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PATTERNS, PHONE_STYLES, HERO_PHONE } from './designs.js';
import { createPhone, CASE, FINISHES } from './phone.js';
import { setGhostly } from './surface.js';
import './shelf.css';

const clamp01 = v => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const pad = n => String(n).padStart(2, '0');
const FAVOURITES_KEY = 'chu.craft.phone.styles.favourites';

// Shelf layout, in world units around the origin.
const GAP = .36, BOOK_YAW = .95;
const slotX = k => (k - (PHONE_STYLES.length - 1) / 2) * GAP;
const PLANK_Y = CASE.centreY - CASE.h / 2 - .035;

/**
 * 360° showcase: takes one object off its shelf, brings it to the middle of the screen at a size
 * that fills most of it, and lets the viewer turn it any way (drag, with inertia), zoom (wheel)
 * and leave (button, Esc). When idle it turns slowly. On leaving it flies back to where it was.
 */
function createShowcase({ camera, root, reduced }) {
  const name = root.querySelector('[data-showcase-name]');
  let held = null, opening = false, phase = 0, size = 1, zoom = 1, yaw = 0, pitch = 0, vYaw = 0, vPitch = 0, drag = null;
  const start = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), scale: 1 };
  const dir = new THREE.Vector3(), point = new THREE.Vector3(), quat = new THREE.Quaternion(), euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const ease = t => t * t * (3 - 2 * t);

  root.addEventListener('pointerdown', e => {
    if (!held || e.target.closest('button')) return;
    e.preventDefault();
    drag = { x: e.clientX, y: e.clientY };
    root.setPointerCapture(e.pointerId);
  });
  root.addEventListener('pointermove', e => {
    if (!drag) return;
    // Capped so one fast flick spins it a turn or two, not twenty.
    vYaw = THREE.MathUtils.clamp((e.clientX - drag.x) * .009, -.18, .18);
    vPitch = THREE.MathUtils.clamp((e.clientY - drag.y) * .007, -.12, .12);
    yaw += vYaw; pitch = THREE.MathUtils.clamp(pitch + vPitch, -1.35, 1.35);
    drag = { x: e.clientX, y: e.clientY };
  });
  root.addEventListener('pointerup', () => { drag = null; });
  root.addEventListener('pointercancel', () => { drag = null; });
  root.addEventListener('wheel', e => { e.preventDefault(); zoom = THREE.MathUtils.clamp(zoom * Math.exp(e.deltaY * .0012), .55, 1.8); }, { passive: false });
  root.querySelector('[data-showcase-close]').addEventListener('click', () => close());
  addEventListener('keydown', e => { if (e.key === 'Escape' && held) close(); });

  function open(group, options) {
    if (held) return;
    held = group; opening = true; phase = 0; size = options.size; zoom = 1; yaw = 0; pitch = 0; vYaw = vPitch = 0;
    start.pos.copy(group.position); start.quat.copy(group.quaternion); start.scale = group.scale.x;
    name.textContent = options.name;
    root.hidden = false;
    document.documentElement.classList.add('is-showcase');
  }
  function close() { opening = false; }

  function update(dt) {
    if (!held) return;
    phase = clamp01(phase + (opening ? 1 : -1) * dt / (reduced ? .2 : .75));
    if (!opening && phase <= 0) {
      held.position.copy(start.pos); held.quaternion.copy(start.quat); held.scale.setScalar(start.scale);
      held = null; drag = null;
      root.hidden = true;
      document.documentElement.classList.remove('is-showcase');
      return;
    }
    if (!drag) {
      yaw += vYaw; pitch = THREE.MathUtils.clamp(pitch + vPitch, -1.35, 1.35);
      vYaw *= .93; vPitch *= .9;
      if (Math.abs(vYaw) < .0008 && !reduced) yaw += dt * .32;
    }
    // Straight down the middle of the screen (the camera's view offset included).
    dir.set(0, 0, .5).unproject(camera).sub(camera.position).normalize();
    const dist = size * zoom / (.62 * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    point.copy(camera.position).addScaledVector(dir, dist);
    quat.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromEuler(euler.set(pitch, yaw, 0)));
    const e = ease(phase);
    held.position.lerpVectors(start.pos, point, e);
    held.quaternion.slerpQuaternions(start.quat, quat, e);
    held.scale.setScalar(THREE.MathUtils.lerp(start.scale, 1, e));
  }
  return { open, close, update, holds: g => held === g, get active() { return !!held; } };
}

export function createShelf({ canvas, camera, reduced, mobile, textureCap = 0, ui, showcaseRoot }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.75));
  if (textureCap) renderer.capabilities.maxTextureSize = Math.min(renderer.capabilities.maxTextureSize, textureCap);
  renderer.setClearColor(0x000000, 0);
  // Neutral tone mapping keeps lacquer red and foil gold true; soft shadows ground the cases.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = .95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .03).texture;
  scene.environmentIntensity = .75;
  // A large soft key from upper left, a warm kicker behind, studio fill from the environment.
  const key = new THREE.DirectionalLight(0xfff3e6, 1.6); key.position.set(-1.6, 2.6, 3.2);
  key.castShadow = true;
  key.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 1.4, bottom: -1.4, near: .5, far: 9 });
  key.shadow.radius = 6;
  key.shadow.bias = -.0004;
  key.shadow.normalBias = .012;
  const rim = new THREE.DirectionalLight(0xff8a50, 1.2); rim.position.set(2.6, 1.4, -2.2);
  scene.add(key, rim);

  // A lacquer plank with a gold lip.
  const plank = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(GAP * PHONE_STYLES.length + .9, .05, .62),
    new THREE.MeshPhysicalMaterial({ color: 0x1a0907, roughness: .35, clearcoat: .8, clearcoatRoughness: .2, transparent: true }));
  board.receiveShadow = true;
  const lip = new THREE.Mesh(new THREE.BoxGeometry(GAP * PHONE_STYLES.length + .9, .008, .008),
    new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true }));
  lip.position.set(0, .026, .31);
  plank.add(board, lip);
  plank.position.y = PLANK_Y;
  scene.add(plank);

  const items = PHONE_STYLES.map((style, i) => {
    const phone = createPhone(style);
    phone.setFinish(style.phone);
    phone.group.visible = false;
    scene.add(phone.group);
    return { style, phone, i, pos: new THREE.Vector3(), yaw: 0, pitch: 0, lift: 0, glow: 0 };
  });

  // A soft halo that blooms behind the case as its print completes.
  const haloTexture = (() => {
    const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), ctx = c.getContext('2d');
    const gr = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,214,150,.9)'); gr.addColorStop(.35, 'rgba(230,120,60,.35)'); gr.addColorStop(1, 'rgba(120,30,10,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture, transparent: true, depthWrite: false, opacity: 0, toneMapped: false }));
  halo.scale.set(2.4, 2.4, 1);
  halo.position.set(0, 0, -.35);
  scene.add(halo);

  const showcase = createShowcase({ camera, root: showcaseRoot, reduced });

  /* ---------- picking ---------- */
  let picked = -1, hovered = -1, interactive = false;
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function hit(event) {
    ndc.set(event.clientX / innerWidth * 2 - 1, -(event.clientY / innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(items.map(it => it.phone.group), true);
    if (!hits.length) return -1;
    let o = hits[0].object;
    while (o && !items.some(it => it.phone.group === o)) o = o.parent;
    return items.findIndex(it => it.phone.group === o);
  }
  addEventListener('pointermove', e => {
    if (!interactive || showcase.active) { hovered = -1; return; }
    hovered = hit(e);
    document.body.classList.toggle('is-pointing', hovered >= 0);
  }, { passive: true });
  addEventListener('click', e => {
    if (!interactive || showcase.active || e.target.closest('a, button, .chapter, .top, .rail, .showcase')) return;
    const i = hit(e);
    pick(i === picked ? -1 : i);
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && picked >= 0 && !showcase.active) pick(-1); });

  /* ---------- chapter UI ---------- */
  let favourites = new Set();
  try { favourites = new Set(JSON.parse(localStorage.getItem(FAVOURITES_KEY) || '[]')); } catch { /* private mode */ }
  const saveFavourites = () => { try { localStorage.setItem(FAVOURITES_KEY, JSON.stringify([...favourites])); } catch { /* ignore */ } };
  function renderPicks() {
    ui.picks.textContent = favourites.size ? [...favourites].sort((a, b) => a - b).map(i => PHONE_STYLES[i].name).join(' · ') : '还没有选';
    const on = favourites.has(picked);
    ui.like.setAttribute('aria-pressed', String(on));
    ui.likeLabel.textContent = on ? '已选' : '选这款';
  }
  function pick(i) {
    picked = i;
    ui.root.classList.toggle('has-pick', i >= 0);
    if (i >= 0) {
      const d = PHONE_STYLES[i];
      ui.index.textContent = pad(i + 1);
      ui.finish.textContent = `iPhone 17 Pro Max · ${FINISHES[d.phone].name}`;
      ui.name.textContent = d.name;
      ui.text.textContent = d.text;
      ui.sources.innerHTML = '源自纹样 ' + d.sources.map(p => `<span><b>${pad(p)}</b>${PATTERNS[p].name}</span>`).join('<i>+</i>');
      ui.pick.classList.remove('is-in'); void ui.pick.offsetWidth; ui.pick.classList.add('is-in');
    }
    renderPicks();
  }
  ui.like.addEventListener('click', () => {
    if (picked < 0) return;
    favourites.has(picked) ? favourites.delete(picked) : favourites.add(picked);
    saveFavourites(); renderPicks();
  });
  ui.back.addEventListener('click', () => pick(-1));
  ui.view.addEventListener('click', () => {
    if (picked < 0) return;
    const d = PHONE_STYLES[picked];
    showcase.open(items[picked].phone.group, { size: CASE.h * 1.05, name: `${d.name} · iPhone 17 Pro Max · ${FINISHES[d.phone].name}` });
  });
  renderPicks();

  /* ---------- frame ---------- */
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
  }
  addEventListener('resize', resize);
  resize();

  const target = new THREE.Vector3();
  let drawn = false;
  /**
   * @param s      scroll state (7 artwork, 8 case, 9 shelf; the AirPods follow to 12)
   * @param hide   0..1, the stage leaving (卷二 scrolling in, or the inspection hand-off)
   * @param before called after the showcase moves and before rendering (the AirPods update here)
   */
  function update(s, hide, dt, time, before = () => {}) {
    showcase.update(dt);
    const show = s > 7.5 && hide < 1;
    canvas.style.opacity = (1 - hide).toFixed(3);
    interactive = show && Math.abs(s - 9) < .22 && hide < .05;
    if (!interactive && picked >= 0 && !showcase.active && (s < 8.6 || hide > .3)) pick(-1);
    if (!interactive) document.body.classList.remove('is-pointing');
    if (!show) {
      if (drawn) { renderer.clear(); drawn = false; }
      // The AirPods and watches still tidy up (hide, drop their captions) while the stage is gone.
      before();
      return;
    }
    drawn = true;
    // Past the shelf the phones slide away left; the AirPods chapter takes the stage.
    const depart = smooth(9.15, 9.75, s);
    const ghost = smooth(7.45, 7.85, s), build = smooth(7.7, 8.15, s), paint = smooth(8.05, 8.45, s);
    const assemble = smooth(8.6, 9, s);
    halo.material.opacity = Math.sin(Math.PI * smooth(8.25, 8.75, s)) * .75;
    halo.visible = halo.material.opacity > .01;
    const k = 1 - Math.exp(-dt * (reduced ? 30 : 8));

    items.forEach((item, i) => {
      const hero = i === HERO_PHONE;
      // Where it is going this frame.
      let yaw, pitch = 0, lift = 0;
      if (hero) {
        target.set(slotX(i) * assemble, 0, 0);
        yaw = BOOK_YAW * assemble;
      } else {
        const a = smooth(8.62 + i * .02, 8.95 + i * .008, s);
        target.set(THREE.MathUtils.lerp(3.4 + i * .3, slotX(i), a), 0, 0);
        yaw = BOOK_YAW;
        item.phone.group.visible = a > 0;
      }
      if (picked >= 0) {
        if (i === picked) { target.set(0, .08, .78); yaw = -.22; pitch = .04; }
        else target.x += i < picked ? -.16 : .16;
      } else if (i === hovered) lift = .08;
      target.x -= depart * 5.5;
      const g = item.phone.group;
      if (depart >= 1) g.visible = false;

      if (s < 8.6 || !hero || assemble < 1) {
        // Scroll-driven: follow closely so it never lags the particles.
        item.pos.lerp(target, hero && s < 8.6 ? 1 : Math.max(k, .35));
      } else item.pos.lerp(target, k);
      item.yaw += (yaw - item.yaw) * (hero && s < 8.6 ? 1 : k);
      item.pitch += (pitch - item.pitch) * k;
      item.lift += (lift - item.lift) * k;
      item.glow += ((i === hovered || i === picked ? 1 : 0) - item.glow) * k;
      if (!showcase.holds(g)) {
        g.position.set(item.pos.x, item.pos.y + item.lift, item.pos.z);
        g.rotation.set(item.pitch, item.yaw, 0);
      }
      g.updateMatrixWorld(true);
      item.phone.sync();

      // Light: hero rim while a ghost, the paint front, a glint crossing every case.
      const phase = (time * .16 + i * .137) % 1.6 - .3;
      if (hero) {
        g.visible = depart < 1;
        item.phone.setReveal(build, Math.sin(Math.PI * build) * 2.6);
        item.phone.setPaint(paint);
        item.phone.setRim(ghost * (1 - paint) * 1.6 + .12 * paint + item.glow * .5);
        item.phone.setFrontGlow(Math.sin(Math.PI * paint) * 2.2);
        item.phone.setInkGlow(paint > 0 ? 1 - smooth(8.4, 8.85, s) : 0);
        item.phone.setGlint(paint >= 1 ? phase : -10);
      } else {
        item.phone.setReveal(1, 0);
        item.phone.setPaint(1);
        item.phone.setRim(.1 + item.glow * .55);
        item.phone.setFrontGlow(0);
        item.phone.setInkGlow(0);
        item.phone.setGlint(phase);
      }
    });
    plank.children.forEach(m => { m.material.opacity = assemble * (1 - depart); });
    plank.visible = assemble > 0 && depart < 1;
    // In the showcase only the held object stays on stage.
    if (showcase.active && items.some(it => showcase.holds(it.phone.group))) {
      items.forEach(it => { if (!showcase.holds(it.phone.group)) it.phone.group.visible = false; });
      plank.visible = false;
    }
    halo.visible = halo.visible && !showcase.active;
    before();
    renderer.render(scene, camera);
  }

  /* ---------- warm-up ---------- */
  /**
   * The first frame that shows a product compiles its shaders and uploads its textures: measured
   * 1.96 s for the phones, 0.38 s the AirPods, 1.23 s the watches, all in one frame. Do it ahead,
   * one product at a time as each loads: compile (in parallel where the driver allows) both the
   * solid and the see-through variant the paint-in switches to, upload textures one per idle slot,
   * then one hidden frame for what compiling misses (the shadow pass).
   */
  const idle = () => new Promise(r => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 120 }) : setTimeout(r, 16)));
  let warming = Promise.resolve();
  function warm(kind, ready) {
    warming = warming.then(() => ready).then(async () => {
      const groups = scene.children.filter(o => o.userData.craft === kind);
      const materials = new Set(), textures = new Set();
      groups.forEach(g => g.traverse(o => {
        if (!o.isMesh) return;
        materials.add(o.material);
        for (const v of Object.values(o.material)) if (v?.isTexture) textures.add(v);
      }));
      const ghostable = [...materials].filter(m => m.userData.ghostable);
      for (const see of [true, false]) {
        setGhostly(ghostable, see);
        await Promise.all(groups.map(g => renderer.compileAsync(g, camera, scene)));
      }
      for (const t of textures) { await idle(); renderer.initTexture(t); }
      await idle();
      // Not while the stage is in use: then the real frames have done it already.
      if (drawn) return;
      const was = scene.children.map(o => o.visible);
      scene.children.forEach(o => { o.visible = !o.userData.craft || o.userData.craft === kind; });
      renderer.render(scene, camera);
      scene.children.forEach((o, i) => { o.visible = was[i]; });
      renderer.clear();
    }).catch(error => console.error(error));
    return warming;
  }
  warm('phone', Promise.all(items.map(it => it.phone.ready)));

  return { update, scene, showcase, warm, get picked() { return picked; } };
}
