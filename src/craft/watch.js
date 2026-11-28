/**
 * Apple Watch Ultra 2 with a Chu woven band: the band pack's animated model
 * (public/models/watch-ultra2.glb, made from "Apple Watch Ultra 2" by polyman, CC BY 4.0), groups
 * WatchBody and ChuWovenBand. The band carries five unroll morphs driven by the clip
 * Band_Straighten (3 s, closed loop → straight); the clip also lifts the root, which is cancelled
 * here so both poses stay centred. The other three styles swap the band's colour and
 * roughness/metal maps (public/watch/<id>/); two band layers are see-through by a shared mask.
 *
 * Scroll (states 12.4 → 15):
 *   织  particles settle on the straight band; it builds as a gold-rimmed ghost and paints in
 *   环  the band curls back into its loop; the watch body scans in once the loop has closed
 *   佩  the four stand in a row, as in the pack's render, a caption under each; hover lifts one,
 *       a click brings it forward, “拉直” unrolls it to show the whole band, “360°” as elsewhere
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PATTERNS, WATCH_STYLES, HERO_WATCH } from './designs.js';
import { paintUniforms, paintable, setGhostly, sampleSurface } from './surface.js';

// Straight band ≈ .184 m long (root lifted .092 in the clip); the loop stands ≈ .074 m tall.
const MODEL = { url: '/models/watch-ultra2.glb', band: 'ChuWovenBand', body: 'WatchBody', root: 'ChuWatchUltra2', clip: 'Band_Straighten', length: .184, prefix: '01-black-gold_' };
const SCALE = 2.6 / MODEL.length;
export const BAND = { h: MODEL.length * SCALE };
// Which see-through mask each blended band layer takes.
const MASKS = { sTxeXXVKohXeDJU: 'alpha-a', lgIBGhMXHpTEcfq: 'alpha-b' };
const CLIP_LENGTH = 3;

const clamp01 = v => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const pad = n => String(n).padStart(2, '0');

let model = null;
export const loadWatch = () => (model ??= new GLTFLoader().loadAsync(MODEL.url));
const textureLoader = new THREE.TextureLoader();
const maps = {};
function texture(url, colour) {
  return (maps[url] ??= textureLoader.loadAsync(url).then(t => {
    // glTF uvs start at the top left; the band print uses the second uv set.
    t.flipY = false; t.channel = 1; t.anisotropy = 8;
    t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  }));
}
const isBandPrint = m => m.name.startsWith(MODEL.prefix);
const maskOf = m => MASKS[m.name.slice(MODEL.prefix.length)];

/** One posed copy of the model inside a centred, scaled frame. */
function posed(gltf) {
  const scene = gltf.scene.clone(true);
  const inner = new THREE.Group();
  inner.scale.setScalar(SCALE);
  inner.add(scene);
  const root = scene.getObjectByName(MODEL.root);
  const mixer = new THREE.AnimationMixer(scene);
  const action = mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, MODEL.clip));
  action.setLoop(THREE.LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  /** 0 the closed loop … 1 straight. */
  const pose = v => {
    action.time = v * CLIP_LENGTH;
    mixer.update(0);
    root.position.set(0, 0, 0);
  };
  pose(0);
  return { scene, inner, pose, body: scene.getObjectByName(MODEL.body), band: scene.getObjectByName(MODEL.band) };
}

/** The hero band's print, straight, as particle targets in the item's frame. */
export async function watchArtSamples(count, random) {
  const p = posed(await loadWatch());
  p.pose(1);
  const root = new THREE.Group();
  root.add(p.inner);
  const meshes = [];
  p.band.traverse(o => { if (o.isMesh && isBandPrint(o.material)) meshes.push(o); });
  return sampleSurface({ meshes, root, count, random, uv: 'uv1', accept: n => n.z > .5 });
}

