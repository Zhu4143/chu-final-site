/* 彩点磁吸、捏合确认与粒子排斥场；GPU 星点与 HTML 命中点共用同一组偏移。
   迁自交接包 dist/gesture/magnetic-pointer-v5.js，逻辑未改。 */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const MAGNET_RADIUS=84,MAGNET_RELEASE_RADIUS=122;
export function pickMagneticTarget(point,targets,currentId=null,locked=false){
  const candidates=targets.map(t=>({...t,distance:Math.hypot(t.x-point.x,t.y-point.y)}));
  const current=candidates.find(t=>t.id===currentId),nearest=candidates.filter(t=>t.distance<=MAGNET_RADIUS).sort((a,b)=>a.distance-b.distance)[0];
  if(locked)return current??null;
  if(current&&current.distance<=MAGNET_RELEASE_RADIUS){
    if(nearest&&nearest.id!==current.id&&nearest.distance<current.distance*.55&&current.distance-nearest.distance>22)return nearest;
    return current;
  }
  return nearest??null;
}
export class MagneticPointer{
  constructor({reducedMotion=false}={}){this.reducedMotion=reducedMotion;this.reset();}
  reset(){this.sample=null;this.position=null;this.display=null;this.hover=null;this.down=false;this.ready=false;this.pending=false;this.pressAt=0;this.pressTarget=null;this.pressSamples=0;this.lastAt=-Infinity;this.source='hand';this.tracking=false;this.missingAt=null;this.arrivedClosed=false;}
  feed(point,time,pinched=false){
    if(!point){if(this.sample&&this.source==='hand'&&time-this.lastAt<=250){this.tracking=false;this.missingAt??=time;this.pressSamples=0;return;}this.reset();return;}
    if(this.source!=='hand'||time-this.lastAt>350){this.reset();}
    if(!this.tracking){this.pressAt=time;this.pressSamples=0;}
    this.tracking=true;this.missingAt=null;this.source='hand';const fresh=time>this.lastAt;this.lastAt=time;
    if(!pinched){this.ready=true;this.down=false;this.pending=false;this.pressTarget=null;this.arrivedClosed=false;}
    else if(!this.down){this.pending=this.ready&&!!this.hover;this.pressAt=time;this.pressTarget=this.hover;this.pressSamples=1;this.down=true;}
    else if(fresh)this.pressSamples++;
    this.sample={x:1-point.x,y:point.y,at:time};
  }
  feedScreen(x,y,time){
    if(this.source!=='mouse')this.reset();
    this.tracking=true;this.source='mouse';this.sample={x,y,at:time};this.lastAt=time;
  }
  update(time,dt,width,height,targets,enabled){
    if(!enabled||!this.sample||this.source==='hand'&&time-this.sample.at>350){this.reset();return{visible:false,progress:0};}
    const point=this.source==='mouse'?{x:this.sample.x,y:this.sample.y}:{x:this.sample.x*width,y:this.sample.y*height};
    this.position??={...point};
    if(!this.down||!this.pressTarget){const speed=Math.hypot(point.x-this.position.x,point.y-this.position.y)/Math.max(.001,dt),tau=clamp(.07-speed/18000,.022,.07),smooth=this.source==='mouse'||this.reducedMotion?1:1-Math.exp(-dt/tau);this.position.x+=(point.x-this.position.x)*smooth;this.position.y+=(point.y-this.position.y)*smooth;}
    const hit=pickMagneticTarget(this.position,targets,this.down&&this.pressTarget?this.pressTarget:this.hover,this.down&&!!this.pressTarget);
    this.hover=hit?.id??null;
    if(this.source==='hand'&&this.down&&!this.pressTarget&&hit&&this.tracking){this.pressTarget=hit.id;this.pressAt=time;this.pressSamples=1;this.pending=true;this.ready=true;this.arrivedClosed=true;}
    const desired=hit?{x:hit.x+(this.position.x-hit.x)*(this.reducedMotion?0:.52),y:hit.y+(this.position.y-hit.y)*(this.reducedMotion?0:.52)}:this.position;
    this.display??={...this.position};const ease=this.reducedMotion?1:1-Math.exp(-dt/.065);
    this.display.x+=(desired.x-this.display.x)*ease;this.display.y+=(desired.y-this.display.y)*ease;
    const settled=this.pressSamples>=3&&time-this.pressAt>=(this.arrivedClosed?350:180);
    const activate=this.tracking&&time-this.lastAt<=150&&settled&&this.pending&&this.ready&&hit&&this.pressTarget===hit.id?hit.id:null;
    if(this.tracking&&settled)this.pending=false;
    return{visible:true,pressed:this.down,tracking:this.tracking,...this.display,physicalX:this.position.x,physicalY:this.position.y,hover:this.hover,color:hit?.color??'#d8ab76',source:this.source,progress:hit&&this.tracking?(this.down?clamp((time-this.pressAt)/(this.arrivedClosed?350:180),0,1):.35):0,activate};
  }
}
// These exact offsets are shared by the GPU stars and their HTML hit targets.
export class MagneticField{
  constructor({reducedMotion=false}={}){this.reducedMotion=reducedMotion;this.reset();}
  reset(){this.strength=0;this.x=-1e4;this.y=-1e4;this.offsets=Array.from({length:4},()=>({x:0,y:0}));}
  update(pointer,targets,dt,enabled){
    const active=!!(enabled&&pointer?.visible),ease=this.reducedMotion?1:1-Math.exp(-dt/.065);
    this.strength+=((active?(this.reducedMotion ? .28 : 1):0)-this.strength)*ease;
    if(active){this.x=pointer.x;this.y=pointer.y;}
    const captured=active?targets.find(t=>t.id===pointer.hover):null;
    for(let slot=0;slot<4;slot++){
      const target=captured?.slot===slot?captured:null;
      const dx=target&&!this.reducedMotion?clamp((pointer.physicalX-target.x)*.52,-64,64):0;
      const dy=target&&!this.reducedMotion?clamp((pointer.physicalY-target.y)*.52,-64,64):0;
      this.offsets[slot].x+=(dx-this.offsets[slot].x)*ease;this.offsets[slot].y+=(dy-this.offsets[slot].y)*ease;
    }
    return{x:this.x,y:this.y,strength:this.strength,radius:this.reducedMotion?74:110,captured:captured?.slot??-1,offsets:this.offsets};
  }
}
export const magneticVertexDeclarations=`
  uniform vec2 uFieldPosition,uFieldViewport,uFieldStarOffsets[4];
  uniform float uFieldStrength,uFieldRadius,uFieldCaptured;
`;
export const magneticVertexDisplacement=`
  // Work in CSS pixels so the field stays aligned with the visible hand cursor.
  vec2 fieldPixel=(gl_Position.xy/gl_Position.w*vec2(.5,-.5)+.5)*uFieldViewport;
  if(aStar.z>1.5){
    vec2 starOffset=vec2(0.);
    for(int fieldSlot=0;fieldSlot<4;fieldSlot++){
      if(abs(aStar.z-(float(fieldSlot)+2.))<.25)starOffset=uFieldStarOffsets[fieldSlot];
    }
    gl_Position.xy+=starOffset*vec2(2.,-2.)/max(uFieldViewport,vec2(1.))*gl_Position.w*vExpanded;
    if(abs(aStar.z-(uFieldCaptured+2.))<.25)gl_PointSize*=1.+uFieldStrength*.55*vExpanded;
  }else{
    vec2 fieldDelta=fieldPixel-uFieldPosition;
    float fieldDistance=length(fieldDelta);
    vec2 fieldDirection=fieldDistance>.01?fieldDelta/fieldDistance:vec2(cos(aSeed*71.),sin(aSeed*71.));
    float fieldFalloff=1.-smoothstep(0.,uFieldRadius,fieldDistance);
    vec2 fieldPush=fieldDirection*max(0.,uFieldRadius*.24-fieldDistance*.13)*fieldFalloff;
    fieldPush+=vec2(-fieldDirection.y,fieldDirection.x)*fieldFalloff*5.;
    gl_Position.xy+=fieldPush*vec2(2.,-2.)/max(uFieldViewport,vec2(1.))*gl_Position.w*uFieldStrength*vExpanded;
  }
`;
