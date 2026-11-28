/**
 * Particle targets. Particle i owns one point in every shape; the scroll walks the list and
 * the last chapter returns to shape 0, so each particle lands exactly where it started.
 *
 *   0 器  phoenix vessel — real surface samples of the user's GLB         (object)
 *   1 散  P1 = P0 + a fixed outward direction                              (cloud)
 *   2 纹  the vessel's lid pattern laid flat                               (disc)
 *   3 鼓  paired-bird drum — real surface samples of the second GLB         (object)
 *   4 豆  云鸟漆豆, the centre of the team's typographic poster             (flat)
 *   5 印  楚凤新生 split into a seal, read right column first               (flat)
 *   6 绘  the hero phone case's print, laid flat and large                    (flat)
 *   7 附  the same points on the back of that case                            (case)
 *   8 展  the hero AirPods case's front print, laid flat and wide              (flat)
 *   9 合  the same points on the front of that case                           (case)
 *  10 织  the hero watch band's print, straight                              (case)
 *
 * SEQUENCE is the order the scroll walks: back to the vessel at 归, then artwork → case → dust
 * (the phone shelf), artwork → cover → dust (the AirPods display), band → dust (the watches).
 * The band waits for its model (~21 MB, loaded after the page opens): until then it is a copy of
 * the dust, then finishWatch() builds it and the particles swap it in.
 * 6/7 and 8/9 are sampled on the models' own textured faces (surface.js), so each particle lands
 * on its own stroke of ink; the flat shapes are the same points with depth removed, enlarged.
 * Each shape also carries an arrival order (0..1) that decides when its points settle.
 */
import { PHONE_STYLES, HERO_PHONE } from './craft/designs.js';
import { ASPECT, CASE, phoneArtSamples } from './craft/phone.js';
import { POD_ASPECT, COVER, podArtSamples } from './craft/pods.js';
import { BAND } from './craft/watch.js';

export const TYPE = { object: 0, cloud: 1, disc: 2, flat: 3, case: 4 };
export const SEQUENCE = [0, 1, 2, 3, 4, 5, 0, 6, 7, 1, 8, 9, 1, 10, 1, 1];
export const ART_H = 3.1, ART_W = ART_H / ASPECT;
export const POD_ART_W = 2.9, POD_ART_H = POD_ART_W * POD_ASPECT;
const RECORD = 16; // int16 xyz | uint8 rgb | int8 normal | uint8 group | pad

let seed = 0x2f6e2b1;
const random = () => ((seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
const srgbToLinear = c => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);

async function loadBin(url, count, scale) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const buffer = await response.arrayBuffer();
  const view = new DataView(buffer);
  if (buffer.byteLength / RECORD < count) throw new Error(`${url}: not enough points`);
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), nor = new Float32Array(count * 3);
  const group = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const o = i * RECORD;
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = view.getInt16(o + k * 2, true) / 32767 * scale;
      col[i * 3 + k] = srgbToLinear(view.getUint8(o + 6 + k) / 255);
      nor[i * 3 + k] = view.getInt8(o + 9 + k) / 127;
    }
    group[i] = view.getUint8(o + 12);
  }
  return { pos, col, nor, group };
}

/** P1 = P0 + a fixed outward direction: irregular, sparse at the edge, a few bright stars. */
function disperse(vessel, count) {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  const palette = [[1, .78, .5], [1, .55, .3], [.92, .22, .1], [.85, .86, .95]];
  for (let i = 0; i < count; i++) {
    const p = [vessel.pos[i * 3], vessel.pos[i * 3 + 1], vessel.pos[i * 3 + 2]];
    const u = random() * 2 - 1, a = random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const d = [p[0] * .9 + s * Math.cos(a), p[1] * .55 + u * .8, p[2] * .9 + s * Math.sin(a)];
    const len = Math.hypot(...d) || 1;
    const reach = .5 + 6.2 * random() ** 1.9;
    pos[i * 3] = p[0] + d[0] / len * reach;
    pos[i * 3 + 1] = p[1] + d[1] / len * reach * .62;
    pos[i * 3 + 2] = p[2] + d[2] / len * reach * 1.35;
    const tone = palette[random() < .62 ? 0 : random() < .55 ? 1 : random() < .6 ? 2 : 3];
    const keep = .35 + .65 * random();
    const lum = vessel.col[i * 3] * .3 + vessel.col[i * 3 + 1] * .55 + vessel.col[i * 3 + 2] * .15;
    const glow = random() < .07 ? .95 : .2 + lum * 1.6;
    for (let k = 0; k < 3; k++) col[i * 3 + k] = tone[k] * keep * glow;
  }
  return { pos, col, nor: new Float32Array(count * 3), group: new Uint8Array(count) };
}

