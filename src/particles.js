import * as THREE from 'three';
import { SHAPES, SEQUENCE, TYPE } from './targets.js';

/**
 * One draw call. Every shape lives in its own data textures (position + arrival order, colour,
 * normal), read by gl_VertexID. Only the pair being crossed (A -> B) is bound, so any number of
 * shapes costs the same per frame. Positions are mix(A, B, t) plus an offset that is zero at both
 * ends: every plateau is exact and every return lands on the original point.
 */
const vertexShader = /* glsl */`
  attribute vec4 aRand; // size, phase, delay jitter, swirl
  uniform sampler2D uPosA, uColA, uNorA, uPosB, uColB, uNorB, uPosDust;
  uniform int uTypeA, uTypeB, uSeg;
  uniform float uF, uTime, uSpin, uDiscSpin, uDiscTilt, uSize, uViewH, uIntro;
  uniform float uFocus, uAperture, uSwirl, uMouseForce, uMotion, uAspect;
  uniform float uScan, uScanY, uBurst, uFade;
  uniform vec2 uMouse;
  uniform int uWidth;
  varying vec3 vColor;
  varying float vAlpha, vSoft;

  mat3 rotY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
  mat3 rotZ(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
  mat3 rotX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
  vec3 flow(vec3 p, float t){
    return vec3(
      sin(p.y*1.7 + t*.61 + cos(p.z*1.3 + t*.23)),
      sin(p.z*1.5 + t*.53 + cos(p.x*1.1 - t*.31)),
      sin(p.x*1.3 - t*.47 + cos(p.y*1.6 + t*.19)));
  }
  float ease(float t){ return t*t*t*(t*(t*6.-15.)+10.); }

  mat3 place(int type){
    if (type == ${TYPE.object}) return rotY(uSpin);
    if (type == ${TYPE.cloud}) return rotY(uTime*.018);
    if (type == ${TYPE.disc}) return rotX(uDiscTilt) * rotZ(uDiscSpin);
    // The case stays put so the solid case drawn over it lines up; the camera does the turning.
    if (type == ${TYPE.case}) return mat3(1.);
    return rotY(sin(uTime*.23)*.13);
  }
  // Objects are lit: front faces read, back faces recede, a gold rim on the silhouette.
  vec3 shade(vec3 c, vec3 n, vec3 v){
    float facing = dot(n, v);
    float light = .35 + .9 * max(dot(n, normalize(vec3(-.4, .7, .6))), 0.);
    float rim = pow(1. - abs(facing), 3.);
    return c * light * 1.5 * (facing < 0. ? .2 : 1.) + vec3(1., .62, .3) * rim * .22;
  }

  void main(){
    ivec2 texel = ivec2(gl_VertexID % uWidth, gl_VertexID / uWidth);
    vec4 pa = texelFetch(uPosA, texel, 0), pb = texelFetch(uPosB, texel, 0);
    mat3 ma = place(uTypeA), mb = place(uTypeB);
    vec3 A = ma * pa.xyz, B = mb * pb.xyz;

    // The destination decides the order of arrival: objects rise, patterns bloom, the seal is
    // written glyph by glyph. While one region settles the rest is still in flight.
    float d = (pb.w * .82 + aRand.z * .18) * .6;
    float t = ease(clamp((uF - d) / .4, 0., 1.));
    float arc = sin(3.14159 * t);

    vec3 p = mix(A, B, t);
    // Coherent field sampled at the source: neighbours travel together as ribbons.
    vec3 field = flow(A*.55 + B*.2, uTime*.22 + float(uSeg)*1.7);
    float twist = arc * (.7 + aRand.w*.5) * uSwirl;
    p = rotY(twist * .5) * p;
    p += field * arc * (.42 + aRand.w*.22) * uSwirl;
    p.z += arc * (.35 + aRand.w*.6) * uSwirl;

    // Intro: arrive from the dispersed cloud.
    vec3 dust = rotY(uTime*.018) * texelFetch(uPosDust, texel, 0).xyz;
    float intro = ease(clamp((uIntro - aRand.z*.45) / .55, 0., 1.));
    p = mix(dust * 1.25, p, intro);
    // Hand-off into the inspection page: burst outward and thin out.
    float burst = ease(clamp((uBurst - aRand.z*.35) / .65, 0., 1.));
    p = mix(p, dust * 1.7 + flow(dust, uTime*.3) * .4, burst);

    p += flow(p*3.1 + aRand.y, uTime*.7) * .0035 * uMotion;

    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vec3 v = normalize(-mv.xyz);
    vec3 ca = texelFetch(uColA, texel, 0).rgb, cb = texelFetch(uColB, texel, 0).rgb;
    if (uTypeA == ${TYPE.object}) ca = shade(ca, normalize(mat3(modelViewMatrix) * (ma * texelFetch(uNorA, texel, 0).xyz)), v);
    if (uTypeB == ${TYPE.object}) cb = shade(cb, normalize(mat3(modelViewMatrix) * (mb * texelFetch(uNorB, texel, 0).xyz)), v);
    vec3 c = mix(ca, cb, t);
    c += arc * vec3(.5, .22, .08) * .35 * uSwirl;
    // Gold scan band while the inspection page prepares.
    float band = exp(-pow((p.y - uScanY) / .07, 2.)) * uScan;
    c += vec3(1.4, .7, .25) * band;

    float coc = abs(-mv.z - uFocus) * uAperture;
    float size = uSize * aRand.x * (1. + coc * 5.) * (1. + band * .8);
    float twinkle = .75 + .25 * sin(uTime * (1.2 + aRand.w*2.) + aRand.y);
    vAlpha = twinkle / (1. + coc*coc*110.) * mix(.25, 1., intro) * smoothstep(.25, 1.4, -mv.z) * (1. - burst * .85) * uFade;
    vSoft = clamp(coc * 6., 0., 1.);
    vColor = c;

    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(size * projectionMatrix[1][1] * uViewH * .5 / -mv.z, 1., 36.);

    // Pointer parts the particles in screen space.
    vec2 ndc = gl_Position.xy / gl_Position.w;
    vec2 dlt = (ndc - uMouse) * vec2(uAspect, 1.);
    float r = length(dlt);
    float push = uMouseForce * exp(-r*r*18.);
    gl_Position.xy += normalize(dlt + 1e-5) / vec2(uAspect, 1.) * push * .09 * gl_Position.w;
    vColor += vec3(1., .7, .4) * push * .6;
  }
`;

