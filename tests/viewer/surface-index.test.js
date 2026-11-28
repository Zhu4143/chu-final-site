import test from 'node:test';import assert from 'node:assert/strict';
import {BufferGeometry,BufferAttribute,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {packSurfaceIndices,unpackSurfaceIndices,applySurfaceIndices,accelerateSurfaceMeshes} from '../../src/viewer/surface-index.js';

test('prebuilt surface queries survive binary loading and inspector cloning without changing geometry or hits',()=>{
  const geometry=new BufferGeometry();geometry.setAttribute('position',new BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,0,1,0]),3));geometry.setIndex([0,1,2]);
  const positions=geometry.attributes.position.array.slice(),indices=geometry.index.array.slice();
  const tree=new MeshBVH(geometry,{indirect:true}),bytes=packSurfaceIndices([{geometry,tree}]);
  const mesh=new Mesh(geometry,new MeshBasicMaterial()),ray=new Raycaster(new Vector3(0,0,3),new Vector3(0,0,-1));ray.firstHitOnly=true;
  const before=ray.intersectObject(mesh)[0].point.clone();
  applySurfaceIndices(mesh,unpackSurfaceIndices(bytes.buffer));
  const clone=mesh.clone(true);accelerateSurfaceMeshes(clone);
  assert.equal(clone.geometry,geometry);assert.equal(clone.raycast,mesh.raycast);
  assert.deepEqual(ray.intersectObject(clone)[0].point,before);
  assert.deepEqual(geometry.attributes.position.array,positions);assert.deepEqual(geometry.index.array,indices);
});
