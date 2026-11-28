import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildScanTargets} from '../../src/viewer/scan-field-data.js';

test('laser targets follow different real cross-sections instead of staying at the top',()=>{
  const surface=new THREE.Float32BufferAttribute([-2,-1,0,2,-1,0, -1,0,0,1,0,0, -.2,1,0,.2,1,0],3);
  const original=[...surface.array];
  const {data,rows,columns}=buildScanTargets(surface,{x:4,y:2,z:1},3,8);
  for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
    const i=(row*columns+col)*4;
    assert.equal(data[i+1],row-1);
    assert.ok(Math.abs(Math.abs(data[i])-[2,1,.2][row])<1e-6);
    assert.equal(data[i+2],0);assert.equal(data[i+3],1);
  }
  assert.deepEqual([...surface.array],original);
});

test('empty scan slices use the nearest available surface and never create invalid coordinates',()=>{
  const surface=new THREE.Float32BufferAttribute([-1,-1,0,1,1,.3],3);
  const {data}=buildScanTargets(surface,{x:2,y:2,z:1},96,16);
  assert.ok([...data].every(Number.isFinite));
  assert.throws(()=>buildScanTargets(new THREE.Float32BufferAttribute([],3),{x:1,y:1,z:1}));
});
