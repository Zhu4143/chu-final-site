import test from 'node:test';
import assert from 'node:assert/strict';
import { createInspectionGesture } from '../../src/viewer/inspection-gesture.js';

// A hand frame as the r16 worker posts it: per-hand landmarks, here an open palm facing the camera.
function palm(){
  const landmarks=Array.from({length:21},()=>({x:.5,y:.5,z:0}));
  landmarks[0]={x:.5,y:.9,z:0};
  [[5,.38],[9,.46],[13,.54],[17,.62]].forEach(([i,x])=>{for(let k=0;k<4;k++)landmarks[i+k]={x,y:.6-k*.12,z:0};});
  landmarks[1]={x:.4,y:.8,z:0};landmarks[2]={x:.33,y:.72,z:0};landmarks[3]={x:.28,y:.66,z:0};landmarks[4]={x:.24,y:.6,z:0};
  return {landmarks,worldLandmarks:[],handedness:'Right',name:'Open_Palm',score:.9};
}
const result=timestamp=>({data:{type:'result',hands:[palm()],aspect:4/3,timestamp}});

function fixture({ready=true,paused=()=>false,onIntent}={}){
  const calls={requested:0,stopped:0,terminated:0,workers:0,paused:0},states=[],intents=[],frames=[];
  const track={stop(){calls.stopped++;},addEventListener(){}};
  const stream={getTracks:()=>[track],getVideoTracks:()=>[track]};
  const video={muted:false,playsInline:false,srcObject:null,readyState:0,currentTime:0,play:async()=>{},pause(){calls.paused++;}};
  let worker;
  const controller=createInspectionGesture({isPaused:paused,onIntent:onIntent??(a=>{intents.push(a);return true;}),onState:s=>states.push(s),onTracking:f=>{frames.push(f);return {};},
    mediaDevices:{async getUserMedia(options){calls.requested++;assert.equal(options.audio,false);return stream;}},
    createVideo:()=>video,capture:async()=>({close(){}}),createWorker:()=>{
      calls.workers++;worker={postMessage(data){if(ready&&data.type==='init')queueMicrotask(()=>worker.onmessage({data:{type:'ready'}}));},terminate(){calls.terminated++;}};return worker;
    }});
  return {controller,calls,states,intents,frames,video,get worker(){return worker;}};
}

test('camera remains opt-in, a held palm expands once, and stop releases all resources',async()=>{
  const f=fixture();assert.equal(f.calls.requested,0);assert.equal(f.controller.state,'off');
  await f.controller.start();
  try{
    assert.equal(f.controller.state,'on');assert.equal(f.calls.requested,1);
    for(let t=0;t<=1200;t+=50)f.worker.onmessage(result(t));
    assert.deepEqual(f.intents,['expand']);
    assert.equal(f.frames.at(-1).tracked,true);assert.equal(f.frames.at(-1).hands.length,1);
  }finally{f.controller.stop();}
  assert.equal(f.calls.stopped,1);assert.equal(f.calls.terminated,1);assert.equal(f.video.srcObject,null);
  assert.equal(f.controller.state,'off');
});

test('while paused, results are ignored and no intent fires',async()=>{
  let paused=true;const f=fixture({paused:()=>paused});
  await f.controller.start();
  try{
    for(let t=0;t<=1200;t+=50)f.worker.onmessage(result(t));
    assert.deepEqual(f.intents,[]);assert.equal(f.frames.length,0);
  }finally{f.controller.stop();}
});

test('an intent the inspector refuses is deferred, not consumed',async()=>{
  let accept=false;const seen=[];
  const f=fixture({onIntent:a=>{seen.push(a);return accept;}});
  await f.controller.start();
  try{
    for(let t=0;t<=700;t+=50)f.worker.onmessage(result(t));
    assert.equal(seen.length,1,'refused once');
    accept=true;
    for(let t=750;t<=1600;t+=50)f.worker.onmessage(result(t));
    assert.equal(seen.length,2,'the same held palm can fire again after the hold restarts');
  }finally{f.controller.stop();}
});

test('closing while permission is pending releases a late stream and never starts a worker',async()=>{
  let grant,stopped=0;
  const controller=createInspectionGesture({mediaDevices:{getUserMedia:()=>new Promise(resolve=>{grant=resolve;})},
    createWorker:()=>{throw new Error('must not start');},createVideo:()=>({}),capture:async()=>({})});
  const pending=controller.start();controller.stop();
  grant({getTracks:()=>[{stop(){stopped++;}}]});await pending;
  assert.equal(stopped,1);assert.equal(controller.state,'off');
});

test('closing during model initialization cancels the pending handshake without leaking the camera',async()=>{
  const f=fixture({ready:false}),pending=f.controller.start();
  await new Promise(resolve=>setImmediate(resolve));f.controller.stop();await pending;
  assert.equal(f.calls.stopped,1);assert.equal(f.calls.terminated,1);assert.equal(f.controller.state,'off');
});

test('a denied camera gives a usable fallback without creating a worker',async()=>{
  const states=[];
  const controller=createInspectionGesture({mediaDevices:{async getUserMedia(){const error=new Error('denied');error.name='NotAllowedError';throw error;}},
    createWorker:()=>{throw new Error('must not start');},createVideo:()=>({}),capture:async()=>({}),onState:(state,message)=>states.push({state,message})});
  await controller.start();assert.equal(controller.state,'error');assert.match(states.at(-1).message,/未获允许/);
});

test('a browser without camera or frame capture can still construct the viewer and keep button controls',async()=>{
  const controller=createInspectionGesture({mediaDevices:null,capture:null});
  assert.equal(controller.state,'off');await controller.start();assert.equal(controller.state,'error');controller.stop();
});
