/**
 * An iPhone 17 Pro Max in one of the style pack's cases. Both are the supplied models:
 *   phone  public/models/iphone17promax.glb (Cosmic Orange, metres, back toward −z)
 *   case   public/models/cases/<id>.glb, the pack's case-only GLBs (node ChuLacquerCase), modelled
 *          in the phone's own frame, so the two sit together as delivered: a full-height camera
 *          window shows the phone's plateau, the print sits on the back below it.
 * Kept as the pack made them: textures, roughness/metal maps, clearcoat.
 *
 * Colours: the phone's own Cosmic Orange, or its body materials recoloured to Apple's Silver and
 * Deep Blue; it shows in the camera window.
 *
 * Seen from behind (+z). Both build top to bottom behind a gold scan line, the case first a gold
 * rimmed ghost that paints in from the top (see surface.js).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { paintUniforms, paintable, setGhostly, sampleSurface } from './surface.js';

// Model measurements (metres): width .079, height .1629, back glass at z −.0131 (camera side −z),
// back glass top (= plateau bottom) at y .0296, vertical centre at y −.00335.
const MODEL = { url: '/models/iphone17promax.glb', width: .079, backZ: -.0131, plateauBottom: .0296, centreY: -.00335 };
const SCALE = .7 / MODEL.width;
// The case in the same frame: x −.0443….0431, y −.0868….0812, back face at z −.0169.
const CASE_BOX = { x: [-.04425, .04312], y: [-.08678, .08122], back: -.016933 };

export const CASE = {
  w: (CASE_BOX.x[1] - CASE_BOX.x[0]) * SCALE,
  h: (CASE_BOX.y[1] - CASE_BOX.y[0]) * SCALE,
  centreY: ((CASE_BOX.y[0] + CASE_BOX.y[1]) / 2 - MODEL.centreY) * SCALE,
  back: (MODEL.backZ - CASE_BOX.back) * SCALE,
};
export const ASPECT = CASE.h / CASE.w;
const TOP = CASE.centreY + CASE.h / 2 + .03;
// Below the camera window the phone waits for the case's paint, so landing particles stay visible.
const CUT_Y = (MODEL.plateauBottom - MODEL.centreY) * SCALE - .012;

/** Apple's iPhone 17 Pro Max colours. `body` is the main anodised colour (sRGB) the model's orange maps to. */
export const FINISHES = {
  orange: { name: '宇宙橙色', body: null },
  silver: { name: '银色', body: 0xdcdcda },
  blue: { name: '深蓝色', body: 0x34445f },
};

const loader = new GLTFLoader();
let phoneModel = null;
const loadPhone = () => (phoneModel ??= loader.loadAsync(MODEL.url).then(g => g.scene));
const cases = {};
const loadCase = id => (cases[id] ??= loader.loadAsync(`/models/cases/${id}.glb`).then(g => g.scene.getObjectByName('ChuLacquerCase')));
const isArt = m => /_Artwork$/.test(m.name);

/** The model frame turned to show its back, scaled, the phone's back glass on z = 0. */
function placed() {
  const inner = new THREE.Group();
  inner.rotation.y = Math.PI;
  inner.scale.setScalar(SCALE);
  inner.position.set(0, -MODEL.centreY * SCALE, MODEL.backZ * SCALE);
  return inner;
}

/** The hero case's ink as particle targets, in the case group's frame. */
export async function phoneArtSamples(style, count, random) {
  const root = new THREE.Group(), inner = placed();
  inner.add((await loadCase(style.id)).clone(true));
  root.add(inner);
  const meshes = [];
  inner.traverse(o => { if (o.isMesh && isArt(o.material)) meshes.push(o); });
  return sampleSurface({ meshes, root, count, random, accept: n => n.z > .5 });
}

export function createPhone(style) {
  const group = new THREE.Group();
  group.userData.craft = 'phone';
  const uniforms = paintUniforms(TOP);
  uniforms.uCutY.value = CUT_Y;
  const inner = placed();
  group.add(inner);
  const caseMaterials = [];

  let finish = 'orange';
  const bodyMaterials = [];
  const applyFinish = () => {
    const target = FINISHES[finish]?.body;
    const refHsl = {};
    if (target != null) new THREE.Color(target).getHSL(refHsl);
    // The model's main body colour has lightness ~.517; other orange parts keep their relation to it.
    for (const { material, original, hsl } of bodyMaterials) {
      if (target == null) material.color.copy(original);
      else material.color.setHSL(refHsl.h, refHsl.s * Math.min(1, hsl.s / .93), Math.min(1, refHsl.l * hsl.l / .517));
    }
  };
  // Own material instances: each item has its own colour and reveal state.
  const ready = Promise.all([
    loadPhone().then(scene => {
      const m = scene.clone(true);
      m.traverse(o => {
        if (!o.isMesh) return;
        o.material = paintable(o.material.clone(), uniforms, { body: true });
        const hsl = {};
        o.material.color.getHSL(hsl);
        if (hsl.s > .4 && hsl.h < .07) bodyMaterials.push({ material: o.material, original: o.material.color.clone(), hsl });
      });
      inner.add(m);
      applyFinish();
    }),
    loadCase(style.id).then(node => {
      const c = node.clone(true);
      c.traverse(o => {
        if (!o.isMesh) return;
        o.material = paintable(o.material.clone(), uniforms, { ground: isArt(o.material) ? style.ground : null });
        o.material.userData.ghostable = true;
        caseMaterials.push(o.material);
      });
      inner.add(c);
    }),
  ]).then(() => group.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }));

  return {
    group, ready,
    setFinish(key) { finish = key; applyFinish(); },
    /** 0..1 of the phone built top to bottom; `glow` lights the scan line. */
    setReveal(r, glow = 0) {
      uniforms.uReveal.value = r; uniforms.uRevealGlow.value = glow;
      group.traverse(o => { if (o.isMesh) o.castShadow = r >= 1; });
    },
    /** 0..1 of the case painted from the top; until 1 the rest is a ghost. */
    setPaint(p) {
      uniforms.uPaintY.value = p >= 1 ? -10 : TOP - p * TOP * 2;
      setGhostly(caseMaterials, p < 1);
    },
    setRim(r) { uniforms.uRim.value = r; },
    /** x runs about −.3 → 1.3 as the glint crosses the case. */
    setGlint(x) { uniforms.uGlint.value = (x - .5) * 1.6; },
    setFrontGlow(v) { uniforms.uFrontGlow.value = v; },
    setInkGlow(v) { uniforms.uInkGlow.value = v; },
    /** Call after the group has moved, before rendering. */
    sync() { uniforms.uGroupInv.value.copy(group.matrixWorld).invert(); },
  };
}
