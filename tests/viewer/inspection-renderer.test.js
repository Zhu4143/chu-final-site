import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInspectionRenderer,inspectionFrameCamera } from '../../src/viewer/inspection-renderer.js';

test('reader transitions use one full scene frame without reallocating or clipping the transport background',()=>{
  const scales=[],viewports=[];
  const renderer={extensions:{has:()=>false},getPixelRatio:()=>1.5,
    domElement:{clientWidth:1200,clientHeight:800,getBoundingClientRect:()=>({left:0,top:0})},
    setRenderTarget(){},setViewport(...rect){viewports.push(rect);},setClearColor(){},clear(){},
    render(scene){const uniforms=scene.children[0]?.material?.uniforms;if(uniforms?.uGlow)scales.push(uniforms.uSourceScale.value.toArray());}};
  const pipeline=createInspectionRenderer(renderer);
  pipeline.resize(1200,800);assert.equal(pipeline.target.width,1800);
  let reallocations=0;pipeline.target.addEventListener('dispose',()=>{reallocations++;});
  for(const width of [900,800,700,600,400])pipeline.render(new THREE.Scene(),new THREE.PerspectiveCamera(),{left:24,top:112,bottom:688,width,height:576});
  assert.equal(reallocations,0,'panel animation must not reallocate its render target every frame');
  assert.equal(pipeline.target.width,1800);
  assert.deepEqual(pipeline.target.viewport.toArray(),[0,0,1800,1200]);
  assert.ok(scales.every(scale=>scale[0]===1&&scale[1]===1));
  assert.ok(viewports.every(rect=>JSON.stringify(rect)==='[0,0,1200,800]'),'composite the full background rather than only the interaction rectangle');
  pipeline.resize(390,800);
  assert.equal(reallocations,0);
  assert.deepEqual(pipeline.target.viewport.toArray(),[0,0,585,1200]);
  pipeline.render(new THREE.Scene(),new THREE.PerspectiveCamera(),{left:12,top:114,width:366,height:280});
  assert.deepEqual(scales.at(-1),[.325,1],'retained GPU capacity still crops the active frame without stretching points');
  pipeline.dispose();
});

test('extending the field behind controls preserves model pixels and picking rays in every stage',()=>{
  const layouts=[
    {frame:{left:0,top:0,width:1413,height:871},stage:{left:24,top:112,width:951,height:636}},
    {frame:{left:0,top:0,width:390,height:844},stage:{left:12,top:114,width:366,height:284}},
    {frame:{left:70,top:35,width:844,height:390},stage:{left:94,top:113,width:482,height:214}},
  ];
  for(const {frame,stage} of layouts){
    const camera=new THREE.PerspectiveCamera(40,stage.width/stage.height,.002,100);
    camera.position.set(1,2,6);camera.lookAt(0,0,0);camera.updateMatrixWorld();
    const projection=camera.projectionMatrix.toArray(),position=camera.position.clone();
    const expanded=inspectionFrameCamera(camera,stage,frame);
    for(const point of [new THREE.Vector3(),new THREE.Vector3(.3,.4,.1),new THREE.Vector3(-.5,-.3,-.2)]){
      const a=point.clone().project(camera),b=point.clone().project(expanded);
      const original=new THREE.Vector2(stage.left+(a.x+1)*stage.width/2,stage.top+(1-a.y)*stage.height/2);
      const actual=new THREE.Vector2(frame.left+(b.x+1)*frame.width/2,frame.top+(1-b.y)*frame.height/2);
      assert.ok(original.distanceTo(actual)<1e-8,'focus framing and marker coordinates must remain exact');
      const pick=new THREE.Raycaster(),render=new THREE.Raycaster();
      pick.setFromCamera(a,camera);render.setFromCamera(b,expanded);
      assert.ok(pick.ray.direction.distanceTo(render.ray.direction)<1e-10,'pointer and rendered surface rays must match');
      assert.ok(pick.ray.origin.distanceTo(render.ray.origin)<1e-10);
    }
    assert.deepEqual(camera.projectionMatrix.toArray(),projection);
    assert.deepEqual(camera.position.toArray(),position.toArray());
  }
});