/* ---------- one watch ---------- */
export function createWatch(style) {
  const group = new THREE.Group();
  group.userData.craft = 'watch';
  const bandU = paintUniforms(BAND.h / 2 + .05), bodyU = paintUniforms(.7);
  const bandMaterials = [];
  let p = null;
  const ready = loadWatch().then(async gltf => {
    p = posed(gltf);
    const [base, mr, alphaA, alphaB] = await Promise.all([
      style.id === WATCH_STYLES[0].id ? null : texture(`/watch/${style.id}/base.jpg`, true),
      style.id === WATCH_STYLES[0].id ? null : texture(`/watch/${style.id}/mr.png`, false),
      texture('/watch/alpha-a.png', false), texture('/watch/alpha-b.png', false),
    ]);
    const alpha = { 'alpha-a': alphaA, 'alpha-b': alphaB };
    p.scene.traverse(o => {
      if (!o.isMesh) return;
      const m = o.material.clone();
      const inBody = !!p.body.getObjectById(o.id);
      if (isBandPrint(o.material)) {
        if (base) Object.assign(m, { map: base, roughnessMap: mr, metalnessMap: mr });
        // The hero's colour image no longer carries the mask; every style takes it from here.
        if (maskOf(o.material)) m.alphaMap = alpha[maskOf(o.material)];
        // The model's sheen is full white, right for Cycles; in three.js it greys dark weaves out.
        m.sheenColor?.multiplyScalar(.22);
      }
      o.material = inBody ? paintable(m, bodyU, { body: true }) : paintable(m, bandU, { ground: isBandPrint(o.material) ? style.ground : null });
      if (!inBody) { o.material.userData.ghostable = true; bandMaterials.push(o.material); }
      o.castShadow = o.receiveShadow = true;
    });
    group.add(p.inner);
  });

  let unroll = 0;
  return {
    group, ready,
    /** 0 worn (loop) … 1 straight; the body hides while the band is open, as the pack advises. */
    setUnroll(v) {
      if (!p) return;
      if (Math.abs(v - unroll) > 1e-4) { unroll = v; p.pose(v); }
      p.body.visible = v < .02;
    },
    setReveal(r, glow = 0) {
      bandU.uReveal.value = r; bandU.uRevealGlow.value = glow;
      group.traverse(o => { if (o.isMesh) o.castShadow = r >= 1; });
    },
    setBodyReveal(r, glow = 0) { bodyU.uReveal.value = r; bodyU.uRevealGlow.value = glow; },
    setPaint(v) {
      bandU.uPaintY.value = v >= 1 ? -10 : bandU.uTop.value - v * bandU.uTop.value * 2;
      setGhostly(bandMaterials, v < 1);
    },
    setRim(r) { bandU.uRim.value = r; },
    setGlint(x) { bandU.uGlint.value = (x - .5) * 2.2; },
    setFrontGlow(v) { bandU.uFrontGlow.value = v; },
    setInkGlow(v) { bandU.uInkGlow.value = v; },
    sync() {
      bandU.uGroupInv.value.copy(group.matrixWorld).invert();
      bodyU.uGroupInv.value.copy(bandU.uGroupInv.value);
    },
  };
}

/* ---------- the row ---------- */
const DISPLAY_SCALE = .58, GAP = .88, ROW_YAW = -1.15;
const slotX = k => (k - (WATCH_STYLES.length - 1) / 2) * GAP;
const WATCH_FAVOURITES = 'chu.craft.watch.favourites';

