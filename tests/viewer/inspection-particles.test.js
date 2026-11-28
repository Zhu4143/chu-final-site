import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInspectionParticles,createInspectionParticlesAsync } from '../../src/viewer/inspection-particles.js';

test('inspection particles sample the transformed supplied surface without mutating or disposing it', () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, 0,1,0], 3));
  const original = [...geometry.attributes.position.array];
  const material = new THREE.MeshStandardMaterial({color:0x886633});
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.y = .3;
  const model = new THREE.Group(); model.add(mesh); model.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  const inverse = mesh.matrixWorld.clone().invert();
  const particles = createInspectionParticles(model, size, {getPixelRatio:()=>1}, 256);
  const positions = particles.points.geometry.attributes.position;
  for (let i=0;i<positions.count;i++) {
    const point = new THREE.Vector3().fromBufferAttribute(positions,i).applyMatrix4(inverse);
    assert.ok(Math.abs(point.z)<1e-6, 'point stays on the original triangular plane');
    assert.ok(point.y>=-1-1e-6 && point.y<=1+1e-6);
    assert.ok(Math.abs(point.x)<=(1-point.y)/2+1e-6, 'point stays within the original triangle');
  }
  let geometryDisposed=false,materialDisposed=false;
  geometry.addEventListener('dispose',()=>{geometryDisposed=true;});
  material.addEventListener('dispose',()=>{materialDisposed=true;});
  particles.dispose();
  assert.deepEqual([...geometry.attributes.position.array],original);
  assert.equal(mesh.geometry,geometry);
  assert.equal(mesh.material,material);
  assert.equal(geometryDisposed,false);
  assert.equal(materialDisposed,false);
  geometry.dispose();material.dispose();
});

test('expansion uses a spatial star field independent of the artifact silhouette and aspect ratio', () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, 0,1,0],3));
  const material = new THREE.MeshStandardMaterial();
  const model = new THREE.Mesh(geometry,material);
  const particles = createInspectionParticles(model,new THREE.Vector3(2,2,0),{getPixelRatio:()=>1.5},512);
  const second=createInspectionParticles(model,new THREE.Vector3(2,.01,.01),{getPixelRatio:()=>1},512);
  const firstAttributes=particles.points.geometry.attributes,secondAttributes=second.points.geometry.attributes;
  for(const key of ['aStarPosition','aStar','aSeed']){
    assert.deepEqual(firstAttributes[key].array,secondAttributes[key].array,'manual expansion and transfers share stable star identities');
    assert.notEqual(firstAttributes[key].array,secondAttributes[key].array,'each resource owns its GPU buffers');
  }
  const z=Array.from({length:512},(_,i)=>firstAttributes.aStarPosition.getZ(i));
  assert.ok(Math.max(...z)-Math.min(...z)>1,'a nearly flat model must still expand into genuine 3D depth');
  assert.equal(particles.count,512);
  assert.equal(particles.uniforms.uPixelRatio.value,1.5);
  particles.dispose();second.dispose();geometry.dispose();material.dispose();
});

test('cooperative preparation yields to the event loop and preserves the exact sampled surface and star identities',async()=>{
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,0,1,0],3));
  const material=new THREE.MeshStandardMaterial(),model=new THREE.Mesh(geometry,material),size=new THREE.Vector3(2,2,0),renderer={getPixelRatio:()=>1};
  let yielded=false;const timer=setTimeout(()=>{yielded=true;},0);
  const asynchronous=await createInspectionParticlesAsync(model,size,renderer,2500),synchronous=createInspectionParticles(model,size,renderer,2500);
  assert.equal(yielded,true,'preparation must allow input and painting before completion');
  for(const key of ['position','color','aStarPosition','aStar','aSeed'])assert.deepEqual(asynchronous.points.geometry.attributes[key].array,synchronous.points.geometry.attributes[key].array);
  clearTimeout(timer);asynchronous.dispose();synchronous.dispose();geometry.dispose();material.dispose();
});
