import * as THREE from 'three';
import { injectSurfaceArtwork,sampleSurfaceArtwork } from './surface-artwork.js';
import { createInspectionStarfield,inspectionStarVertex,inspectionStarFragment } from './inspection-starfield.js';
import { magneticVertexDeclarations,magneticVertexDisplacement } from './gesture/magnetic-pointer.js';

/** Sample only the supplied model's existing triangles; never create replacement geometry. */
function* createParticleSteps(model, size, renderer, count = 40000) {
  let seed = 27183;
  const random = () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; };
  const meshes = [];
  let triangleCount = 0;
  model.updateMatrixWorld(true);
  model.traverse(mesh => {
    if (mesh.isMesh && mesh.visible && mesh.geometry?.attributes.position) {
      meshes.push(mesh);
      triangleCount += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
    }
  });
  // Stratified surface-area sampling bounds preparation cost for million-face scans.
  const stride = Math.max(1, Math.ceil(triangleCount / 60000));
  const pool = [], cumulative = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3();
  let area = 0;
  for (const mesh of meshes) {
    const { geometry } = mesh;
    const positions = geometry.attributes.position, indices = geometry.index;
    const triangles = (indices?.count ?? positions.count) / 3;
    for (let start = 0; start < triangles; start += stride) {
      if(start&&Math.floor(start/stride)%3000===0)yield;
      const remaining = Math.min(stride, triangles - start);
      const offset = (start + Math.floor(random() * remaining)) * 3;
      const ia = indices ? indices.getX(offset) : offset;
      const ib = indices ? indices.getX(offset + 1) : offset + 1;
      const ic = indices ? indices.getX(offset + 2) : offset + 2;
      a.fromBufferAttribute(positions, ia).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(positions, ib).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(positions, ic).applyMatrix4(mesh.matrixWorld);
      const weight = ab.subVectors(b, a).cross(ac.subVectors(c, a)).length() * .5 * remaining;
      if (!weight) continue;
      area += weight;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const group = geometry.groups.find(item => offset >= item.start && offset < item.start + item.count);
      pool.push({ mesh, ia, ib, ic, material: materials[group?.materialIndex ?? 0] });
      cumulative.push(area);
    }
  }
  if (!pool.length) throw new Error('模型没有可取样的三角表面');
  const pixels = new Map();
  const pixelData = map => {
    if (!map?.image) return null;
    if (pixels.has(map)) return pixels.get(map);
    let data = null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 512;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(map.image, 0, 0, 512, 512);
      data = context.getImageData(0, 0, 512, 512).data;
    } catch { /* Keep the material's base color when the image cannot be sampled. */ }
    pixels.set(map, data);
    return data;
  };
  const positions = new Float32Array(count * 3), colors = new Float32Array(count * 3);
  const stars = createInspectionStarfield(count);
  const point = new THREE.Vector3(), localPoint=new THREE.Vector3(),localNormal=new THREE.Vector3(), uv = new THREE.Vector2(), tint = new THREE.Color();
  const scale = Math.max(size.x, size.y, size.z);
  for (let i = 0; i < count; i++) {
    if(i&&i%1000===0)yield;
    const target = random() * area;
    let low = 0, high = pool.length - 1;
    while (low < high) { const mid = (low + high) >> 1; if (cumulative[mid] < target) low = mid + 1; else high = mid; }
    const { mesh, ia, ib, ic, material } = pool[low];
    const attributes = mesh.geometry.attributes;
    const r = Math.sqrt(random()), s = random();
    const wa = 1 - r, wb = r * (1 - s), wc = r * s;
    a.fromBufferAttribute(attributes.position, ia); b.fromBufferAttribute(attributes.position, ib); c.fromBufferAttribute(attributes.position, ic);
    localPoint.copy(a).multiplyScalar(wa).addScaledVector(b, wb).addScaledVector(c, wc);
    point.copy(localPoint).applyMatrix4(mesh.matrixWorld);
    point.toArray(positions, i * 3);
    tint.copy(material.color ?? new THREE.Color(0xc6a476));
    const data = pixelData(material.map);
    if (data && attributes.uv) {
      uv.set(attributes.uv.getX(ia) * wa + attributes.uv.getX(ib) * wb + attributes.uv.getX(ic) * wc,
        attributes.uv.getY(ia) * wa + attributes.uv.getY(ib) * wb + attributes.uv.getY(ic) * wc);
      material.map.updateMatrix(); material.map.transformUv(uv);
      const x = THREE.MathUtils.clamp(Math.floor(uv.x * 511), 0, 511);
      const y = THREE.MathUtils.clamp(Math.floor(uv.y * 511), 0, 511);
      const offset = (y * 512 + x) * 4;
      tint.multiply(new THREE.Color().setRGB(data[offset] / 255, data[offset + 1] / 255, data[offset + 2] / 255).convertSRGBToLinear());
    }
    const n=attributes.normal;
    localNormal.set(n?n.getX(ia)*wa+n.getX(ib)*wb+n.getX(ic)*wc:0,n?n.getY(ia)*wa+n.getY(ib)*wb+n.getY(ic)*wc:1,n?n.getZ(ia)*wa+n.getZ(ib)*wb+n.getZ(ic)*wc:0);
    sampleSurfaceArtwork(material,localPoint,localNormal,tint,pixelData,uv);
    tint.lerp(new THREE.Color(0xd6ad70), .16).multiplyScalar(1.7).toArray(colors, i * 3);
  }
  pixels.clear();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aStarPosition', new THREE.BufferAttribute(stars.positions.slice(), 3));
  geometry.setAttribute('aStar', new THREE.BufferAttribute(stars.appearance.slice(), 4));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(stars.seeds.slice(), 1));
  const uniforms = {
    uScatter: { value: 0 }, uAlpha: { value: 1 }, uTime: { value: 0 },
    uPixelRatio: { value: renderer.getPixelRatio() }, uHologram: {value:0},
    uScan: {value:1}, uHeight: {value:size.y}, uScale: {value:scale},
    // Cursor field (gesture/magnetic-pointer.js): ordinary particles part, the four colour stars follow.
    uFieldPosition:{value:new THREE.Vector2(-1e4,-1e4)}, uFieldViewport:{value:new THREE.Vector2(1,1)}, uFieldStrength:{value:0},
    uFieldRadius:{value:110}, uFieldCaptured:{value:-1}, uFieldStarOffsets:{value:Array.from({length:4},()=>new THREE.Vector2())},
  };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `
      attribute vec3 aStarPosition; attribute vec4 aStar; attribute float aSeed;
      uniform float uScatter,uTime,uPixelRatio,uScan,uHeight,uScale;
      varying vec3 vColor; varying vec4 vStar; varying float vSeed,vScanMask,vScanBand,vExpanded;
      ${inspectionStarVertex}
      ${magneticVertexDeclarations}
      void main() {
        float scanY=uHeight*(uScan*1.09-.545);
        vScanMask=uScan>=.99999?1.:1.-smoothstep(scanY-uHeight*.008,scanY+uHeight*.006,position.y);
        vScanBand=uScan>.001&&uScan<.99999?exp(-pow((position.y-scanY)/(uHeight*.024),2.)):0.;
        vec3 p = mix(position,inspectionStarPosition(aStarPosition,aStar,uTime,uScale),uScatter);
        p.y+=vScanBand*aSeed*uHeight*.022;
        p.x+=sin(aSeed*72.+uTime*2.)*vScanBand*uHeight*.008;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        vExpanded=smoothstep(.08,.85,uScatter);
        gl_PointSize=inspectionPointSize(aSeed,aStar,vExpanded,-mv.z,uScale)*uPixelRatio;
        ${magneticVertexDisplacement}
        vColor = color; vSeed = aSeed; vStar=aStar;
      }`,
    fragmentShader: inspectionStarFragment,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'Supplied-model surface particles';
  points.frustumCulled = false;
  points.renderOrder = 2;
  return {
    points, uniforms, count,
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

export function createInspectionParticles(...args){
  const steps=createParticleSteps(...args);let step;do{step=steps.next();}while(!step.done);return step.value;
}
export async function createInspectionParticlesAsync(...args){
  const steps=createParticleSteps(...args);let step;
  do{step=steps.next();if(!step.done){if(globalThis.scheduler?.yield)await scheduler.yield();else await new Promise(resolve=>setTimeout(resolve,0));}}while(!step.done);
  return step.value;
}

export function attachInspectionReveal(materials, size) {
  const reveal = { value: 1, hologram: {value:0}, time: {value:0}, scan: {value:1}, sweep:{value:.8} };
  const frequency = 95 / Math.max(size.x, size.y, size.z);
  for (const material of materials) {
    material.onBeforeCompile = shader => {
      injectSurfaceArtwork(material,shader);
      shader.uniforms.uInspectionReveal = reveal;
      shader.uniforms.uInspectionHologram = reveal.hologram;
      shader.uniforms.uInspectionTime = reveal.time;
      shader.uniforms.uInspectionScan = reveal.scan;
      shader.uniforms.uInspectionSweep = reveal.sweep;
      shader.vertexShader = `varying vec3 vInspectionPosition;\n${shader.vertexShader}`;
      shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>',
        'vInspectionPosition = (modelMatrix * vec4(transformed, 1.)).xyz;\n#include <project_vertex>');
      shader.fragmentShader = `uniform float uInspectionReveal,uInspectionHologram,uInspectionTime,uInspectionScan,uInspectionSweep; varying vec3 vInspectionPosition;\n${shader.fragmentShader}`;
      shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
        #include <clipping_planes_fragment>
        float inspectionY=vInspectionPosition.y/${size.y.toFixed(6)};
        float inspectionFront=uInspectionScan*1.09-.545;
        if(uInspectionScan<.99999&&inspectionY>inspectionFront)discard;
        float grain = fract(sin(dot(floor(vInspectionPosition * ${frequency.toFixed(5)}), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        if (uInspectionReveal < .999 && grain >= uInspectionReveal) discard;
      `);
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        float inspectionRim=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.1);
        float inspectionLuma=dot(outgoingLight,vec3(.2126,.7152,.0722));
        vec3 inspectionLight=mix(outgoingLight*.22,inspectionLuma*vec3(.3,.12,.06),.18);
        vec3 inspectionGrid=abs(fract(vInspectionPosition*${(28/Math.max(size.x,size.y,size.z)).toFixed(5)}+.5)-.5);
        float inspectionLine=1.-smoothstep(.012,.04,min(inspectionGrid.x,min(inspectionGrid.y,inspectionGrid.z)));
        inspectionLight+=vec3(.92,.4,.11)*(inspectionRim*.74+inspectionLine*(.025+inspectionRim*.15));
        outgoingLight=mix(outgoingLight,inspectionLight,uInspectionHologram);
        float inspectionConstruct=uInspectionScan>.001&&uInspectionScan<.99999?1.:0.;
        float inspectionSweep=inspectionConstruct>.5?inspectionFront:uInspectionSweep*1.09-.545;
        float inspectionBand=exp(-pow((inspectionY-inspectionSweep)/.019,2.));
        outgoingLight+=vec3(3.4,1.35,.32)*inspectionBand*mix(uInspectionHologram*.22,1.15,inspectionConstruct);
        #include <opaque_fragment>
      `);
    };
    material.customProgramCacheKey = () => `inspection-laser-scan-v6:${frequency.toFixed(5)}:${size.y.toFixed(6)}:${material.lidArtworkMap?'lid':material.lacquerrearMap?'lacquer':material.artworkFrontMap?'artwork':'original'}`;
    material.needsUpdate = true;
  }
  return reveal;
}
