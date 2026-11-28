/* 手部几何、跟踪、动作仲裁、双手旋转缩放与命令锁存。
   迁自 2026-11-08 交接包 dist/gesture/interaction-v10.js（gesture-20261108-r16），逻辑未改。 */
// Gesture interpretation is independent of camera acquisition and Three.js.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z??0)-(b.z??0));
const subtract=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:(a.z??0)-(b.z??0)});
const cross=(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
const validPoint=p=>p&&[p.x,p.y,p.z??0].every(Number.isFinite);
const jointAngle=(a,b,c)=>{
  const u=subtract(a,b),v=subtract(c,b),den=distance(a,b)*distance(c,b);
  return Math.acos(clamp((u.x*v.x+u.y*v.y+u.z*v.z)/Math.max(1e-8,den),-1,1))*180/Math.PI;
};
export function describeHand(raw,aspect=1,index=0){
  const points=raw.landmarks??[],world=raw.worldLandmarks??[];
  if(points.length!==21||!points.every(validPoint))return null;
  const p=world.length===21&&world.every(validPoint)?world:points.map(p=>({...p,y:p.y/aspect}));
  const palmSize=Math.max(distance(p[5],p[17]),distance(p[0],p[9]));
  if(palmSize<1e-5)return null;
  const extended=[5,9,13,17].map(k=>jointAngle(p[k],p[k+1],p[k+3])>150&&distance(p[0],p[k+3])>distance(p[0],p[k+1])*1.07);
  const relaxed=[5,9,13,17].map(k=>jointAngle(p[k],p[k+1],p[k+3])>125&&distance(p[0],p[k+3])>distance(p[0],p[k+1])*1.02);
  const folded=[5,9,13,17].map(k=>jointAngle(p[k],p[k+1],p[k+3])<125||distance(p[0],p[k+3])<distance(p[0],p[k+1])*1.02);
  const screenDistance=(a,b)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y);
  const screenPalm=Math.max(screenDistance(points[5],points[17]),screenDistance(points[0],points[9]),.01);
  // Both depth and camera-plane distance must agree: projected overlap is not contact.
  const screenRatio=screenDistance(points[4],points[8])/screenPalm,worldRatio=distance(p[4],p[8])/palmSize;
  const pinchRatio=world.length===21?Math.max(worldRatio,screenRatio):worldRatio,score=raw.score??0;
  // Zoom is a continuous two-hand operation; tolerate depth-estimation error here
  // without widening the single-hand confirmation gate.
  const zoomPinchRatio=world.length===21?Math.max(screenRatio,worldRatio*.65):screenRatio;
  const indexReach=distance(p[0],p[8])/Math.max(distance(p[0],p[5]),1e-5),indexAngle=jointAngle(p[5],p[6],p[8]);
  const allFolded=folded.every(Boolean),confidentFist=raw.name==='Closed_Fist'&&score>.8&&allFolded&&indexReach<1.05;
  const thumbStraight=jointAngle(p[2],p[3],p[4])>140,thumbRaised=points[4].y<points[3].y-screenPalm*.06&&points[3].y<points[2].y-screenPalm*.04;
  const thumbUp=raw.name==='Thumb_Up'&&score>=.58&&folded.filter(Boolean).length>=3||allFolded&&thumbStraight&&thumbRaised;
  const openPalmLike=relaxed.filter(Boolean).length>=3&&!thumbUp&&!confidentFist;
  const selectionPinchRatio=Math.max(screenRatio,worldRatio*.75),selectionContact=screenRatio<.25&&worldRatio<.38,selectionContactRelaxed=screenRatio<.36&&worldRatio<.50;
  const switchEligible=!selectionContact&&(thumbUp&&screenRatio>.35||!thumbUp&&allFolded&&indexReach<1.15&&screenRatio>.26);
  const pinchEligible=!thumbUp&&!confidentFist&&!(allFolded&&indexAngle<65&&indexReach<.72);
  let name=score>=.55?(raw.name??'None'):'None';const unsupportedPose=!!name&&!['None','Open_Palm','Closed_Fist','Pointing_Up','Victory','Pinch','Thumb_Up'].includes(name)&&score>=.55;
  if(thumbUp)name='Thumb_Up';
  else if(pinchEligible&&pinchRatio<.26)name='Pinch';
  else if(openPalmLike)name='Open_Palm';
  else if(extended[0]&&extended[1]&&folded[2]&&folded[3])name='Victory';
  else if(extended[0]&&folded.slice(1).every(Boolean))name='Pointing_Up';
  else if(extended.every(Boolean))name='Open_Palm';
  else if(folded.every(Boolean)&&!unsupportedPose)name='Closed_Fist';
  const across=subtract(p[5],p[17]),up=subtract(p[9],p[0]),normal=cross(across,up);
  const normalLength=Math.hypot(normal.x,normal.y,normal.z);
  const palmPose=normalLength>1e-8?{yaw:Math.atan2(normal.x,normal.z),pitch:Math.atan2(normal.y,Math.hypot(normal.x,normal.z)),roll:Math.atan2(across.y,across.x)}:null;
  const center={x:(points[0].x+points[5].x+points[9].x+points[17].x)/4,y:(points[0].y+points[5].y+points[9].y+points[17].y)/4};
  return{name,score:Math.max(score,.8),tracked:true,id:raw.handedness||'hand-'+index,handedness:raw.handedness,source:raw.source??'full',landmarks:points,pinchRatio,zoomPinchRatio,pinchEligible,selectionPinchRatio,selectionContact,selectionContactRelaxed,switchEligible,zoomEligible:!thumbUp&&(pinchEligible||screenRatio<.26&&worldRatio<.65),palmPose,center,openPalmLike,rotationEligible:openPalmLike&&pinchRatio>.38,rawName:raw.name,rawScore:score,tip:name==='Pointing_Up'||name==='Pinch'?points[8]:null};
}
export function normalizeHandFrame(frame={}){
  const aspect=frame.aspect||1,raw=Array.isArray(frame.hands)?frame.hands:[frame];
  const hands=raw.map((h,i)=>describeHand(h,aspect,i)).filter(Boolean).sort((a,b)=>a.id===b.id?0:a.id==='Right'?-1:b.id==='Right'?1:a.id.localeCompare(b.id));
  if(!hands.length)return{tracked:false,name:'',score:0,tip:null,hands:[],aspect,timestamp:frame.timestamp};
  return{...hands[0],hands,aspect,timestamp:frame.timestamp};
}
// Match observed hands spatially; a fluctuating handedness label must not reset control.
export class HandFrameTracker{
  constructor(){this.reset();}
  reset(){this.tracks=[];this.next=0;this.primary=null;}
  update(raw){const frame=normalizeHandFrame(raw),time=raw.timestamp??0;this.tracks=this.tracks.filter(t=>time-t.time<=500);if(!frame.tracked)return frame;
    const available=new Set(this.tracks),hands=[];
    for(const hand of frame.hands){let match=null,best=.38;for(const track of available){const delta=Math.hypot(hand.center.x-track.center.x,hand.center.y-track.center.y);if(delta<best){best=delta;match=track;}}if(match)available.delete(match);else{match={id:'tracked-'+this.next++};this.tracks.push(match);}Object.assign(match,{center:hand.center,time});hands.push({...hand,id:match.id});}
    hands.sort((a,b)=>a.id===this.primary?-1:b.id===this.primary?1:a.id.localeCompare(b.id));this.primary=hands[0].id;return{...frame,...hands[0],hands};
  }
}
export class GestureIntentLatch{
  constructor(){this.reset();}
  reset(){this.candidate='';this.since=0;this.fired='';this.lastSeen=-Infinity;this.identity=null;this.centerAnchor=null;this.uncertainSince=null;this.lastDual=-Infinity;this.blockedCommand='';this.mustRelease=false;this.neutralSince=null;}
  suspend(){const command=this.blockedCommand;this.reset();this.blockedCommand=command;this.mustRelease=true;}
  defer(time){this.fired='';this.blockedCommand='';this.since=time;}
  update(name,score,time,frame={},context={}){
    if(!frame.tracked){if(time-this.lastSeen>500){const command=this.blockedCommand,release=this.mustRelease;this.reset();this.blockedCommand=command;this.mustRelease=release;}return null;}
    if(this.identity!==frame.id||time-this.lastSeen>350){const command=this.blockedCommand,release=this.mustRelease;this.reset();this.blockedCommand=command;this.mustRelease=release;this.identity=frame.id;}
    this.lastSeen=time;
    if(frame.hands?.length>1){this.lastDual=time;this.candidate='';this.fired='';return null;}
    const command=name==='Closed_Fist'||name==='Thumb_Up',neutral=['Open_Palm','Pointing_Up','Victory'].includes(name);
    if(neutral){this.neutralSince??=time;if(time-this.neutralSince>=160){this.blockedCommand='';this.mustRelease=false;}}else this.neutralSince=null;
    if(command&&(context.suppressSwitch||frame.switchEligible===false||time-this.lastDual<400)){this.candidate='';this.fired='';return null;}
    if(command&&(name===this.blockedCommand||this.mustRelease&&!this.blockedCommand)){this.candidate='';return null;}
    if(command&&this.mustRelease&&this.blockedCommand&&name!==this.blockedCommand)this.mustRelease=false;
    if(!['Open_Palm','Closed_Fist','Thumb_Up'].includes(name)||score<.58){this.uncertainSince??=time;if(time-this.uncertainSince>=160){this.candidate='';this.fired='';}return null;}
    this.uncertainSince=null;
    if(name!==this.candidate){this.candidate=name;this.since=time;this.centerAnchor=frame.center;this.fired='';}
    if(name==='Open_Palm'&&frame.center){if(this.centerAnchor&&Math.hypot(frame.center.x-this.centerAnchor.x,frame.center.y-this.centerAnchor.y)>.035){this.centerAnchor=frame.center;this.since=time;}this.centerAnchor??=frame.center;}
    if(time-this.since<(command?550:650)||this.fired===name)return null;
    this.fired=name;if(command)this.blockedCommand=name;
    return {Open_Palm:'expand',Closed_Fist:'previous',Thumb_Up:'next'}[name];
  }
}

