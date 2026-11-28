/**
 * AirPods Pro cases: the black-gold model from WorkBuddy (public/models/airpods-chu.glb), made from
 * "Air Pods Pro" by bashoot (CC BY 4.0) with the earbuds removed, a hinged lid (node CaseLidPivot,
 * clip Lid_OpenClose) and a printed shell: one material, BlackGold_OriginalChuMotif, driven by a
 * 4096×2048 atlas (left half the front, right half the back). Five more styles swap that atlas
 * (public/pods/<id>/basecolor.jpg, mr.png); the plain sides take the style's ground colour.
 *
 * Display (scroll state 11.6 → 12): six cases on a two-step lacquer plinth; hover lifts one,
 * a click brings it forward and opens its lid, “360°” hands it to the shared showcase.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PATTERNS, POD_STYLES, HERO_POD } from './designs.js';
import { paintUniforms, paintable, setGhostly, sampleSurface } from './surface.js';

// Model (metres, front +z, bottom near y 0): 60.62 × 45.34 × 21.78 mm, centred at y .02277.
const MODEL = { url: '/models/airpods-chu.glb', width: .06062, height: .04534, depth: .02178, centreY: .02277, art: 'BlackGold_OriginalChuMotif', shell: 'SmokedBlack_PolishedShell' };
const SCALE = 1.2 / MODEL.width;
export const COVER = { w: 1.2, h: MODEL.height * SCALE, d: MODEL.depth * SCALE };
export const POD_ASPECT = COVER.h / COVER.w;
const TOP = COVER.h / 2 + .03;
// The clip: closed until LID_CLOSED, fully open LID_SPAN seconds later.
const LID_CLOSED = .9583, LID_SPAN = 2;

const clamp01 = v => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const pad = n => String(n).padStart(2, '0');

let model = null;
const loadModel = () => (model ??= new GLTFLoader().loadAsync(MODEL.url));
const textureLoader = new THREE.TextureLoader();
const styleMaps = {};
/** A style's atlas. glTF uvs start at the top left, so no flip. */
function loadMaps(id) {
  return (styleMaps[id] ??= Promise.all(['basecolor.jpg', 'mr.png'].map(f => textureLoader.loadAsync(`/pods/${id}/${f}`))).then(([base, mr]) => {
    base.colorSpace = THREE.SRGBColorSpace;
    mr.colorSpace = THREE.NoColorSpace;
    for (const t of [base, mr]) { t.flipY = false; t.anisotropy = 8; t.needsUpdate = true; }
    return { base, mr };
  }));
}

/** The model centred on the origin at display size. */
function placed(scene) {
  const inner = new THREE.Group();
  inner.scale.setScalar(SCALE);
  inner.position.y = -MODEL.centreY * SCALE;
  inner.add(scene);
  return inner;
}

/** The hero case's front print as particle targets, in the case group's frame. */
export async function podArtSamples(count, random) {
  const root = new THREE.Group();
  root.add(placed((await loadModel()).scene.clone(true)));
  const meshes = [];
  root.traverse(o => { if (o.isMesh && o.material.name === MODEL.art) meshes.push(o); });
  // The atlas's left half is the front.
  return sampleSurface({ meshes, root, count, random, accept: (n, uv) => n.z > .5 && uv[0] < .5 });
}

