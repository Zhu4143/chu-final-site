import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { artifacts } from '../../src/viewer/catalog.js';
import { historyForDetail } from '../../src/viewer/inspection-history.js';
import { createInspectionParticles } from '../../src/viewer/inspection-particles.js';
import { linkDetailStars,detailParticlePosition,nearestDetail } from '../../src/viewer/inspection-constellation.js';

test('every model detail has distinct historical context, visual analysis and primary-source attribution',()=>{
  const details=artifacts.filter(item=>item.model.url).flatMap(item=>item.inspection.details);
  // 5 models × 4 details; 云鸟漆豆 has no checked collection record yet, so its sources stay empty.
  assert.equal(details.length,20);
  const titles=new Set();
  for(const detail of details){
    const history=historyForDetail(detail.id);assert.ok(history,detail.id);
    for(const key of ['title','subtitle','era','lead','history','analysis','note'])assert.ok(history[key]?.length>0,`${detail.id} ${key}`);
    assert.ok(history.history!==history.analysis);titles.add(history.title);
    for(const source of history.sources){
      assert.ok(source.title);const url=new URL(source.url);assert.equal(url.protocol,'https:');
      assert.ok(['www.dpm.org.cn','gugongzhanlan.dpm.org.cn','m-www.hbww.org.cn','www.chnmus.net'].includes(url.hostname));
    }
  }
  assert.equal(titles.size,20);
  for(const id of ['dou-cover','dou-body','dou-stem','dou-base'])assert.deepEqual(historyForDetail(id).sources,[],'no invented sources for 云鸟漆豆');
});

test('readable stars retain unique links to actual model surface samples through expansion',()=>{
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,0,1,0],3));
  const original=geometry.attributes.position.array.slice(),material=new THREE.MeshStandardMaterial();
  const particles=createInspectionParticles(new THREE.Mesh(geometry,material),new THREE.Vector3(2,2,0),{getPixelRatio:()=>1},512);
  const anchors=[[-.6,-.7,0],[.6,-.7,0],[0,.7,0],[0,-.1,0]].map((point,i)=>({id:String(i),point:new THREE.Vector3(...point)}));
  const linked=linkDetailStars(particles,anchors,new THREE.Vector3(2,2,0));
  assert.equal(new Set(linked.map(detail=>detail.starIndex)).size,4);
  assert.equal(new Set(linked.map(detail=>detail.starColor)).size,4,'clickable points have four distinct palette colors');
  const landmarkIndices=new Set(linked.map(detail=>detail.starIndex));
  for(let i=0;i<particles.count;i++){
    const tint=particles.points.geometry.attributes.aStar.getZ(i);
    if(landmarkIndices.has(i))assert.ok(tint>=2&&tint<=5,'GPU tint identifies a clickable landmark');
    else assert.ok(tint>=0&&tint<=1,'ordinary stars keep their original tint range');
  }
  for(const detail of linked){
    const atSurface=detailParticlePosition(detail,particles,0,0);
    const sample=new THREE.Vector3().fromBufferAttribute(particles.points.geometry.attributes.position,detail.starIndex);
    assert.ok(atSurface.distanceTo(sample)<1e-7,'the title belongs to a real sampled surface point');
    assert.ok(detailParticlePosition(detail,particles,2,1).toArray().every(Number.isFinite));
    assert.ok(detailParticlePosition(detail,particles,0,1).distanceTo(atSurface)>.1);
    assert.ok(particles.points.geometry.attributes.aStar.getY(detail.starIndex)>1,'linked stars are visibly brighter');
  }
  assert.equal(nearestDetail(linked,anchors[2].point).id,'2');
  assert.deepEqual(geometry.attributes.position.array,original);
  particles.dispose();geometry.dispose();material.dispose();
});
