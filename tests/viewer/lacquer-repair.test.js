import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { lacquerSamples } from '../../src/viewer/lacquer-repair.js';
import { artifacts } from '../../src/viewer/catalog.js';

test('lacquer repairs cover the measured blank boards without covering the intact front, lid top or protruding ring',()=>{
  assert.equal(lacquerSamples({x:0,y:-.285,z:-.3},{x:0,y:-1,z:0})[0].name,'rear');
  for(const x of [-.424,.424])assert.equal(lacquerSamples({x,y:0,z:-.3},{x:Math.sign(x),y:0,z:0})[0].name,'side');
  assert.deepEqual(lacquerSamples({x:0,y:.267,z:-.3},{x:0,y:1,z:0}),[]);
  assert.deepEqual(lacquerSamples({x:0,y:0,z:-.5803},{x:0,y:0,z:-1}),[]);
  assert.deepEqual(lacquerSamples({x:.46,y:0,z:-.3},{x:1,y:0,z:0}),[]);
  assert.deepEqual(lacquerSamples({x:.428,y:-.007,z:-.402},{x:1,y:0,z:0}),[],'flush bronze crown is protected even when its exported metalness is low');
  assert.deepEqual(lacquerSamples({x:0,y:-.285,z:-.3},{x:0,y:-1,z:0},.8),[]);
});

test('lid band crops out generated padding, face orientation stays upright, and each repair asset is present',()=>{
  const back=lacquerSamples({x:.2,y:-.285,z:-.35},{x:0,y:-1,z:0})[0];
  assert.ok(back.u<.5&&back.v<.5);
  const left=lacquerSamples({x:-.424,y:.1,z:-.35},{x:-1,y:0,z:0})[0];
  const right=lacquerSamples({x:.424,y:.1,z:-.35},{x:1,y:0,z:0})[0];
  assert.ok(left.u>.5&&right.u<.5);
  const band=lacquerSamples({x:0,y:-.285,z:-.515},{x:0,y:-1,z:0})[0];
  assert.equal(band.name,'band');assert.ok(band.v>.263&&band.v<.663);
  const chest=artifacts.find(item=>item.id==='lacquer-box-reference');
  for(const path of Object.values(chest.model.lacquerRepair))assert.ok(existsSync(new URL(`../../public${path}`,import.meta.url)));
  assert.equal(new Set(chest.inspection.details.map(d=>d.id)).size,4);
});
