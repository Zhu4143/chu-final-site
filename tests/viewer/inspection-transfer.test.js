import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { InspectionTransfer,createInspectionTransfer } from '../../src/viewer/inspection-transfer.js';
import { InspectionMotion } from '../../src/viewer/inspection-motion.js';
import { createInspectionStarfield } from '../../src/viewer/inspection-starfield.js';

test('star field has sparse soft tails in every direction rather than uniform box boundaries',()=>{
  const field=createInspectionStarfield(20000);
  assert.deepEqual(field,createInspectionStarfield(20000));
  for(let axis=0;axis<3;axis++){
    const values=Array.from({length:20000},(_,i)=>field.positions[i*3+axis]).sort((a,b)=>a-b);
    assert.ok(values.every(Number.isFinite));
    assert.ok(values[0]<-1&&values.at(-1)>1,'real depth and sparse halo on all axes');
    const outer=(values[19999]-values[19800])+(values[200]-values[0]);
    const inner=values[15000]-values[5000];
    assert.ok(outer>inner,'tail density tapers instead of ending in a uniform slab');
  }
});

test('stars range from faint dust to rare large bright points without making every point glow equally',()=>{
  const {appearance}=createInspectionStarfield(20000);
  let large=0,faint=0,bright=0;const sizes=[],luminosities=[];
  for(let i=0;i<20000;i++){
    const size=appearance[i*4],luminosity=appearance[i*4+1];
    sizes.push(size);luminosities.push(luminosity);
    if(size>2)large++;if(luminosity<.1)faint++;if(luminosity>.8)bright++;
  }
  assert.ok(large>100&&large<800,'large stars remain rare');
  assert.ok(faint>6000&&bright>100&&bright<800,'visible luminosity hierarchy');
  assert.ok(Math.max(...sizes)/Math.min(...sizes)>15);
  assert.ok(Math.max(...luminosities)/Math.min(...luminosities)>30);
});

test('artifact journey separates the solid models and ends with only the destination visible',()=>{
  const motion=new InspectionTransfer();let previous=0;const phases=new Set();
  assert.equal(motion.frame.from,1);assert.equal(motion.frame.to,0);assert.equal(motion.frame.cloud,0);
  for(let i=0;i<600&&!motion.frame.done;i++){
    const frame=motion.update(1/60);phases.add(frame.phase);
    assert.ok(frame.progress>=previous&&frame.progress<=1);previous=frame.progress;
    assert.ok(frame.from===0||frame.to===0,'never draw both high-poly solid models in one visible frame');
    if(frame.phase==='flowing'){assert.equal(frame.from,0);assert.equal(frame.to,0);assert.equal(frame.cloud,1);}
  }
  assert.deepEqual([...phases],['dispersing','flowing','assembling']);
  assert.equal(motion.frame.done,true);assert.equal(motion.frame.from,0);assert.equal(motion.frame.to,1);assert.equal(motion.frame.cloud,0);
});

test('model switching does not park particles in the middle before starting to gather',()=>{
  const motion=new InspectionTransfer();let parked=0,elapsed=0;
  while(!motion.frame.done&&elapsed<10){
    const frame=motion.update(1/120);elapsed+=1/120;
    if(frame.disperse===1&&frame.gather===0)parked+=1/120;
  }
  assert.ok(parked<.1,`particles parked in the middle for ${parked.toFixed(3)} seconds`);
  assert.ok(elapsed<3.2,`switch took ${elapsed.toFixed(3)} seconds including its settling tail`);
});

test('reversing an artifact journey retains the current position and velocity, then returns to the source',()=>{
  const motion=new InspectionTransfer();motion.update(.7);
  const p=motion.value,v=motion.velocity;motion.retarget(0);
  assert.equal(motion.value,p);assert.equal(motion.velocity,v);
  const next=motion.update(1/120);assert.ok(Math.abs(next.progress-p)<.02,'reversal must not jump to an endpoint');
  for(let i=0;i<600&&!motion.frame.done;i++)motion.update(1/60);
  assert.equal(motion.frame.done,true);assert.equal(motion.frame.progress,0);assert.equal(motion.frame.from,1);
});

test('rapid retargets stay bounded and reduced motion completes a short fade',()=>{
  const motion=new InspectionTransfer();
  for(let i=0;i<60;i++){
    motion.retarget(i%2);const frame=motion.update(.04);
    for(const key of ['progress','from','to','cloud'])assert.ok(frame[key]>=0&&frame[key]<=1);
  }
  const gentle=new InspectionTransfer(true);gentle.update(.6);assert.equal(gentle.frame.done,true);
  gentle.retarget(0);gentle.update(.6);assert.equal(gentle.frame.progress,0);
});

test('settling after a transfer reveals the destination without replaying construction lasers',()=>{
  const motion=new InspectionMotion();motion.enter();motion.toggle();motion.update(.2);motion.settle();
  assert.equal(motion.frame.phase,'model');assert.equal(motion.frame.scan,1);assert.equal(motion.frame.reveal,1);
  assert.equal(motion.frame.scatter,0);assert.equal(motion.frame.rays,0);assert.equal(motion.frame.rain,0);
});

test('transfer buffers preserve both real surface endpoints and never take ownership of their source buffers',()=>{
  const source=(positions)=>{
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(positions.map(()=>.5),3));
    const stars=createInspectionStarfield(positions.length/3);
    geometry.setAttribute('aStarPosition',new THREE.BufferAttribute(stars.positions.slice(),3));
    geometry.setAttribute('aStar',new THREE.BufferAttribute(stars.appearance.slice(),4));
    geometry.setAttribute('aSeed',new THREE.BufferAttribute(stars.seeds.slice(),1));
    return {particles:{points:new THREE.Points(geometry)},size:new THREE.Vector3(2,3,1)};
  };
  const from=source([1,2,3,4,5,6]),to=source([-1,-2,-3,-4,-5,-6]);
  const bridge=createInspectionTransfer(from,to,{getPixelRatio:()=>1.5});
  const a=from.particles.points.geometry.attributes.position,b=to.particles.points.geometry.attributes.position;
  assert.deepEqual([...bridge.points.geometry.attributes.position.array],[...a.array]);
  assert.deepEqual([...bridge.points.geometry.attributes.aTo.array],[...b.array]);
  assert.notEqual(bridge.points.geometry.attributes.position.array,a.array);
  assert.notEqual(bridge.points.geometry.attributes.aTo.array,b.array);
  for(const key of ['aStarPosition','aStar','aSeed']){
    assert.deepEqual(bridge.points.geometry.attributes[key].array,from.particles.points.geometry.attributes[key].array,'switching from an expanded model must retain every star position and appearance');
    assert.notEqual(bridge.points.geometry.attributes[key].array,from.particles.points.geometry.attributes[key].array);
  }
  let disposed=false;from.particles.points.geometry.addEventListener('dispose',()=>{disposed=true;});
  bridge.dispose();assert.equal(disposed,false);assert.deepEqual([...a.array],[1,2,3,4,5,6]);
  for(const data of [from,to]){data.particles.points.geometry.dispose();data.particles.points.material.dispose();}
});
