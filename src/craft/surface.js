/**
 * Shared by the phone cases and the AirPods cases, both finished models from the style packs.
 *
 * paintable() patches a model's own material so the object can arrive instead of appearing:
 *   build  — fragments below a scan front are not drawn yet; a gold line rides the front (uReveal)
 *   ghost  — below the paint front the surface is a faint glass ghost with a gold fresnel rim
 *   paint  — the paint front sweeps down (uPaintY), a bright line on it (uFrontGlow); ink that has
 *            just landed glows and cools (uInkGlow); later a glint crosses the ink (uGlint)
 * Everything is measured in the item's own frame (uGroupInv), so it holds while the item moves.
 *
 * sampleSurface() picks particle targets on a model's printed faces, coloured by its texture.
 */
import * as THREE from 'three';

/** Uniforms shared by every material of one item. `top` is just above the item's top edge. */
export function paintUniforms(top) {
  return {
    uGroupInv: { value: new THREE.Matrix4() }, uTop: { value: top },
    uReveal: { value: 1 }, uRevealGlow: { value: 0 },
    uPaintY: { value: -10 }, uCutY: { value: -10 },
    uGhost: { value: .05 }, uRim: { value: 0 }, uFrontGlow: { value: 0 }, uInkGlow: { value: 0 }, uGlint: { value: -10 },
  };
}

/**
 * @param material  the model's material (patched in place; pass a clone)
 * @param uniforms  from paintUniforms()
 * @param body      the device inside: below uCutY it is hidden until the paint front passes, so
 *                  particles landing on the case stay visible; never a ghost itself
 * @param ground    for printed faces: the ground colour, so ink (anything else) can glow and glint
 */
export function paintable(material, uniforms, { body = false, ground = null } = {}) {
  const own = { uGround: { value: new THREE.Color(ground ?? 0) } };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms, own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uGroupInv;\nvarying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = ( uGroupInv * modelMatrix * vec4( transformed, 1. ) ).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTop, uReveal, uRevealGlow, uPaintY, uCutY, uGhost, uRim, uFrontGlow, uInkGlow, uGlint;
        uniform vec3 uGround;
        varying vec3 vLocal;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float revealFront = uTop - uReveal * ( uTop * 2. + .04 );
        if ( vLocal.y < revealFront - .003 ) discard;
        ${body ? 'if ( vLocal.y < uCutY && vLocal.y < uPaintY ) discard;\nfloat painted = 1.;'
               : 'float painted = smoothstep( uPaintY - .015, uPaintY + .015, vLocal.y );'}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float ink = ${ground ? 'clamp( length( diffuseColor.rgb - uGround ) * 2.5, 0., 1. )' : '0.'};
        diffuseColor.a *= mix( uGhost, 1., painted );`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        {
          totalEmissiveRadiance += vec3( 1.5, .9, .42 ) * exp( -pow( ( vLocal.y - revealFront ) / .02, 2. ) ) * uRevealGlow;
          // The ghost: a gold rim that keeps its outline readable, fading as the paint arrives.
          float fres = pow( 1. - abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 2.2 );
          float rim = fres * uRim * mix( 1., .3, painted );
          totalEmissiveRadiance += vec3( 1., .6, .26 ) * rim;
          diffuseColor.a = max( diffuseColor.a, min( rim * .6, 1. ) );
          // The paint front, then fresh ink glowing and cooling behind it.
          float line = exp( -pow( ( vLocal.y - uPaintY ) / .012, 2. ) ) * uFrontGlow;
          totalEmissiveRadiance += vec3( 1.5, .88, .42 ) * line;
          diffuseColor.a = max( diffuseColor.a, min( line, 1. ) );
          float fresh = exp( -max( vLocal.y - uPaintY, 0. ) / .14 ) * painted;
          totalEmissiveRadiance += mix( diffuseColor.rgb, vec3( 1., .74, .36 ), .55 ) * ink * fresh * uInkGlow * 2.4;
          float gl = vLocal.x * .5 - vLocal.y * .6;
          totalEmissiveRadiance += diffuseColor.rgb * ink * exp( -pow( ( gl - uGlint ) / .07, 2. ) ) * 1.2 * painted;
        }`);
  };
  material.customProgramCacheKey = () => `paint|${body}|${!!ground}`;
  return material;
}

/**
 * Make a set of patched materials see-through while painting, back to how they were once done
 * (recompiles only on change). Materials that were blended to begin with stay blended.
 */
export function setGhostly(materials, on) {
  for (const m of materials) {
    const base = m.userData.ghostBase ??= { transparent: m.transparent, depthWrite: m.depthWrite };
    const transparent = on || base.transparent;
    if (m.transparent === transparent) continue;
    m.transparent = transparent;
    m.depthWrite = on ? false : base.depthWrite;
    m.needsUpdate = true;
  }
}

const srgbToLinear = c => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);