/**
 * Pair two clouds by their screen footprint: rank into horizontal bands by y,
 * then by x inside each band. Neighbours stay neighbours, so morphs sweep instead of scramble.
 */
function bandOrder(pos, count) {
  const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => pos[b * 3 + 1] - pos[a * 3 + 1]);
  const size = Math.ceil(count / Math.round(Math.sqrt(count)));
  for (let start = 0; start < count; start += size) {
    const band = order.slice(start, start + size).sort((a, b) => (pos[a * 3] + pos[a * 3 + 2] * .25) - (pos[b * 3] + pos[b * 3 + 2] * .25));
    for (let k = 0; k < band.length; k++) order[start + k] = band[k];
  }
  return order;
}

/** Reorder `target` so particle i receives the target point that matches its place in `source`. */
function match(source, target, count) {
  const a = bandOrder(source.pos, count), b = bandOrder(target.pos, count);
  const out = { pos: new Float32Array(count * 3), col: new Float32Array(count * 3), nor: new Float32Array(count * 3), group: new Uint8Array(count) };
  if (target.surf) out.surf = new Float32Array(count * 3);
  for (let k = 0; k < count; k++) {
    const i = a[k], j = b[k];
    for (let c = 0; c < 3; c++) {
      out.pos[i * 3 + c] = target.pos[j * 3 + c];
      out.col[i * 3 + c] = target.col[j * 3 + c];
      out.nor[i * 3 + c] = target.nor[j * 3 + c];
    }
    out.group[i] = target.group[j];
    if (target.surf) for (let c = 0; c < 3; c++) out.surf[i * 3 + c] = target.surf[j * 3 + c];
  }
  return out;
}

const ORDER = {
  rise: (p, i, s) => (p[i * 3 + 1] / s + 1) / 2 * .88 + random() * .12,
  fall: (p, i, s) => (1 - p[i * 3 + 1] / s) / 2 * .88 + random() * .12,
  bloom: (p, i, s) => Math.min(1, Math.hypot(p[i * 3], p[i * 3 + 1]) / s) * .9 + random() * .1,
  scatter: () => random(),
  // 楚 凤 新 生 settle one after another, each from its top; the seal border is stamped last.
  seal: (p, i, s, g) => {
    if (g === 4) return .9 + random() * .1;
    const top = g % 2 === 0 ? 1 : 0; // 楚/新 sit in the upper cells
    return g * .21 + (top - p[i * 3 + 1] / s) * .1 + random() * .04;
  },
};

export const SHAPES = [
  { name: '器', file: 'vessel', scale: 1.25, type: TYPE.object, order: 'rise' },
  { name: '散', type: TYPE.cloud, order: 'scatter' },
  { name: '纹', file: 'lid', scale: 1.85, type: TYPE.disc, order: 'bloom' },
  { name: '鼓', file: 'drum', scale: 1.42, type: TYPE.object, order: 'rise' },
  { name: '豆', file: 'dou', scale: 1.7, type: TYPE.flat, order: 'fall', boost: 1.1 },
  { name: '印', file: 'seal', scale: 1.72, type: TYPE.flat, order: 'seal', boost: 1.2 },
  { name: '绘', scale: ART_H / 2, type: TYPE.flat, order: 'fall', boost: .4 },
  // Packed onto a small surface: dimmer per point, or the case would bloom into a white slab.
  { name: '附', scale: CASE.h / 2, type: TYPE.case, order: 'fall', boost: .11 },
  { name: '展', scale: POD_ART_H / 2, type: TYPE.flat, order: 'fall', boost: .4 },
  { name: '合', scale: COVER.h / 2, type: TYPE.case, order: 'fall', boost: .12 },
  { name: '织', scale: BAND.h / 2, type: TYPE.case, order: 'fall', boost: .14 },
];