/* ---------- one case ---------- */
export function createPod(style) {
  const group = new THREE.Group();
  group.userData.craft = 'pod';
  const uniforms = paintUniforms(TOP);
  uniforms.uCutY.value = 10;
  const materials = [];
  let mixer = null, lid = 0;
  const ready = loadModel().then(async gltf => {
    const scene = gltf.scene.clone(true);
    const maps = style.ground ? await loadMaps(style.id) : null;
    const ground = style.ground ?? '#161412';
    scene.traverse(o => {
      if (!o.isMesh) return;
      const name = o.material.name, m = o.material.clone();
      if (name === MODEL.art && maps) Object.assign(m, { map: maps.base, roughnessMap: maps.mr, metalnessMap: maps.mr, roughness: 1, metalness: 1 });
      if (name === MODEL.shell && style.ground) m.color.set(style.ground);
      const outer = name === MODEL.art || name === MODEL.shell;
      if (outer) [m.clearcoat, m.clearcoatRoughness] = style.coat;
      // Only the shell is a ghost; the cavity, hinge and LED wait for the paint, so the ghost stays one clean outline.
      o.material = paintable(m, uniforms, outer ? { ground: name === MODEL.art ? ground : null } : { body: true });
      if (outer) { o.material.userData.ghostable = true; materials.push(o.material); }
      o.castShadow = o.receiveShadow = true;
    });
    group.add(placed(scene));
    mixer = new THREE.AnimationMixer(scene);
    mixer.clipAction(gltf.animations.find(c => c.name === 'Lid_OpenClose')).play();
    mixer.setTime(LID_CLOSED);
  });

  return {
    group, ready,
    /** 0 shut … 1 open (about 100°). */
    setLid(v) {
      if (!mixer || Math.abs(v - lid) < 1e-4) return;
      lid = v;
      mixer.setTime(LID_CLOSED + v * LID_SPAN);
    },
    setReveal(r, glow = 0) {
      uniforms.uReveal.value = r; uniforms.uRevealGlow.value = glow;
      group.traverse(o => { if (o.isMesh) o.castShadow = r >= 1; });
    },
    setPaint(p) {
      uniforms.uPaintY.value = p >= 1 ? -10 : TOP - p * TOP * 2;
      setGhostly(materials, p < 1);
    },
    setRim(r) { uniforms.uRim.value = r; },
    setGlint(x) { uniforms.uGlint.value = (x - .5) * 1.4; },
    setFrontGlow(v) { uniforms.uFrontGlow.value = v; },
    setInkGlow(v) { uniforms.uInkGlow.value = v; },
    sync() { uniforms.uGroupInv.value.copy(group.matrixWorld).invert(); },
  };
}

/* ---------- the display ---------- */
const DISPLAY_SCALE = .5;
// Two rows of three on a stepped plinth; the back row sits higher.
const slot = k => {
  const back = k < 3, i = k % 3;
  return { x: (i - 1) * .8 + (back ? 0 : .4) - .42, y: back ? .3 : -.3, z: back ? -.5 : .2, yaw: (i % 2 ? -1 : 1) * .2 };
};
const POD_FAVOURITES = 'chu.craft.pods.styles.favourites';

