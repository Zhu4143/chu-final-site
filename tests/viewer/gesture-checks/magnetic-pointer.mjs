import assert from 'node:assert/strict';
import {MagneticPointer,MagneticField,pickMagneticTarget} from '../../../src/viewer/gesture/magnetic-pointer.js';
const stars=[{id:'gold',x:200,y:200,slot:0,color:'#ffc66d'},{id:'pink',x:380,y:200,slot:1,color:'#ff819f'},{id:'purple',x:200,y:500,slot:2,color:'#c09aff'},{id:'blue',x:500,y:500,slot:3,color:'#79b8ff'}];
assert.equal(pickMagneticTarget({x:265,y:200},stars)?.id,'gold','Capture reaches beyond the old small circle');
assert.equal(pickMagneticTarget({x:305,y:200},stars,'gold')?.id,'gold','Hysteresis prevents jitter between stars');
assert.equal(pickMagneticTarget({x:345,y:200},stars,'gold')?.id,'pink','Intentional movement can retarget');
assert.equal(pickMagneticTarget({x:345,y:200},stars,'gold',true)?.id,'gold','Pinch keeps its original target');
for(const star of stars){
 const pointer=new MagneticPointer,field=new MagneticField;pointer.feedScreen(star.x+65,star.y,0);
 let cursor,state;for(let t=0;t<1000;t+=16){cursor=pointer.update(t,.016,1000,1000,stars,true);state=field.update(cursor,stars,.016,true);assert.equal(cursor.activate,null);}
 assert.equal(cursor.hover,star.id);assert.equal(cursor.color,star.color);assert.equal(state.captured,star.slot);
 assert.ok(state.offsets[star.slot].x>30,'The selected star follows the pointer');
 assert.ok(Math.abs(cursor.x-(star.x+state.offsets[star.slot].x))<4,'Visible star and cursor converge');
 for(let i=0;i<4;i++)if(i!==star.slot)assert.deepEqual(state.offsets[i],{x:0,y:0},'Other colored stars retain position');
 assert.equal(pointer.update(2000,.016,1000,1000,stars,true).visible,true,'A stationary mouse stays active');
 for(let t=0;t<1000;t+=16)state=field.update(null,stars,.016,false);
 assert.ok(state.strength<.001&&state.offsets[star.slot].x<.001,'Field fades out after leaving');
 pointer.update(2100,.016,1000,1000,stars,false);assert.equal(pointer.sample,null);
}
const reduced=new MagneticPointer({reducedMotion:true}),field=new MagneticField({reducedMotion:true});reduced.feedScreen(265,200,0);const cursor=reduced.update(0,.016,1000,1000,stars,true),state=field.update(cursor,stars,.016,true);
assert.equal(cursor.x,200);assert.equal(state.strength,.28);assert.deepEqual(state.offsets[0],{x:0,y:0});
console.log('MAGNETIC_POINTER PASS: four enlarged targets, stable capture, deliberate retarget, pinch lock, shared visual/hit offsets, reduced motion and reset');