// Dual open palms control rotation by their shared movement, independent of palm angle.
export class GestureMotion{
  constructor(){this.reset();}
  reset(){this.lastTime=-Infinity;this.identity=null;this.rotation=null;this.zoom=null;this.pinched=false;this.zoomReleaseAt=null;this.selectionUntil=-Infinity;this.selectionProtected=false;}
  clearBaselines(){this.rotation=null;this.zoom=null;this.pinched=false;this.zoomReleaseAt=null;}
  update(frame,time,{expanded=false,reading=false,blocked=false,hovered=null}={}){
    const out={mode:'idle',pointer:null,suppressSwitch:false},gap=time-this.lastTime;
    if(blocked){this.clearBaselines();this.selectionProtected=false;this.selectionUntil=-Infinity;this.lastTime=time;out.suppressSwitch=true;return out;}
    if(!frame.tracked){this.rotation=null;if(gap>500){this.clearBaselines();this.lastTime=-Infinity;}else out.mode=this.zoom?'zoom-hold':'tracking-gap';return out;}
    if(gap>500||this.identity!==frame.id&&!this.zoom)this.clearBaselines();this.identity=frame.id;this.lastTime=time;
    const hands=frame.hands??[frame],isPinched=(hand,active=false)=>hand.pinchEligible!==false&&hand.pinchRatio<(active ? .34 : .26);
    const zoomPinched=(hand,active=false)=>(hand.zoomEligible??hand.pinchEligible)!==false&&(hand.zoomPinchRatio??hand.pinchRatio)<(active ? .52 : .40);
    if(hands.length>=2){
      out.suppressSwitch=true;this.selectionProtected=false;
      this.pinched=false;this.zoomReleaseAt=null;
      const [a,b]=hands;
      if(zoomPinched(a,!!this.zoom)&&zoomPinched(b,!!this.zoom)){
        this.rotation=null;
        const separation=Math.hypot((a.center.x-b.center.x)*(frame.aspect||1),a.center.y-b.center.y);
        if(separation>.065){out.mode='zoom';const continuing=this.zoom&&time-this.zoom.lastPair<=350,filtered=continuing?this.zoom.distance+(separation-this.zoom.distance)*(1-Math.exp(-Math.min(250,gap)/45)):separation;if(continuing)out.zoomFactor=clamp(Math.pow(this.zoom.distance/filtered,1.3),.72,1.38);this.zoom={distance:filtered,lastPair:time};return out;}
      }
      if(this.zoom&&time-this.zoom.lastPair<180&&hands.every(hand=>(hand.zoomPinchRatio??hand.pinchRatio)<.68)&&!hands.every(hand=>hand.name==='Open_Palm'||hand.openPalmLike)){this.rotation=null;out.mode='zoom-hold';out.suppressSwitch=true;return out;}
      this.zoom=null;
      const open=hand=>hand.rotationEligible??(hand.name==='Open_Palm'||hand.openPalmLike);
      if(open(a)&&open(b)&&!isPinched(a)&&!isPinched(b)){
        out.mode='rotate';const center={x:(a.center.x+b.center.x)/2,y:(a.center.y+b.center.y)/2},pair=hands.map(h=>h.id).sort().join('|');
        const previous=this.rotation;
        if(previous&&previous.pair===pair&&gap<=250){
          const jump=Math.hypot(center.x-previous.filtered.x,center.y-previous.filtered.y);
          if(jump<.22){const smooth=1-Math.exp(-Math.max(1,gap)/70),filtered={x:previous.filtered.x+(center.x-previous.filtered.x)*smooth,y:previous.filtered.y+(center.y-previous.filtered.y)*smooth};
            const dx=filtered.x-previous.center.x,dy=filtered.y-previous.center.y;
            // Keep a stationary anchor inside the noise band; intentional small moves accumulate.
            const x=Math.sign(dx)*Math.max(0,Math.abs(dx)-.006),y=Math.sign(dy)*Math.max(0,Math.abs(dy)-.006);
            if(x||y)out.rotation={yaw:clamp(x*4.2,-.18,.18),pitch:clamp(-y*3,-.14,.14)};
            this.rotation={pair,filtered,center:{x:previous.center.x+x,y:previous.center.y+y}};
          }else this.rotation={pair,center,filtered:{...center}};
        }else this.rotation={pair,center,filtered:{...center}};
        return out;
      }
      this.rotation=null;out.mode='two-hands';out.hint='已识别双手 · 自然张掌旋转，两手捏合缩放';return out;
    }
    this.rotation=null;
    if(this.zoom){
      if(!zoomPinched(frame,true))this.zoomReleaseAt??=time;else this.zoomReleaseAt=null;
      if(frame.name!=='Pointing_Up'&&time-this.zoom.lastPair<=650&&(this.zoomReleaseAt===null||time-this.zoomReleaseAt<160)){out.mode='zoom-hold';return out;}
      this.zoom=null;this.zoomReleaseAt=null;
    }
    const ratio=frame.selectionPinchRatio??frame.pinchRatio,contact=this.pinched?(frame.selectionContactRelaxed??ratio<.40):(frame.selectionContact??ratio<.28);
    if(expanded&&hovered)this.selectionUntil=time+800;
    const near=contact&&frame.switchEligible!==true;
    if(expanded&&(hovered||time<this.selectionUntil||near||frame.switchEligible===false)){
      this.pinched=!!contact;if(this.pinched)this.selectionUntil=time+800;
      this.selectionProtected=!!hovered||this.pinched||time<this.selectionUntil;out.suppressSwitch=this.selectionProtected;
      out.mode=this.pinched?'pinch':'point';out.pointer={tip:frame.landmarks?.[8]??frame.tip,pinched:this.pinched};return out;
    }
    this.selectionProtected=false;
    if(reading&&(!['Closed_Fist','Thumb_Up'].includes(frame.name)||frame.switchEligible===false)){this.pinched=false;out.mode='reading';out.suppressSwitch=near;return out;}
    if(frame.name==='Closed_Fist'||frame.name==='Thumb_Up'){
      this.pinched=false;
      if(frame.switchEligible===false){out.suppressSwitch=true;out.mode=near?'pinch':'idle';if(expanded)out.pointer={tip:frame.landmarks?.[8]??frame.tip,pinched:!!contact};return out;}
      out.mode=frame.name==='Closed_Fist'?'previous':'next';return out;
    }
    if(reading){this.pinched=false;out.mode='reading';out.suppressSwitch=near;return out;}
    this.pinched=isPinched(frame,this.pinched);
    if(this.pinched||expanded&&frame.tip){out.mode=this.pinched?'pinch':'point';out.suppressSwitch=this.pinched;if(expanded)out.pointer={tip:frame.landmarks?.[8]??frame.tip,pinched:this.pinched};return out;}
    if(frame.name==='Open_Palm'||(!frame.name||frame.name==='None')&&frame.openPalmLike){out.mode=expanded?'point':'palm';if(expanded&&frame.landmarks?.[8])out.pointer={tip:frame.landmarks[8],pinched:false};}
    return out;
  }
}