export function createWatches({ scene, camera, reduced, ui, showcase, labels }) {
  const items = WATCH_STYLES.map((style, i) => {
    const watch = createWatch(style);
    watch.group.visible = false;
    scene.add(watch.group);
    return { style, watch, i, pos: new THREE.Vector3(), yaw: 0, pitch: 0, lift: 0, glow: 0, scale: 1, unroll: 1, straight: false };
  });
  const tags = WATCH_STYLES.map(style => {
    const el = document.createElement('span');
    const [no, name] = style.caption.split(' / ');
    el.innerHTML = `<b>${no}</b>${name}`;
    labels.append(el);
    return el;
  });

  /* ---------- picking ---------- */
  let picked = -1, hovered = -1, interactive = false;
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), box = new THREE.Box3();
  function hit(event) {
    ndc.set(event.clientX / innerWidth * 2 - 1, -(event.clientY / innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(items.map(it => it.watch.group), true);
    if (!hits.length) {
      // The loop is hollow: a click inside it still means that watch.
      return items.findIndex(it => it.watch.group.visible && raycaster.ray.intersectsBox(box.setFromObject(it.watch.group)));
    }
    let o = hits[0].object;
    while (o && !items.some(it => it.watch.group === o)) o = o.parent;
    return items.findIndex(it => it.watch.group === o);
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

  let favourites = new Set();
  try { favourites = new Set(JSON.parse(localStorage.getItem(WATCH_FAVOURITES) || '[]')); } catch { /* private mode */ }
  const saveFavourites = () => { try { localStorage.setItem(WATCH_FAVOURITES, JSON.stringify([...favourites])); } catch { /* ignore */ } };
  function renderPicks() {
    ui.picks.textContent = favourites.size ? [...favourites].sort((a, b) => a - b).map(i => WATCH_STYLES[i].name).join(' · ') : '还没有选';
    const on = favourites.has(picked);
    ui.like.setAttribute('aria-pressed', String(on));
    ui.likeLabel.textContent = on ? '已选' : '选这款';
    ui.straight.textContent = picked >= 0 && items[picked].straight ? '戴回' : '拉直看纹样';
  }
  function pick(i) {
    if (picked >= 0 && picked !== i) items[picked].straight = false;
    picked = i;
    ui.root.classList.toggle('has-pick', i >= 0);
    if (i >= 0) {
      const d = WATCH_STYLES[i];
      ui.index.textContent = pad(i + 1);
      ui.finish.textContent = `Apple Watch Ultra 2 · ${d.caption}`;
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
  ui.straight.addEventListener('click', () => {
    if (picked < 0) return;
    items[picked].straight = !items[picked].straight;
    renderPicks();
  });
  ui.view.addEventListener('click', () => {
    if (picked < 0) return;
    showcase.open(items[picked].watch.group, { size: items[picked].straight ? BAND.h * 1.05 : 1.5, name: `${WATCH_STYLES[picked].name} · Apple Watch Ultra 2` });
  });
  renderPicks();

  const target = new THREE.Vector3(), tag = new THREE.Vector3();
  function update(s, hide, dt, time) {
    const show = s > 12.4 && hide < 1;
    interactive = show && Math.abs(s - 15) < .22 && hide < .05;
    if (!interactive && picked >= 0 && !showcase.active && (s < 14.6 || hide > .3)) pick(-1);
    const ghost = smooth(12.4, 12.8, s), build = smooth(12.6, 13, s), paint = smooth(13, 13.3, s);
    const curl = smooth(13.3, 13.85, s), body = smooth(13.8, 14.15, s), assemble = smooth(14.6, 15, s);
    const k = 1 - Math.exp(-dt * (reduced ? 30 : 8));
    const held = items.find(it => showcase.holds(it.watch.group));

    items.forEach((item, i) => {
      const hero = i === HERO_WATCH, g = item.watch.group;
      tags[i].style.opacity = '0';
      if (!show) { g.visible = false; return; }
      // Unrolled: the hero by the scroll until it is on display; any watch by its “拉直” toggle.
      const wantStraight = hero && assemble <= 0 ? 1 - curl : item.straight && i === picked ? 1 : 0;
      item.unroll += (wantStraight - item.unroll) * (hero && assemble <= 0 ? 1 : k * .55);
      // Close the last of the loop at once: the body only shows on a closed loop.
      if (!wantStraight && item.unroll < .05) item.unroll = 0;
      item.watch.setUnroll(item.unroll < .002 ? 0 : item.unroll);
      if (held) {
        g.visible = held === item;
        if (held === item) { g.updateMatrixWorld(true); item.watch.sync(); }
        return;
      }
      let yaw = ROW_YAW, pitch = 0, scale = DISPLAY_SCALE, lift = 0;
      if (hero) {
        target.set(slotX(i) * assemble, 0, 0);
        // Straight it faces you; as the loop closes the camera turns, then it joins the row.
        yaw = THREE.MathUtils.lerp(0, ROW_YAW, assemble);
        scale = THREE.MathUtils.lerp(1, DISPLAY_SCALE, assemble);
        g.visible = true;
      } else {
        const a = smooth(14.62 + i * .025, 14.95 + i * .008, s);
        target.set(THREE.MathUtils.lerp(slotX(i) + 4.5, slotX(i), a), 0, 0);
        g.visible = a > 0;
      }
      if (picked >= 0) {
        if (i === picked) { target.set(-.15, .05, 1); yaw = item.straight ? 0 : -.45; pitch = .05; scale = item.straight ? .72 : .8; }
        else target.x += i < picked ? -.25 : .25;
      } else if (i === hovered) lift = .07;
      const follow = hero && s < 14.6 ? 1 : Math.max(k, .35);
      item.pos.lerp(target, picked === i ? k : follow);
      item.yaw += (yaw - item.yaw) * (hero && s < 14.6 ? 1 : k);
      item.pitch += (pitch - item.pitch) * k;
      item.lift += (lift - item.lift) * k;
      item.scale += (scale - item.scale) * (hero && s < 14.6 ? 1 : k);
      item.glow += ((i === hovered || i === picked ? 1 : 0) - item.glow) * k;
      g.position.set(item.pos.x, item.pos.y + item.lift, item.pos.z);
      g.rotation.set(item.pitch, item.yaw, 0);
      g.scale.setScalar(item.scale);
      g.updateMatrixWorld(true);
      item.watch.sync();

      const phase = (time * .16 + i * .137) % 1.6 - .3;
      if (hero) {
        item.watch.setReveal(build, Math.sin(Math.PI * build) * 2.6);
        item.watch.setPaint(paint);
        item.watch.setRim(ghost * (1 - paint) * .8 + .08 * paint + item.glow * .4);
        item.watch.setFrontGlow(Math.sin(Math.PI * paint) * 2.2);
        item.watch.setInkGlow(paint > 0 ? 1 - smooth(13.3, 13.7, s) : 0);
        item.watch.setGlint(paint >= 1 ? phase : -10);
        item.watch.setBodyReveal(assemble > 0 ? 1 : body, Math.sin(Math.PI * body) * 2.2);
      } else {
        item.watch.setReveal(1, 0);
        item.watch.setPaint(1);
        item.watch.setRim(.06 + item.glow * .4);
        item.watch.setFrontGlow(0);
        item.watch.setInkGlow(0);
        item.watch.setGlint(phase);
        item.watch.setBodyReveal(1, 0);
      }
      // The caption under each watch in the row, as in the render.
      if (assemble > 0 && picked < 0 && g.visible) {
        tag.set(slotX(i), -.42, 0).project(camera);
        tags[i].style.transform = `translate(${((tag.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - tag.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%, 0)`;
        tags[i].style.opacity = (assemble * (1 - hide)).toFixed(3);
      }
    });
  }
  return { update, ready: Promise.all(items.map(it => it.watch.ready)) };
}
