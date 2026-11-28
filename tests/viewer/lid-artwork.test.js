import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import * as THREE from 'three';
import {artifacts} from '../../src/viewer/catalog.js';
import {applyLidArtwork,lidSample,sampleLidArtwork} from '../../src/viewer/lid-artwork.js';
import {copySurfaceArtwork} from '../../src/viewer/surface-artwork.js';
import {attachInspectionReveal} from '../../src/viewer/inspection-particles.js';

const artifact=artifacts.find(item=>item.id==='phoenix-imagery-reference'),config=artifact.model.lidArtwork;
const up={x:0,y:0,z:-1};

test('lid paint reaches the curved top and knob while protecting bowl, support, underside and outer rim',()=>{
  const center={x:config.center[0],y:config.center[1],z:-1.12};
  assert.deepEqual(lidSample(config,center,up),{u:.5,v:.5,mask:1});
  assert.ok(lidSample(config,{x:.22,y:-.15,z:-.96},{x:.4,y:-.3,z:-.7}).mask>.99);
  for(const point of [{x:0,y:0,z:-.70},{x:.1,y:0,z:-.36},{x:0,y:0,z:-.04},{x:.43,y:0,z:-.9}])assert.equal(lidSample(config,point,up),null);
  assert.equal(lidSample(config,{x:0,y:0,z:-.92},{x:0,y:0,z:1}),null);
  const edge=lidSample(config,{x:.39,y:config.center[1],z:-.84},up);
  assert.ok(edge.mask>0&&edge.mask<1,'the outer repair meets the original paint through a feathered edge');
  assert.ok(existsSync(new URL(`../../public${config.url}`,import.meta.url)));
  assert.ok(existsSync(new URL(`../../public${artifact.model.displayUrl}`,import.meta.url)));
  assert.ok(existsSync(new URL(`../../public${artifact.model.surfaceIndex}`,import.meta.url)));
});

test('top projection retains the reference orientation on both sides of the circular lid',()=>{
  const north=lidSample(config,{x:config.center[0],y:config.center[1]-.2,z:-.95},up);
  const east=lidSample(config,{x:config.center[0]+.2,y:config.center[1],z:-.95},up);
  assert.equal(north.u,.5);assert.ok(north.v<.5);
  assert.equal(east.v,.5);assert.ok(east.u>.5);
});

test('inspector clones and their surface particles receive the repair without changing supplied geometry',async()=>{
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute([-.1,0,-.9,.1,0,-.9,0,.1,-.9],3));
  const positions=geometry.attributes.position.array.slice(),source=new THREE.MeshStandardMaterial(),mesh=new THREE.Mesh(geometry,source),texture=new THREE.Texture();
  const original=THREE.TextureLoader.prototype.loadAsync;
  THREE.TextureLoader.prototype.loadAsync=async url=>{assert.equal(url,config.url);return texture;};
  try{
    await applyLidArtwork(mesh,config);
    const copy=source.clone();copySurfaceArtwork(source,copy);attachInspectionReveal([copy],new THREE.Vector3(1,2,1));
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>\n#include <project_vertex>',fragmentShader:['map_fragment','roughnessmap_fragment','metalnessmap_fragment','normal_fragment_maps','lights_physical_fragment','clipping_planes_fragment','opaque_fragment'].map(name=>`#include <${name}>`).join('\n')};
    copy.onBeforeCompile(shader);
    assert.equal(shader.uniforms.uLidArtwork.value,texture);
    assert.ok(copy.customProgramCacheKey().endsWith(':lid'));
    const color=new THREE.Color(0,1,0),pixels=new Uint8Array([255,0,0,255,0,0,0,255,0,0,0,255,0,0,0,255]);
    sampleLidArtwork(copy,{x:config.center[0],y:config.center[1],z:-1.12},up,color,map=>{assert.equal(map,texture);return pixels;});
    assert.deepEqual(color.toArray(),[1,0,0]);
    sampleLidArtwork(copy,{x:0,y:0,z:-.5},up,color,()=>pixels);
    assert.deepEqual(color.toArray(),[1,0,0]);
    assert.deepEqual(geometry.attributes.position.array,positions);
    assert.equal(mesh.geometry,geometry);
    copy.dispose();
  }finally{THREE.TextureLoader.prototype.loadAsync=original;geometry.dispose();source.dispose();texture.dispose();}
});
