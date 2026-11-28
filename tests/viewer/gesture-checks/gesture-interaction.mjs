import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {normalizeHandFrame,GestureMotion,GestureIntentLatch,PinchPointer,describeHand} from '../../../src/viewer/gesture/interaction.js';
function rawHand(pose='Open_Palm',handedness='Right'){
  const p=Array.from({length:21},()=>({x:.5,y:.75,z:0}));p[0]={x:.5,y:.82,z:0};
  [[.43,.76],[.36,.70],[.31,.65],[.26,.59]].forEach(([x,y],i)=>p[i+1]={x,y,z:0});
  const extended=pose==='Open_Palm'?[true,true,true,true]:pose==='Victory'?[true,true,false,false]:pose==='Pointing_Up'||pose==='Pinch'?[true,false,false,false]:[false,false,false,false];
  [[.42,.60],[.48,.57],[.55,.59],[.61,.64]].forEach(([x,y],i)=>{let k=5+i*4;p[k]={x,y,z:0};const ys=extended[i]?[y-.13,y-.22,y-.30]:[y-.075,y+.01,y+.06];ys.forEach((v,j)=>p[k+j+1]={x,y:v,z:0});});
  if(pose==='Pinch'){p[8]={x:.36,y:.52,z:0};p[4]={x:.35,y:.52,z:0};}
  if(pose==='Closed_Fist')p[4]={x:p[8].x-.01,y:p[8].y,z:0};
  return{name:pose,score:.93,landmarks:p,worldLandmarks:p.map(p=>({...p})),handedness};
}
for(const name of ['Open_Palm','Closed_Fist','Thumb_Up','Pointing_Up','Victory','Pinch'])assert.equal(describeHand(rawHand(name)).name,name,'Geometric classification '+name);
assert.equal(normalizeHandFrame({hands:[]}).tracked,false);
const malformed=rawHand();malformed.landmarks[8].x=NaN;assert.equal(normalizeHandFrame(malformed).tracked,false);
const right=rawHand('Pinch','Right'),left=rawHand('Pinch','Left');
assert.equal(normalizeHandFrame({hands:[left,right]}).id,'Right');assert.equal(normalizeHandFrame({hands:[right,left]}).id,'Right');
const frame=(name='Open_Palm',props={})=>{const hand={id:'Right',tracked:true,name,score:.95,center:{x:.5,y:.5},pinchRatio:1,palmPose:{yaw:0,pitch:0,roll:0},...props};return{...hand,hands:[hand],aspect:1};};
const latch=new GestureIntentLatch;assert.equal(latch.update('Open_Palm',.95,0,frame()),null);assert.equal(latch.update('Open_Palm',.95,300,frame()),null);assert.equal(latch.update('Open_Palm',.95,650,frame()),'expand');assert.equal(latch.update('Open_Palm',.95,700,frame()),null);
latch.reset();for(let time=0;time<=1200;time+=100)assert.equal(latch.update('Open_Palm',.95,time,frame('Open_Palm',{center:{x:.2+time/2500,y:.5}})),null,'Moving the cursor must not expand particles');
assert.equal(latch.update('Closed_Fist',.95,1300,frame('Closed_Fist')),null);assert.equal(latch.update('Closed_Fist',.95,1600,frame('Closed_Fist')),null);assert.equal(latch.update('Closed_Fist',.95,1880,frame('Closed_Fist')),'previous');assert.equal(latch.update('Closed_Fist',.95,1980,frame('Closed_Fist')),null);
const jitterLatch=new GestureIntentLatch;let jitterIntent;for(let time=0;time<=800;time+=100){const pose={yaw:time%200?.025:-.025,pitch:.02,roll:0};jitterIntent=jitterLatch.update('Open_Palm',.95,time,frame('Open_Palm',{palmPose:pose}))||jitterIntent;}assert.equal(jitterIntent,'expand','Small camera landmark jitter must not permanently lock palm expansion');
const returnLatch=new GestureIntentLatch;returnLatch.update('Pointing_Up',.95,0,frame('Pointing_Up'));let returnIntent;for(let time=100;time<=900;time+=100)returnIntent=returnLatch.update('Open_Palm',.95,time,frame())||returnIntent;assert.equal(returnIntent,'expand','A stable palm must work after pointing without a hidden fist prerequisite');
const motion=new GestureMotion;let action;
const zoomFrame=(separation,ratio=.2)=>{const a={...frame('Pinch'),id:'Right',center:{x:.5-separation/2,y:.5},pinchRatio:ratio},b={...a,id:'Left',center:{x:.5+separation/2,y:.5}};return{...a,hands:[a,b],aspect:1};};
motion.reset();action=motion.update(zoomFrame(.3),0,{expanded:true});assert.equal(action.mode,'zoom');assert.equal(action.zoomFactor,undefined);assert.equal(action.pointer,null);assert.equal(action.rotation,undefined);assert.equal(action.switchDirection,undefined);
assert.ok(motion.update(zoomFrame(.4,.28),80).zoomFactor<1,'Spreading pinched hands zooms in, hysteresis keeps grab');assert.ok(motion.update(zoomFrame(.3),160).zoomFactor>1,'Closing hands zooms out');
assert.equal(motion.update(zoomFrame(.3,.8),240).zoomFactor,undefined,'Release holds scale');assert.equal(motion.update(zoomFrame(.8),320).zoomFactor,undefined,'Regrab must not jump');
motion.update({tracked:false},400);assert.equal(motion.update(zoomFrame(.2),800).zoomFactor,undefined,'Lost hand resets zoom baseline');
assert.equal(motion.update(frame('Pinch',{pinchRatio:.1,tip:{x:.5,y:.5}}),880,{expanded:false}).pointer,null,'Assembled models cannot select stars');
assert.ok(motion.update(frame('Pointing_Up',{pinchRatio:1,tip:{x:.5,y:.5}}),960,{expanded:true}).pointer);
assert.equal(motion.update(frame('Pointing_Up',{tip:{x:.5,y:.5}}),1040,{expanded:true,reading:true}).pointer,null,'Reader must not reselect stars');
const stars=[{id:'red',x:200,y:200},{id:'gold',x:700,y:200},{id:'blue',x:200,y:700},{id:'green',x:700,y:700}];
for(const star of stars){const pointer=new PinchPointer,tip={x:1-star.x/1000,y:star.y/1000};pointer.feed(tip,0,false);let result=pointer.update(0,.016,1000,1000,stars,true);assert.equal(result.hover,star.id);assert.equal(result.activate,null);
 for(let t=100;t<=1200;t+=100){pointer.feed(tip,t,false);result=pointer.update(t,.016,1000,1000,stars,true);assert.equal(result.activate,null,'Dwell alone must not select');}
 pointer.feed({x:tip.x-.04,y:tip.y+.02},1280,true);result=pointer.update(1280,.016,1000,1000,stars,true);assert.equal(result.activate,null,'Reject a transient pinch while making a fist');
 pointer.feed(tip,1360,true);assert.equal(pointer.update(1360,.016,1000,1000,stars,true).activate,null);pointer.feed(tip,1480,true);assert.equal(pointer.update(1480,.016,1000,1000,stars,true).activate,star.id,'Closing fingertips confirms the already highlighted star');
 pointer.feed(tip,1560,true);assert.equal(pointer.update(1560,.016,1000,1000,stars,true).activate,null,'Held pinch fires once');
 pointer.feed(tip,1640,false);pointer.update(1640,.016,1000,1000,stars,true);pointer.feed(tip,1720,true);pointer.update(1720,.016,1000,1000,stars,true);pointer.feed(tip,1800,true);assert.equal(pointer.update(1800,.016,1000,1000,stars,true).activate,null);pointer.feed(tip,1920,true);assert.equal(pointer.update(1920,.016,1000,1000,stars,true).activate,star.id,'Release rearms selection');
 assert.equal(pointer.update(2400,.016,1000,1000,stars,true).visible,false);pointer.feed(tip,2480,true);assert.equal(pointer.update(2480,.016,1000,1000,stars,true).activate,null,'Arriving with a closed pinch must not select');}