const fragmentShader = /* glsl */`
  varying vec3 vColor;
  varying float vAlpha, vSoft;
  void main(){
    vec2 q = gl_PointCoord - .5;
    float d2 = dot(q, q);
    if (d2 > .25) discard;
    float core = exp(-d2 * mix(34., 9., vSoft));
    float ring = smoothstep(.25, .17, d2) * vSoft * .35;
    gl_FragColor = vec4(vColor * (core + ring) * vAlpha, 1.);
  }
`;

function dataTexture(values, count, width, height, extra) {
  const data = new Float32Array(width * height * 4);
  for (let i = 0; i < count; i++) {
    data[i * 4] = values[i * 3]; data[i * 4 + 1] = values[i * 3 + 1]; data[i * 4 + 2] = values[i * 3 + 2];
    data[i * 4 + 3] = extra ? extra[i] : 1;
  }
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createParticles(targets) {
  const { count, shapes, rand } = targets;
  const width = 1024, height = Math.ceil(count / width);
  const textures = shapes.map(shape => ({
    pos: dataTexture(shape.pos, count, width, height, shape.order),
    col: dataTexture(shape.col, count, width, height),
    nor: dataTexture(shape.nor, count, width, height),
  }));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 12);

  const uniforms = {
    uPosA: { value: null }, uColA: { value: null }, uNorA: { value: null },
    uPosB: { value: null }, uColB: { value: null }, uNorB: { value: null },
    uPosDust: { value: textures[1].pos }, uWidth: { value: width },
    uTypeA: { value: 0 }, uTypeB: { value: 0 }, uSeg: { value: 0 }, uF: { value: 0 },
    uTime: { value: 0 }, uSpin: { value: 0 }, uDiscSpin: { value: 0 }, uDiscTilt: { value: -.32 },
    uSize: { value: .0068 }, uViewH: { value: 1 }, uIntro: { value: 0 }, uFocus: { value: 6 }, uAperture: { value: .02 },
    uSwirl: { value: 1 }, uMouse: { value: new THREE.Vector2(9, 9) }, uMouseForce: { value: 0 }, uAspect: { value: 1 },
    uMotion: { value: 1 }, uScan: { value: 0 }, uScanY: { value: 0 }, uBurst: { value: 0 }, uFade: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;

  const end = SEQUENCE.length - 1;
  /** Bind the pair of shapes crossed at `state` (0..end), following SEQUENCE. */
  function setState(state) {
    const s = Math.min(Math.max(state, 0), end);
    const seg = Math.min(Math.floor(s), end - 1);
    const a = SEQUENCE[seg], b = SEQUENCE[seg + 1];
    uniforms.uSeg.value = seg;
    uniforms.uF.value = s - seg;
    uniforms.uPosA.value = textures[a].pos; uniforms.uColA.value = textures[a].col; uniforms.uNorA.value = textures[a].nor;
    uniforms.uPosB.value = textures[b].pos; uniforms.uColB.value = textures[b].col; uniforms.uNorB.value = textures[b].nor;
    uniforms.uTypeA.value = SHAPES[a].type; uniforms.uTypeB.value = SHAPES[b].type;
  }
  setState(0);
  /** Swap in a shape that arrived late (the watch band). */
  function replaceShape(k, shape) {
    const t = textures[k];
    for (const [tex, values, extra] of [[t.pos, shape.pos, shape.order], [t.col, shape.col], [t.nor, shape.nor]]) {
      const data = tex.image.data;
      for (let i = 0; i < count; i++) {
        data[i * 4] = values[i * 3]; data[i * 4 + 1] = values[i * 3 + 1]; data[i * 4 + 2] = values[i * 3 + 2];
        data[i * 4 + 3] = extra ? extra[i] : 1;
      }
      tex.needsUpdate = true;
    }
  }
  return {
    points, uniforms, count, setState, replaceShape,
    dispose() { geometry.dispose(); material.dispose(); textures.forEach(t => Object.values(t).forEach(x => x.dispose())); },
  };
}
