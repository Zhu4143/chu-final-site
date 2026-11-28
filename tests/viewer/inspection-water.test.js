import test from 'node:test';
import assert from 'node:assert/strict';
import {createInspectionWater} from '../../src/viewer/inspection-water.js';
import {WATER_DEFAULTS,WATER_STORAGE_KEY,loadWaterSettings,saveWaterSettings,normalizeWaterSettings} from '../../src/viewer/inspection-water-settings.js';

test('water stays behind the scene without writing artifact depth, and advances smoothly across frame sizes',()=>{
  const water=createInspectionWater(),{material}=water.mesh;
  assert.ok(water.mesh.renderOrder<0);
  assert.equal(material.depthWrite,false);assert.equal(material.depthTest,false);
  assert.equal(material.toneMapped,false,'the shared composite owns the only color conversion');
  water.update(1/60,1200,800);
  assert.equal(material.uniforms.uAspect.value,1.5);
  const time=material.uniforms.uTime.value;
  water.update(1/60,390,844);
  assert.ok(material.uniforms.uTime.value>time,'reader changes and mobile resize do not restart the flow');
  assert.equal(material.uniforms.uAspect.value,390/844);
  const beforePause=material.uniforms.uTime.value;
  water.update(90,390,844);
  assert.ok(material.uniforms.uTime.value-beforePause<=.100001,'resuming cannot jump the color cycle forward');
  let geometryReleased=false,materialReleased=false;
  water.mesh.geometry.addEventListener('dispose',()=>{geometryReleased=true;});
  material.addEventListener('dispose',()=>{materialReleased=true;});
  water.dispose();assert.ok(geometryReleased&&materialReleased);
});

test('reduced motion freezes the flow and hue while still adapting to the visible viewport',()=>{
  const water=createInspectionWater({reducedMotion:true});
  water.update(.08,375,812);water.update(.08,844,390);
  assert.equal(water.mesh.material.uniforms.uTime.value,0);
  assert.equal(water.mesh.material.uniforms.uAspect.value,844/390);
  water.dispose();
});

test('live controls change only water uniforms, preserve animation phase, and pause both clocks',()=>{
  const water=createInspectionWater(),uniforms=water.mesh.material.uniforms;
  water.update(.05,800,600);
  const time=uniforms.uTime.value,colorTime=uniforms.uColorTime.value;
  water.setSettings({speed:2,cycleSpeed:.5,brightness:1.5,deepA:'#226644',direction:90});
  assert.equal(uniforms.uTime.value,time,'editing does not reset motion');
  water.update(.05,800,600);
  assert.ok(Math.abs(uniforms.uTime.value-time-.1)<1e-9);
  assert.ok(Math.abs(uniforms.uColorTime.value-colorTime-.025)<1e-9);
  assert.equal(uniforms.brightness.value,1.5);
  assert.equal(uniforms.deepA.value.getHexString(),'226644','picker sRGB is converted to linear once');
  water.setSettings({paused:true});const paused=uniforms.uTime.value,hue=uniforms.uColorTime.value;
  water.update(.05,400,800);assert.equal(uniforms.uTime.value,paused);assert.equal(uniforms.uColorTime.value,hue);
  assert.equal(uniforms.uAspect.value,.5);
  const copy=water.settings;copy.brightness=99;assert.equal(water.settings.brightness,1.5);
  water.setSettings(WATER_DEFAULTS);assert.deepEqual(water.settings,WATER_DEFAULTS);water.dispose();
});

test('saved settings round-trip, reject invalid fields and tolerate unavailable or corrupt storage',()=>{
  const items=new Map(),storage={getItem:key=>items.get(key),setItem:(key,value)=>items.set(key,value)};
  const settings=normalizeWaterSettings({brightness:99,speed:-5,deepA:'#AABBCC',jadeA:'bad',distortion:NaN,paused:true,unknown:10});
  assert.equal(settings.brightness,3);assert.equal(settings.speed,0);assert.equal(settings.deepA,'#aabbcc');
  assert.equal(settings.jadeA,WATER_DEFAULTS.jadeA);assert.equal(settings.distortion,1);assert.equal(settings.unknown,undefined);
  assert.equal(saveWaterSettings(storage,settings),true);assert.deepEqual(loadWaterSettings(storage),settings);
  for(const corrupt of ['{broken','null','[]','42']){items.set(WATER_STORAGE_KEY,corrupt);assert.deepEqual(loadWaterSettings(storage),WATER_DEFAULTS);}
  assert.deepEqual(loadWaterSettings(undefined),WATER_DEFAULTS);assert.equal(saveWaterSettings(undefined,settings),false);
});