/**
 * A model's printed points (`surf`, on the object) and the same points flat and enlarged (`pos`):
 * depth dropped, centred on (0, cy), scaled by k.
 */
function laidFlat({ pos: surf, col }, count, k, cy = 0) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = surf[i * 3] * k;
    pos[i * 3 + 1] = (surf[i * 3 + 1] - cy) * k;
  }
  return { pos, col, nor: new Float32Array(count * 3), group: new Uint8Array(count), surf };
}

function onCase(art, count) {
  const nor = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) nor[i * 3 + 2] = 1;
  return { pos: Float32Array.from(art.surf), col: Float32Array.from(art.col), nor, group: new Uint8Array(count) };
}

export async function buildTargets(count, onProgress = () => {}) {
  seed = 0x2f6e2b1;
  let loaded = 0;
  const [files, phoneInk, podInk] = await Promise.all([
    Promise.all(SHAPES.map(shape => shape.file
      ? loadBin(`data/${shape.file}.bin`, count, shape.scale).then(r => (onProgress(.1 + .6 * ++loaded / 5), r))
      : null)),
    phoneArtSamples(PHONE_STYLES[HERO_PHONE], count, random),
    podArtSamples(count, random),
  ]);
  const artwork = laidFlat(phoneInk, count, ART_H / CASE.h, CASE.centreY);
  const podArtwork = laidFlat(podInk, count, POD_ART_W / COVER.w);
  const shapes = [files[0], disperse(files[0], count)];
  for (let k = 2; k < 6; k++) shapes.push(match(shapes[k - 1], files[k], count));
  // 归 is the vessel again, so the artwork is paired with the vessel; the case keeps the artwork's pairing.
  const art = match(shapes[0], artwork, count);
  shapes.push(art, onCase(art, count));
  // The AirPods artwork follows dust, so it pairs with the dust; its cover keeps the artwork's pairing.
  const podArt = match(shapes[1], podArtwork, count);
  shapes.push(podArt, onCase(podArt, count));
  // The band, for now the dust itself.
  shapes.push({ pos: Float32Array.from(shapes[1].pos), col: Float32Array.from(shapes[1].col), nor: new Float32Array(count * 3), group: new Uint8Array(count), placeholder: true });
  onProgress(.85);
  const finish = (shape, k) => {
    const def = SHAPES[k], order = ORDER[def.order];
    const extent = def.scale ?? 1;
    shape.order = new Float32Array(count);
    for (let i = 0; i < count; i++) shape.order[i] = Math.min(1, Math.max(0, order(shape.pos, i, extent, shape.group[i])));
    if (def.boost && !shape.placeholder) for (let i = 0; i < shape.col.length; i++) shape.col[i] *= def.boost;
    return shape;
  };
  shapes.forEach(finish);
  const dust = shapes[1];
  /** The band from its samples (on the band, straight), paired with the dust it comes from. */
  const finishWatch = ink => finish(match(dust, { pos: ink.pos, col: ink.col, nor: new Float32Array(count * 3), group: new Uint8Array(count) }, count), 10);
  const rand = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const big = random();
    rand[i * 4] = big > .985 ? 2.6 + random() * 2.2 : big > .93 ? 1.5 + random() * .7 : .55 + random() * .7;
    rand[i * 4 + 1] = random() * Math.PI * 2;
    rand[i * 4 + 2] = random();
    rand[i * 4 + 3] = random();
  }
  return { count, shapes, rand, finishWatch };
}