export function createPods({ scene, camera, reduced, ui, showcase }) {
  const items = POD_STYLES.map((style, i) => {
    const pod = createPod(style);
    pod.group.visible = false;
    scene.add(pod.group);
    return { style, pod, i, pos: new THREE.Vector3(), yaw: 0, pitch: 0, lift: 0, glow: 0, scale: 1, lid: 0 };
  });

  // Stepped lacquer plinth with gold lips.
  const plinth = new THREE.Group();
  const lacquer = new THREE.MeshPhysicalMaterial({ color: 0x1a0907, roughness: .35, clearcoat: .8, clearcoatRoughness: .2, transparent: true });
  const goldLip = new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true });
  for (const [y, z, depth] of [[-.3 - COVER.h * DISPLAY_SCALE / 2 - .03, .2, .5], [.3 - COVER.h * DISPLAY_SCALE / 2 - .03, -.5, .5]]) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(3.1, .06, depth), lacquer);
    step.position.set(0, y, z); step.receiveShadow = true;
    const lip = new THREE.Mesh(new THREE.BoxGeometry(3.1, .008, .008), goldLip);
    lip.position.set(0, y + .032, z + depth / 2);
    plinth.add(step, lip);
  }
  plinth.position.x = -.22;
  scene.add(plinth);

  /* ---------- picking ---------- */
  let picked = -1, hovered = -1, interactive = false;
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function hit(event) {
    ndc.set(event.clientX / innerWidth * 2 - 1, -(event.clientY / innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(items.map(it => it.pod.group), true);
    if (!hits.length) return -1;
    let o = hits[0].object;
    while (o && !items.some(it => it.pod.group === o)) o = o.parent;
    return items.findIndex(it => it.pod.group === o);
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
  try { favourites = new Set(JSON.parse(localStorage.getItem(POD_FAVOURITES) || '[]')); } catch { /* private mode */ }
  const saveFavourites = () => { try { localStorage.setItem(POD_FAVOURITES, JSON.stringify([...favourites])); } catch { /* ignore */ } };
  function renderPicks() {
    ui.picks.textContent = favourites.size ? [...favourites].sort((a, b) => a - b).map(i => POD_STYLES[i].name).join(' · ') : '还没有选';
    const on = favourites.has(picked);
    ui.like.setAttribute('aria-pressed', String(on));
    ui.likeLabel.textContent = on ? '已选' : '选这款';
  }
  function pick(i) {
    picked = i;
    ui.root.classList.toggle('has-pick', i >= 0);
    if (i >= 0) {
      const d = POD_STYLES[i];
      ui.index.textContent = pad(i + 1);
      ui.finish.textContent = `AirPods Pro · ${d.caption}`;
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
    showcase.open(items[picked].pod.group, { size: COVER.w * 1.35, name: `${POD_STYLES[picked].name} · AirPods Pro` });
  });
  renderPicks();

  const target = new THREE.Vector3();
  function update(s, hide, dt, time) {
    const show = s > 10.4 && hide < 1;
    interactive = show && Math.abs(s - 12) < .22 && hide < .05;
    if (!interactive && picked >= 0 && !showcase.active && (s < 11.6 || hide > .3)) pick(-1);
    plinth.visible = false;
    if (!show) { items.forEach(it => { it.pod.group.visible = false; }); return; }

    const ghost = smooth(10.45, 10.85, s), build = smooth(10.7, 11.1, s), paint = smooth(11.05, 11.45, s);
    const assemble = smooth(11.6, 12, s);
    // Past the display the cases slide away left; the watch chapter takes the stage.
    const depart = smooth(12.15, 12.75, s);
    const k = 1 - Math.exp(-dt * (reduced ? 30 : 8));
    items.forEach((item, i) => {
      const hero = i === HERO_POD, sl = slot(i), g = item.pod.group;
      // The picked case opens its lid, in the showcase too.
      item.lid += ((i === picked ? .6 : 0) - item.lid) * k * .6;
      item.pod.setLid(item.lid);
      if (showcase.holds(g)) { g.visible = true; g.updateMatrixWorld(true); item.pod.sync(); return; }
      let yaw = sl.yaw, pitch = -.06, scale = DISPLAY_SCALE, lift = 0;
      if (hero) {
        target.set(sl.x * assemble, sl.y * assemble, sl.z * assemble);
        yaw = sl.yaw * assemble;
        pitch = -.06 * assemble;
        scale = THREE.MathUtils.lerp(1, DISPLAY_SCALE, assemble);
        g.visible = true;
      } else {
        const a = smooth(11.62 + i * .025, 11.95 + i * .008, s);
        target.set(THREE.MathUtils.lerp(sl.x + 4.5, sl.x, a), sl.y, sl.z);
        g.visible = a > 0;
      }
      if (picked >= 0) {
        if (i === picked) { target.set(0, -.02, 1.1); yaw = -.3; pitch = .12; scale = .85; }
      } else if (i === hovered) lift = .06;
      target.x -= depart * 5.5;
      if (depart >= 1) g.visible = false;
      const follow = hero && s < 11.6 ? 1 : Math.max(k, .35);
      item.pos.lerp(target, picked === i ? k : follow);
      item.yaw += (yaw - item.yaw) * (hero && s < 11.6 ? 1 : k);
      item.pitch += (pitch - item.pitch) * k;
      item.lift += (lift - item.lift) * k;
      item.scale += (scale - item.scale) * (hero && s < 11.6 ? 1 : k);
      item.glow += ((i === hovered || i === picked ? 1 : 0) - item.glow) * k;
      g.position.set(item.pos.x, item.pos.y + item.lift, item.pos.z);
      g.rotation.set(item.pitch, item.yaw, 0);
      g.scale.setScalar(item.scale);
      g.updateMatrixWorld(true);
      item.pod.sync();

      const phase = (time * .16 + i * .137) % 1.6 - .3;
      if (hero) {
        item.pod.setReveal(build, Math.sin(Math.PI * build) * 2.6);
        item.pod.setPaint(paint);
        item.pod.setRim(ghost * (1 - paint) * .7 + .1 * paint + item.glow * .45);
        item.pod.setFrontGlow(Math.sin(Math.PI * paint) * 2.2);
        item.pod.setInkGlow(paint > 0 ? 1 - smooth(11.4, 11.85, s) : 0);
        item.pod.setGlint(paint >= 1 ? phase : -10);
      } else {
        item.pod.setReveal(1, 0);
        item.pod.setPaint(1);
        item.pod.setRim(.08 + item.glow * .45);
        item.pod.setFrontGlow(0);
        item.pod.setInkGlow(0);
        item.pod.setGlint(phase);
      }
    });
    if (showcase.active && items.some(it => showcase.holds(it.pod.group))) {
      items.forEach(it => { if (!showcase.holds(it.pod.group)) it.pod.group.visible = false; });
    } else {
      plinth.visible = assemble > 0 && depart < 1;
      plinth.children.forEach(m => { m.material.opacity = assemble * (1 - depart); });
    }
  }
  return { update, ready: Promise.all(items.map(it => it.pod.ready)) };
}