/**
 * `count` points on the given meshes where their texture has ink, in `root`'s frame.
 * The ground is the texture's commonest colour; points are drawn area-weighted and kept with a
 * chance that grows with how far their pixel is from the ground, so strong ink gathers more.
 * `accept(normal, uv)` limits the faces (e.g. only the front); normals are turned toward +z.
 * Vertices are read as posed (morph targets applied); `uv` names the uv set the print uses.
 * Returns positions (lifted a hair off the surface) and linear colours. Yields to the page every
 * few milliseconds, so sampling that runs while someone is scrolling never freezes a frame.
 */
export async function sampleSurface({ meshes, root, count, random, accept = () => true, uv: uvName = 'uv' }) {
  let slice = performance.now();
  const breathe = async () => {
    if (performance.now() - slice < 8) return;
    await new Promise(r => setTimeout(r, 0));
    slice = performance.now();
  };
  root.updateMatrixWorld(true);
  const rootInv = root.matrixWorld.clone().invert();
  const image = meshes[0].material.map.image;
  const w = Math.min(1024, image.width), h = Math.round(w * image.height / image.width);
  const ctx = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;

  // Ground: the commonest colour, 4 bits per channel.
  const hist = new Map();
  for (let i = 0; i < px.length; i += 16) {
    const key = (px[i] >> 4) << 8 | (px[i + 1] >> 4) << 4 | px[i + 2] >> 4;
    hist.set(key, (hist.get(key) || 0) + 1);
  }
  const mode = [...hist].sort((a, b) => b[1] - a[1])[0][0];
  const ground = [(mode >> 8 & 15) * 16 + 8, (mode >> 4 & 15) * 16 + 8, (mode & 15) * 16 + 8];

  // Triangles in root space, with their uvs; area-weighted.
  const tris = [], cdf = [];
  let total = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3();
  for (const mesh of meshes) {
    const m = rootInv.clone().multiply(mesh.matrixWorld);
    const g = mesh.geometry, P = g.attributes.position, U = g.attributes[uvName], index = g.index;
    const tri = index ? index.count / 3 : P.count / 3;
    for (let t = 0; t < tri; t++) {
      if ((t & 1023) === 0) await breathe();
      const i0 = index ? index.getX(t * 3) : t * 3, i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1, i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
      mesh.getVertexPosition(i0, a).applyMatrix4(m); mesh.getVertexPosition(i1, b).applyMatrix4(m); mesh.getVertexPosition(i2, c).applyMatrix4(m);
      n.subVectors(b, a).cross(e.subVectors(c, a));
      const area = n.length() / 2;
      if (area <= 0) continue;
      // Printed faces look toward +z (the viewer) in both models; winding is not relied on.
      n.normalize();
      if (n.z < 0) n.negate();
      const uv = [U.getX(i0), U.getY(i0), U.getX(i1), U.getY(i1), U.getX(i2), U.getY(i2)];
      if (!accept(n, [(uv[0] + uv[2] + uv[4]) / 3, (uv[1] + uv[3] + uv[5]) / 3])) continue;
      tris.push({ a: a.toArray(), b: b.toArray(), c: c.toArray(), n: n.toArray(), uv });
      cdf.push(total += area);
    }
  }

  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  let found = 0;
  for (let tries = 0; found < count && tries < count * 120; tries++) {
    if ((tries & 4095) === 0) await breathe();
    const r = random() * total;
    let lo = 0, hi = cdf.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cdf[mid] < r) lo = mid + 1; else hi = mid; }
    const t = tris[lo];
    let s = random(), q = random();
    if (s + q > 1) { s = 1 - s; q = 1 - q; }
    const k0 = 1 - s - q;
    const u = t.uv[0] * k0 + t.uv[2] * s + t.uv[4] * q, v = t.uv[1] * k0 + t.uv[3] * s + t.uv[5] * q;
    // glTF uvs start at the image's top left.
    const x = Math.min(w - 1, Math.max(0, Math.floor(u * w))), y = Math.min(h - 1, Math.max(0, Math.floor(v * h)));
    const p = (y * w + x) * 4;
    const diff = (Math.abs(px[p] - ground[0]) + Math.abs(px[p + 1] - ground[1]) + Math.abs(px[p + 2] - ground[2])) / 765;
    if (diff < .1 || random() > diff * 2.2) continue;
    for (let k = 0; k < 3; k++) {
      pos[found * 3 + k] = t.a[k] * k0 + t.b[k] * s + t.c[k] * q + t.n[k] * .004;
      col[found * 3 + k] = srgbToLinear(px[p + k] / 255);
    }
    found++;
  }
  // Too little ink to fill every particle: repeat what was found.
  for (let i = found; i < count; i++) {
    const j = Math.floor(random() * Math.max(found, 1));
    pos.copyWithin(i * 3, j * 3, j * 3 + 3);
    col.copyWithin(i * 3, j * 3, j * 3 + 3);
  }
  return { pos, col };
}