// A relaxed single open hand arms selection without rotating the camera.
const openFrame=normalizeHandFrame({hands:[rawHand('Open_Palm')]}),pinchFrame=normalizeHandFrame({hands:[rawHand('Pinch')]}),handoffMotion=new GestureMotion,handoffPointer=new PinchPointer;
const openAction=handoffMotion.update(openFrame,0,{expanded:true});assert.ok(openAction.pointer?.tip,'An open hand in particles must show the cursor before pinching');
const handoffStar={id:'handoff',x:(1-openAction.pointer.tip.x)*1000,y:openAction.pointer.tip.y*1000};handoffPointer.feed(openAction.pointer.tip,0,false);assert.equal(handoffPointer.update(0,.016,1000,1000,[handoffStar],true).hover,'handoff');
for(const time of [100,180,300]){const action=handoffMotion.update(pinchFrame,time,{expanded:true});assert.equal(action.pointer.pinched,true);handoffPointer.feed(action.pointer.tip,time,true);}assert.equal(handoffPointer.update(300,.016,1000,1000,[handoffStar],true).activate,'handoff');
handoffMotion.update(openFrame,380,{expanded:true});const tilted={...openFrame,palmPose:{...openFrame.palmPose,yaw:openFrame.palmPose.yaw+.2}};assert.equal(handoffMotion.update(tilted,460,{expanded:true}).rotation,undefined,'Single-hand aiming never rotates');
// Exercise the real worker message contract, including both hands and bitmap cleanup.
let options,closed=0;const messages=[],ctx={importScripts(){},URL,OffscreenCanvas:class{},Vision:{FilesetResolver:{forVisionTasks:async()=>({})},GestureRecognizer:{createFromOptions:async(_,config)=>{options=config;return{recognizeForVideo:()=>({landmarks:[right.landmarks,left.landmarks],worldLandmarks:[right.worldLandmarks,left.worldLandmarks],gestures:[[{categoryName:'Pointing_Up',score:.9}],[{categoryName:'Victory',score:.9}]],handedness:[[{categoryName:'Right'}],[{categoryName:'Left'}]]})};}}},self:{location:{href:'https://museum.example/gesture/recognizer-worker-v3.js'},postMessage:m=>messages.push(m)}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(new URL('../../../public/gesture/recognizer-worker-v3.js',import.meta.url),'utf8'),ctx);await ctx.self.onmessage({data:{type:'init'}});assert.equal(options.numHands,2);assert.equal(options.cannedGesturesClassifierOptions.categoryAllowlist,undefined,'A pose whitelist must not suppress hand landmarks');assert.equal(options.cannedGesturesClassifierOptions.scoreThreshold,0,'Uncertain gesture categories must retain landmarks');await ctx.self.onmessage({data:{type:'frame',timestamp:123,frame:{width:640,height:480,close(){closed++;}}}});assert.equal(messages.at(-1).hands.length,2);assert.equal(messages.at(-1).hands[1].handedness,'Left');assert.equal(closed,1);
console.log('GESTURE_INTERACTION PASS: pose arbitration, four pinch targets, release/rearm, single-hand aiming, two-hand zoom, tracking loss, worker contract');