export {MagneticPointer as PinchPointer} from "./magnetic-pointer.js";
export const gestureMessage=frame=>!frame.tracked?'未看到手掌 · 请将手放入左下角预览框':frame.hands?.length>1?'双手张开并一起移动：旋转 · 双手捏合拉开／靠近：缩放':({Pinch:'捏合确认 · 松开后可再次选点',Pointing_Up:'对准四色亮点 · 食指与拇指捏合查看',Open_Palm:'单手张掌停稳：展开粒子 · 细节中张掌返回粒子',Closed_Fist:'握拳停稳：上一件 · 松开后可再次切换',Thumb_Up:'竖拇指停稳：下一件 · 松开后可再次切换'}[frame.name]??'已跟踪手部 · 点击“手势说明”查看操作');

// Apply camera deltas at render cadence instead of jumping on each inference result.
export class GestureCameraSmoother{
  constructor(){this.reset();}
  reset(){this.yaw=0;this.pitch=0;this.zoom=0;this.mode='idle';this.seen=-Infinity;}
  feed(action,time){if(!['rotate','zoom'].includes(action.mode)){this.reset();return;}if(this.mode!==action.mode)this.reset();this.mode=action.mode;this.seen=time;if(action.rotation){this.yaw=clamp(this.yaw+action.rotation.yaw,-.24,.24);this.pitch=clamp(this.pitch+action.rotation.pitch,-.20,.20);}if(action.zoomFactor)this.zoom=clamp(this.zoom+Math.log(action.zoomFactor),-.32,.32);}
  update(dt,time){if(time-this.seen>200){this.reset();return{};}const f=1-Math.exp(-clamp(dt,0,.05)/.065),out={};if(Math.abs(this.yaw)+Math.abs(this.pitch)>1e-5){out.rotation={yaw:this.yaw*f,pitch:this.pitch*f};this.yaw-=out.rotation.yaw;this.pitch-=out.rotation.pitch;}if(Math.abs(this.zoom)>1e-5){const delta=this.zoom*f;out.zoomFactor=Math.exp(delta);this.zoom-=delta;}return out;}
}
