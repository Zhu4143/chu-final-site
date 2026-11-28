/* 摄像头预览上的手部骨架与稳定的操作提示（只由语义操作更新文字）。
   迁自交接包 dist/gesture/feedback-v6.js，逻辑未改。 */
const edges=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
const assign=(object,key,value)=>{if(object[key]!==value)object[key]=value;};
export class GestureFeedback{
 constructor(preview,root){this.preview=preview;this.root=root;this.span=preview.querySelector('span');this.canvas=preview.ownerDocument.createElement('canvas');this.canvas.width=360;this.canvas.height=270;this.canvas.className='inspection-hand-landmarks';this.canvas.setAttribute('aria-hidden','true');preview.append(this.canvas);this.context=this.canvas.getContext('2d');this.reset();}
 reset(){this.count=0;this.lastSeen=-Infinity;this.lastMetrics=-Infinity;this.tracked=false;this.frame={};this.candidate='';this.candidateSince=0;this.shown='waiting';this.shownAt=-Infinity;this.forcedUntil=-Infinity;this.context?.clearRect(0,0,360,270);assign(this.preview.dataset,'tracked','false');assign(this.span,'textContent','等待手部入镜');this.root.dataset.gestureResults='0';}
 update(frame){
  this.frame=frame;this.tracked=!!frame.tracked;const now=frame.timestamp??performance.now();if(this.tracked)this.lastSeen=now;
  const hands=frame.hands??[];if(frame.timestamp!==undefined){this.count++;if(now-this.lastMetrics>=250){this.lastMetrics=now;assign(this.root.dataset,'gestureResults',String(this.count));assign(this.root.dataset,'gestureFrameMs',String(Math.max(0,Math.round(performance.now()-frame.timestamp))));}}
  assign(this.root.dataset,'handPoses',hands.map(h=>h.name).join('/'));assign(this.root.dataset,'handRawPoses',hands.map(h=>h.rawName??h.name).join('/'));assign(this.root.dataset,'gesturePaused',String(!!frame.paused));assign(this.preview.dataset,'tracked',String(this.tracked));
  const ctx=this.context;if(!ctx)return;ctx.clearRect(0,0,360,270);hands.forEach((hand,index)=>{const p=hand.landmarks??[];if(p.length!==21)return;ctx.strokeStyle=index?'#79d5ec':'#f4ca85';ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=2;ctx.beginPath();for(const[a,b]of edges){ctx.moveTo(p[a].x*360,p[a].y*270);ctx.lineTo(p[b].x*360,p[b].y*270);}ctx.stroke();for(const v of p){ctx.beginPath();ctx.arc(v.x*360,v.y*270,2.7,0,Math.PI*2);ctx.fill();}});
 }
 show(key,text,time,immediate=false){if(key===this.shown)return;if(key!==this.candidate){this.candidate=key;this.candidateSince=time;}if(!immediate&&(time-this.candidateSince<100||time-this.shownAt<240))return;this.shown=key;this.shownAt=time;assign(this.span,'textContent',text);}
 notify(key,text,time=performance.now()){this.forcedUntil=time+650;this.show('event-'+key,text,time,true);}
 setOperation(action,time=this.frame.timestamp??performance.now()){
  if(time<this.forcedUntil)return;
  if(this.frame.paused){this.show('paused','切换中 · 摄像头保持连接',time);return;}
  if(!this.tracked){this.show(time-this.lastSeen<250?'tracking-gap':'lost',time-this.lastSeen<250?'短暂遮挡 · 操作暂停':'未检测到手',time);return;}
  const mode=action.mode;let key=mode,text;
  if(mode==='pinch'){key=action.target?'pinch-confirm':'pinch-aim';text=action.target?'捏合确认中…':'已捏合 · 对准四色点';}
  else if(mode==='point'){key=action.target?'captured':'point';text=action.target?'已吸附彩点 · 捏合确认':'单手 · 对准四色点';}
  else text={rotate:'双手 · 正在旋转',zoom:'双手 · 正在缩放','zoom-hold':'缩放暂停 · 保持双手入镜','two-hands':'双手 · 张掌旋转或捏合缩放',previous:'握拳停稳 · 上一件',next:'竖拇指停稳 · 下一件',palm:'张掌停稳 · 展开粒子',reading:'细节查看 · 张掌返回','tracking-gap':'短暂遮挡 · 操作暂停',idle:'已识别手部'}[mode]??'已识别手部';
  this.show(key,text,time);
 }
}
