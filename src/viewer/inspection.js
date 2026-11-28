import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {createInspectionEnvironment} from './inspection-environment.js';
import { InspectionMotion, inspectionDistance, inspectionScanHeight, criticalSpring, detailPoint } from './inspection-motion.js';
import { createInspectionParticlesAsync, attachInspectionReveal } from './inspection-particles.js';
import { createInspectionHologram } from './inspection-hologram.js';
import { createInspectionRenderer } from './inspection-renderer.js';
import { createInspectionWater } from './inspection-water.js';
import { createInspectionWaterPanel } from './inspection-water-panel.js';
import { warmupRenderResources } from './render-warmup.js';
import { InspectionTransfer, createInspectionTransfer, transferRange } from './inspection-transfer.js';
import { copySurfaceArtwork } from './surface-artwork.js';
import { historyForDetail } from './inspection-history.js';
import { linkDetailStars,detailParticlePosition,nearestDetail } from './inspection-constellation.js';
import { createInspectionGesture } from './inspection-gesture.js';
import { GestureMotion, GestureCameraSmoother, PinchPointer } from './gesture/interaction.js';
import { MagneticField, pickMagneticTarget } from './gesture/magnetic-pointer.js';
import { LiquidGlassCursor } from './gesture/liquid-glass-pointer.js';
import { GestureFeedback } from './gesture/feedback.js';
import { PARTICLE_SPIN_SPEED } from './gesture/particle-spin.js';
import {setSurfaceVisible} from './glass.js';
import {accelerateSurfaceMeshes} from './surface-index.js';
import './inspection.css';
import './gesture/gesture.css';

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="m10 5-7 7 7 7M3 12h18"/></svg>';

/** Owns an isolated scene and camera while sharing the gallery renderer / model buffers. */
export function createModelInspector({ renderer, collection = [], onClose, onInfo, isBlocked = () => false,environment:sharedEnvironment=null,backLabel='展厅' }) {
  const root = document.createElement('section');
  root.className = 'model-inspector'; root.hidden = true;
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
  root.dataset.glassRoot='';
  root.setAttribute('aria-labelledby', 'inspection-title');
  root.innerHTML = `
    <header class="inspection-header">
      <button type="button" class="inspection-back" data-inspect-action="close" aria-label="返回${backLabel}">${arrow}<span>${backLabel}</span></button>
      <div class="inspection-heading"><span>CHU HERITAGE · 藏品细读</span><h1 id="inspection-title">独立鉴赏</h1></div>
      <div class="inspection-header-actions">
        <button type="button" class="inspection-background-button" data-inspect-action="background" aria-label="调整背景颜色与水流" aria-expanded="false" aria-controls="inspection-water-panel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="#10251b"/><circle cx="15" cy="17" r="3" fill="#10251b"/></svg><span>背景</span></button>
        <button type="button" class="inspection-gesture-button" data-inspect-action="gesture" aria-pressed="false" aria-label="开启摄像头手势识别"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" aria-hidden="true"><path d="M7 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7c0 4-3 6-6 6h-1c-3 0-4-2-6-4l-3-3a1.5 1.5 0 0 1 2-2l3 2"/></svg><span>手势</span></button>
        <button type="button" data-inspect-action="tools" aria-label="更多鉴赏选项" aria-expanded="false" aria-controls="inspection-tools">···</button>
      </div>
    </header>
    <p class="inspection-gesture-status" role="status" aria-live="polite"></p>
    <button type="button" class="inspection-gesture-help" data-inspect-action="gesture-help" aria-expanded="false" aria-controls="inspection-gesture-guide">手势说明</button>
    <section id="inspection-gesture-guide" class="inspection-gesture-guide" aria-labelledby="inspection-gesture-guide-title" hidden>
      <header><h2 id="inspection-gesture-guide-title">用双手鉴赏器物</h2><button type="button" data-inspect-action="gesture-help-close" aria-label="关闭手势说明">×</button></header>
      <dl><dt>单手张掌停稳</dt><dd>停稳约 0.7 秒展开粒子；细节查看中张掌，返回粒子展开视图。已展开时，张掌继续移动光标。</dd><dt>单手移动指尖，再捏合</dt><dd>张掌或伸食指移动液态玻璃光标；靠近四色点自动吸附。食指和拇指指尖碰拢，保持约 0.2 秒打开细节；也可先捏合再移向彩点，停留约 0.35 秒确认。捏合只选点，不切换器物。</dd><dt>双手张开，一起移动</dt><dd>两只手掌朝向摄像头，自然张开；一起左右移动控制左右旋转，一起上下移动控制俯仰；放下一只手即停止。细节查看中也能旋转。</dd><dt>双手捏合，拉开／靠近</dt><dd>两手各捏住食指和拇指，保持双手入镜；拉开放大，靠近缩小，松开停止。整器和细节查看中均可使用。</dd><dt>单手握拳 / 竖大拇指</dt><dd>先把光标移开彩点，再握拳停稳约 0.55 秒到上一件；四指收拢、竖起拇指停稳约 0.55 秒到下一件。张掌松开后可再次切换；选点过程中禁止切换。</dd></dl>
      <p>先点击“手势”并允许摄像头。选点、返回、切换时保持单手入镜；旋转时双手张开，缩放时双手捏合。两手都保持在预览框内，无需翻转手掌；返回后先松开，再进行下一次选点。也可随时使用鼠标和下方按钮。</p>
    </section>
    <div class="inspection-camera-preview" hidden><span>本机识别</span></div>
    <div class="inspection-tools" id="inspection-tools" hidden>
      <button type="button" data-inspect-action="reset">整器复位</button><button type="button" data-inspect-action="scan">重新扫描</button>
      <button type="button" data-inspect-action="hologram" aria-pressed="true">全息光场</button><button type="button" data-inspect-action="info">文物资料</button>
    </div>
    <div class="inspection-stage" tabindex="0" role="group" aria-label="三维文物交互区域：拖拽或方向键环绕，加减键缩放，点击模型表面聚焦"></div>
    <div class="inspection-markers"></div>
    <div class="inspection-fingertip magnetic-pointer liquid-glass-pointer" aria-hidden="true" hidden><i class="glass-drop"><i class="glass-glint"></i><i class="glass-contact"></i></i><em></em></div>
    <div class="inspection-scan-progress" role="progressbar" aria-label="文物扫描进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden><span></span></div>
    <aside class="inspection-reader" aria-labelledby="inspection-story-title" aria-hidden="true" inert>
      <header class="inspection-reader-header"><span>细节里的历史</span><button type="button" data-inspect-action="reader-close" aria-label="关闭历史介绍，返回整器">×</button></header>
      <article class="inspection-story-body"></article>
      <nav class="inspection-story-navigation" aria-label="切换历史细节"><button type="button" data-inspect-action="detail-previous" aria-label="阅读上一处细节">←</button><span class="inspection-story-count"></span><button type="button" data-inspect-action="detail-next" aria-label="阅读下一处细节">→</button></nav>
    </aside>
    <footer class="inspection-footer">
      <span class="inspection-state" role="status" aria-live="polite">正在准备</span>
      <nav class="inspection-actions" aria-label="文物切换与星点展开">
        <button type="button" data-inspect-action="previous" aria-label="上一件文物">←</button>
        <span class="inspection-current-count"></span>
        <button type="button" class="inspection-particle-button" data-inspect-action="particles" aria-pressed="false">展开星点</button>
        <button type="button" data-inspect-action="next" aria-label="下一件文物">→</button>
      </nav>
    </footer>
    <div class="inspection-preparing" role="status"><span class="inspection-loading-dot"></span><p>正在准备独立鉴赏</p><small>保留文物原有形态与材质，其他文物在切换时载入</small></div>`;
  document.querySelector('#app').append(root);
  root.querySelectorAll('.inspection-reader,.inspection-tools,.inspection-actions,.inspection-header-actions,.inspection-camera-preview,.inspection-back').forEach(element=>element.classList.add('glass-surface'));
  const find = selector => root.querySelector(selector);
  const stage = find('.inspection-stage'), markers = find('.inspection-markers');
  const scene = new THREE.Scene(); scene.background = null;
  if(sharedEnvironment){scene.environment=sharedEnvironment.texture;scene.environmentIntensity=.55;}
  const pipeline = createInspectionRenderer(renderer);
  const camera = new THREE.PerspectiveCamera(40, 1, .002, 100);
  const controls = new OrbitControls(camera, stage);
  controls.enabled = false; controls.enablePan = false; controls.enableDamping = true;
  controls.dampingFactor = .085; controls.rotateSpeed = .65; controls.zoomSpeed = .65;
  controls.minPolarAngle = .025; controls.maxPolarAngle = Math.PI - .025;
  scene.add(new THREE.HemisphereLight(0xffefd9, 0x526079, 1.6));
  const key = new THREE.DirectionalLight(0xffe6c4, 3.2); key.position.set(3, 4, 5); scene.add(key);
  const fill = new THREE.DirectionalLight(0xdbe7ff, 1.25); fill.position.set(-4, 1.5, 2); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffc78a, 2.1); rim.position.set(2, 3, -4); scene.add(rim);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const water=createInspectionWater({reducedMotion});scene.add(water.mesh);
  const motion = new InspectionMotion(reducedMotion);
  const cache = new Map(),preparations=new Map(), events = new AbortController();
  const sources=new Map(collection.map(entry=>[entry.artifact.id,entry])),journeys=new Map();
  let warmed=false,transfer=null,disposed=false;
  // Phones and tablets: iOS reloads a tab that outgrows its memory, so only the artifact on screen
  // stays loaded there (releaseOthers) and neighbours are not fetched ahead.
  const handheld=!!globalThis.matchMedia?.('(max-width: 760px), (pointer: coarse)').matches;
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  raycaster.firstHitOnly=true;
  const origin = new THREE.Vector3(), normalMatrix = new THREE.Matrix3();
  const canvasLabel = renderer.domElement.getAttribute('aria-label');
  let active = false, preparing = false, resource = null, artifact = null, environment=sharedEnvironment, hologramEnabled = true;
  let generation = 0, lastFocus, modalFocus, wasBlocked = false, exposure, flight = null, selected = null;
  let readerOpen=false,loading=null,neighborTimer=0;
  // Gestures (gesture/*, from the 2026-11-08 handoff): one pointer for the hand, one for the mouse,
  // both feeding the same magnetic field and liquid-glass lens.
  const handMotion=new GestureMotion(),cameraGesture=new GestureCameraSmoother();
  const fingertip=new PinchPointer({reducedMotion}),mouseMagnet=new PinchPointer({reducedMotion});
  const magneticField=new MagneticField({reducedMotion}),glassCursor=new LiquidGlassCursor({reducedMotion}),starTargets=[];
  const cursor=find('.inspection-fingertip'),preview=find('.inspection-camera-preview'),feedback=new GestureFeedback(preview,root);
  let stageRect = null, homeDistance = 5, telemetryTime = 0, lastPhase = '', pointers = new Map();
  const on = (target, event, handler, options = {}) => target.addEventListener(event, handler, { ...options, signal: events.signal });
  const waterPanel=createInspectionWaterPanel({root,water,reducedMotion});
  const titleOf=item=>item.inspection?.title??item.title.replace(' · 模型预览','');
  const fitFor=(data,item)=>inspectionDistance(data.size,camera.fov,camera.aspect,item.inspection?.fitPadding??1.18);
  const addResource=data=>scene.add(data.model,data.particles.points,data.hologram.group);
  const removeResource=data=>scene.remove(data.model,data.particles.points,data.hologram.group);
  function tools(open){if(open)waterPanel.close();setSurfaceVisible(find('.inspection-tools'),open);find('[data-inspect-action="tools"]').setAttribute('aria-expanded',String(open));}
  function guide(open,focusButton=false){
    const panel=find('.inspection-gesture-guide'),button=find('[data-inspect-action="gesture-help"]');
    panel.hidden=!open;button.setAttribute('aria-expanded',String(open));
    fingertip.reset();handMotion.clearBaselines();
    if(!open&&focusButton)button.focus({preventScroll:true});
  }
  function reader(open){
    readerOpen=open;root.dataset.reading=String(open);
    const panel=find('.inspection-reader');panel.inert=!open;panel.setAttribute('aria-hidden',String(!open));
    if(!open&&panel.contains(document.activeElement))stage.focus({preventScroll:true});
    tools(false);
  }
  function clearMagneticPointer(){
    glassCursor.reset();pipeline.setGlassCursor(null);fingertip.reset();mouseMagnet.reset();magneticField.reset();cursor.hidden=true;
    root.dataset.fieldActive='false';root.dataset.fieldTarget='';
    if(resource){resource.particles.uniforms.uFieldStrength.value=0;resource.particles.uniforms.uFieldStarOffsets.value.forEach(offset=>offset.set(0,0));}
  }
  // Inference pauses (the camera stays on) while nothing can be acted on.
  const gesturePaused=()=>!active||preparing||!!loading||!!transfer||isBlocked()||waterPanel.opened;
  const gesture=createInspectionGesture({
    isPaused:gesturePaused,
    // Returning false defers the command instead of consuming it.
    onIntent(action){
      if(!active||preparing||loading||isBlocked()||waterPanel.opened)return false;
      if(action==='previous'||action==='next'){
        if(handMotion.selectionProtected||fingertip.hover)return false;
        fingertip.reset();feedback.notify('switch',action==='next'?'正在切换到下一件':'正在切换到上一件');
        navigateArtifact(action==='next'?1:-1);return true;
      }
      if(transfer)return false;
      if(action==='expand'&&(readerOpen||!motion.target)){fingertip.reset();setParticles(true);}
      return true;
    },
    // Each tracked frame: drive the pointer and the two-hand camera, and tell the latch whether a
    // star is being picked (then a fist/thumb label must not switch the artifact).
    onTracking(frame){
      feedback.update(frame);
      const now=performance.now(),action=handMotion.update(frame,now,{expanded:motion.scatter>.85&&!!motion.target,reading:readerOpen,hovered:fingertip.hover,blocked:gesturePaused()});
      fingertip.feed(action.pointer?.tip??null,now,action.pointer?.pinched??false);
      root.dataset.hand=frame.tracked?frame.name||'tracked':'lost';
      root.dataset.handCount=String(frame.hands?.length??0);root.dataset.gestureOperation=action.mode;
      feedback.setOperation({...action,target:fingertip.hover},now);
      cameraGesture.feed(action,now);
      return {suppressSwitch:action.suppressSwitch||handMotion.selectionProtected||!!fingertip.hover};
    },
    onVideo(video){feedback.reset();preview.querySelector('video')?.remove();setSurfaceVisible(preview,!!video);if(video){video.setAttribute('aria-label','摄像头手部预览，仅在本机处理');preview.prepend(video);}},
    onState(state,message){
      if(state==='on')queueNeighborPrefetch();
      root.dataset.gesture=state;find('.inspection-gesture-status').textContent=state==='off'?'':message;
      const button=find('[data-inspect-action="gesture"]');
      button.setAttribute('aria-pressed',String(state==='on'||state==='starting'));
      button.setAttribute('aria-label',state==='on'||state==='starting'?'关闭摄像头手势识别':state==='error'?'重试摄像头手势识别':'开启摄像头手势识别');
      button.querySelector('span').textContent=state==='on'?'手势已开启':state==='starting'?'取消连接':state==='error'?'重试手势':'手势';
    },
  });
  // Two-hand rotate / zoom, applied at render cadence (GestureCameraSmoother).
  function applyGestureCamera(dt){
    const action=cameraGesture.update(dt,performance.now());
    if(action.rotation&&resource){
      flight=null;clearDamping();
      const orbit=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      orbit.theta+=action.rotation.yaw;
      orbit.phi=THREE.MathUtils.clamp(orbit.phi+action.rotation.pitch,.08,Math.PI-.08);
      camera.position.setFromSpherical(orbit).add(controls.target);controls.update();
      root.dataset.view='free';
    }
    if(action.zoomFactor)zoom(action.zoomFactor);
  }
  // Models load when first needed. After a calm moment, fetch and parse the two neighbours (not
  // their particles) so ← → only has to sample them. Not on phones and tablets (see handheld).
  function queueNeighborPrefetch(){
    clearTimeout(neighborTimer);neighborTimer=0;
    if(!active||handheld||globalThis.navigator?.connection?.saveData)return;
    const ticket=generation;
    neighborTimer=setTimeout(async()=>{
      neighborTimer=0;
      if(ticket!==generation||!active)return;
      if(preparing||loading||transfer||motion.frame?.scanning||gesture.state==='starting'){queueNeighborPrefetch();return;}
      const ids=[...sources.keys()],index=ids.indexOf(artifact.id);
      for(const offset of [1,-1]){
        const entry=sources.get(ids[(index+offset+ids.length)%ids.length]);
        if(entry&&!entry.model&&entry.loadModel)entry.model=await entry.loadModel().catch(()=>null);
        if(ticket!==generation||!active)return;
      }
    },1200);
  }
  function setParticles(expanded){
    tools(false);
    if(expanded){if(selected)reset();else reader(false);motion.completeScan();motion.target=1;}
    else motion.assemble();
  }
  function collectionState(){
    const chosen=transfer?(transfer.motion.target?transfer.toItem.id:transfer.fromItem.id):artifact?.id;
    const index=[...sources.keys()].indexOf(chosen);
    find('.inspection-current-count').textContent=`${String(index+1).padStart(2,'0')} / ${String(sources.size).padStart(2,'0')}`;
    root.querySelectorAll('[data-inspect-action="previous"],[data-inspect-action="next"]').forEach(button=>{button.disabled=sources.size<2;});
  }
  function setSwitching(value){
    root.dataset.switching=String(value);stage.setAttribute('aria-busy',String(value));
    root.querySelectorAll('button').forEach(button=>{if(!button.closest('.inspection-water-panel'))button.disabled=value&&!['close','previous','next','gesture','background'].includes(button.dataset.inspectAction);});
    find('.inspection-scan-progress').setAttribute('aria-label',value?'文物切换进度':'文物扫描进度');
    collectionState();
  }
  function showDetails(){
    clearMagneticPointer();
    find('#inspection-title').textContent=titleOf(artifact);root.dataset.artifact=artifact.id;
    markers.innerHTML=resource.anchors.map((detail,index)=>`<button type="button" class="inspection-hotspot" style="--detail-color:${escape(detail.starColor)}" data-inspect-detail="${escape(detail.id)}" aria-label="聚焦${escape(detail.title)}并阅读历史" aria-pressed="false" hidden><span>${String(index+1).padStart(2,'0')}</span><small>${escape(detail.history?.title??detail.title)}</small></button>`).join('');
    collectionState();
  }
  function showHistory(detail){
    const content=detail.history,index=resource.anchors.findIndex(item=>item.id===detail.id);
    if(!content)return;
    find('.inspection-story-body').innerHTML=`<p class="inspection-story-eyebrow">${escape(content.era)}</p><h2 id="inspection-story-title">${escape(content.title)}</h2><p class="inspection-story-subtitle">${escape(detail.title)} · ${escape(titleOf(artifact))}</p><p class="inspection-story-lead">${escape(content.lead)}</p><section><h3>历史线索</h3><p>${escape(content.history)}</p></section><section><h3>观看这处</h3><p>${escape(content.analysis)}</p></section><details class="inspection-story-sources"><summary>资料来源与说明</summary><p>${escape(content.note)}</p><p>以下为相关历史背景与同类器物资料，不作为当前模型的器名、年代或馆藏归属鉴定。</p><ul>${content.sources.map(source=>`<li><a href="${escape(source.url)}" target="_blank" rel="noopener noreferrer">${escape(source.title)} ↗</a></li>`).join('')}</ul></details>`;
    find('.inspection-story-body').scrollTop=0;
    find('.inspection-story-body').getAnimations().forEach(animation=>animation.cancel());
    if(!reducedMotion)find('.inspection-story-body').animate([{opacity:.25,translate:'12px 0'},{opacity:1,translate:'0 0'}],{duration:380,easing:'cubic-bezier(.2,.75,.2,1)'});
    find('.inspection-story-count').textContent=`${String(index+1).padStart(2,'0')} / ${String(resource.anchors.length).padStart(2,'0')}`;
    reader(true);
  }
  const springVector = (value, velocity, target, dt) => {
    for (const axis of ['x','y','z']) {
      const step = criticalSpring(value[axis], velocity[axis], target[axis], dt);
      value[axis] = step.value; velocity[axis] = step.velocity;
    }
  };
  function clearDamping() {
    const damping = controls.enableDamping;
    controls.enableDamping = false; controls.update(); controls.enableDamping = damping;
  }
  function fly(target, position, immediate = false) {
    clearDamping();
    if (immediate || reducedMotion) {
      camera.position.copy(position); controls.target.copy(target); flight = null; controls.update(); return;
    }
    flight = { target: target.clone(), position: position.clone(), cameraVelocity: flight?.cameraVelocity ?? new THREE.Vector3(), targetVelocity: flight?.targetVelocity ?? new THREE.Vector3() };
  }
  function reset(immediate = false, view = artifact?.inspection?.initialView ?? 'front') {
    if (!resource) return;
    const directions = { front: [0,.09,1], back: [0,.09,-1], side: [-1,.1,0], top: [0,1,.035] };
    selected = null; root.dataset.focus = '';reader(false);
    root.querySelectorAll('[data-inspect-detail]').forEach(button => button.setAttribute('aria-pressed', 'false'));
    fly(new THREE.Vector3(), new THREE.Vector3().fromArray(directions[view]??directions.front).normalize().multiplyScalar(homeDistance), immediate);
    root.dataset.view = view;
  }
  function resize() {
    if (!active || !resource) return;
    const next = stage.getBoundingClientRect();
    if (!next.width || !next.height) return;
    if (stageRect && stageRect.width === next.width && stageRect.height === next.height && stageRect.x === next.x && stageRect.y === next.y) return;
    const oldHome = homeDistance;
    stageRect = next; camera.aspect = next.width / next.height; camera.updateProjectionMatrix();
    homeDistance = fitFor(resource,artifact);
    pipeline.resize(renderer.domElement.clientWidth,renderer.domElement.clientHeight);
    controls.minDistance = resource.size.length() * .12;
    controls.maxDistance = homeDistance * 3;
    if (!transfer && oldHome && camera.position.length()) {
      if(selected)fitFocus(selected);
      else if(flight)flight.position.sub(flight.target).multiplyScalar(homeDistance/oldHome).add(flight.target);
      else {camera.position.sub(controls.target).multiplyScalar(homeDistance/oldHome).add(controls.target);controls.update();}
    }
  }
  const observer = new ResizeObserver(resize); observer.observe(stage);
  on(window, 'resize', resize);
  controls.addEventListener('start', () => { flight = null; root.dataset.view = 'free'; });
  function anchorFor(detail, data = resource) {
    const bounds = data.bounds;
    const approximate = new THREE.Vector3().fromArray(detailPoint({min:bounds.min.toArray(),max:bounds.max.toArray()}, detail.position));
    const outward=new THREE.Vector3().fromArray(detail.projection??[0,0,1]).normalize();
    const horizontal=new THREE.Vector3(1,0,0);if(Math.abs(outward.x)>.9)horizontal.set(0,0,-1);
    const vertical=new THREE.Vector3().crossVectors(outward,horizontal).normalize();
    // Project a front-facing annotation onto the actual supplied surface.
    for (const [dx,dy] of [[0,0],[.02,0],[-.02,0],[0,.02],[0,-.02]]) {
      origin.copy(approximate).addScaledVector(horizontal,dx*data.size.length()).addScaledVector(vertical,dy*data.size.length()).addScaledVector(outward,data.size.length()*2);
      raycaster.set(origin, outward.clone().negate());
      const hit = raycaster.intersectObjects(data.meshes, false)[0];
      if (hit) return { ...detail, point: hit.point.clone(), normal: hit.face.normal.clone().applyMatrix3(normalMatrix.getNormalMatrix(hit.object.matrixWorld)).normalize() };
    }
    return { ...detail, point: approximate, normal: new THREE.Vector3(0,0,1) };
  }
  function fitFocus(detail){
    const point = detail.point;
    const direction = detail.view ? new THREE.Vector3().fromArray(detail.view) : camera.position.clone().sub(point);
    if (direction.lengthSq() < .001) direction.set(0,.1,1);
    const radius = Math.max(resource.size.x,resource.size.y,resource.size.z) * (detail.radius ?? .13);
    const distance = THREE.MathUtils.clamp(radius / Math.tan(THREE.MathUtils.degToRad(camera.fov/2)) * Math.max(1, 1/camera.aspect) * 1.25, controls.minDistance * 1.1, homeDistance);
    fly(point, direction.normalize().multiplyScalar(distance).add(point));
  }
  function focus(detail) {
    if (!resource || preparing || !detail) return;
    selected = detail; motion.assemble(); motion.completeScan();
    root.dataset.view = 'detail';showHistory(detail);fitFocus(detail);
    root.dataset.focus = detail.id;
    root.querySelectorAll('[data-inspect-detail]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.inspectDetail === detail.id)));
  }
  function zoom(factor) {
    if (!resource || preparing) return;
    flight = null; clearDamping();
    const direction = camera.position.clone().sub(controls.target);
    direction.setLength(THREE.MathUtils.clamp(direction.length() * factor, controls.minDistance, controls.maxDistance));
    camera.position.copy(controls.target).add(direction); controls.update();
  }
  function navigateArtifact(direction){
    if(transfer){switchArtifact(direction===transfer.direction?transfer.toItem.id:transfer.fromItem.id);return;}
    const ids=[...sources.keys()],index=ids.indexOf(artifact.id);
    switchArtifact(ids[(index+direction+ids.length)%ids.length],direction);
  }
  /** Load (once) and sample an artifact; the open one keeps animating meanwhile. */
  function ensurePrepared(entry){
    const id=entry.artifact.id;
    if(cache.has(id))return Promise.resolve(cache.get(id));
    if(!preparations.has(id))preparations.set(id,(async()=>{
      entry.model??=await entry.loadModel?.();
      if(!entry.model)throw new Error('Model unavailable');
      return prepare(entry.model,entry.artifact);
    })().finally(()=>preparations.delete(id)));
    return preparations.get(id);
  }
  /** Upload textures and compile programs for a newly sampled artifact and its bridge, without the
   *  hidden-canvas full warmup that open() does: the current artifact stays on screen. */
  async function warmSwitch(data,bridge){
    const holder=new THREE.Group(),parts=[data.model,data.particles.points,data.hologram.group,bridge.points],visible=parts.map(part=>part.visible);
    for(const material of data.materials){
      for(const value of Object.values(material))if(value?.isTexture)renderer.initTexture(value);
      for(const uniform of Object.values(material.uniforms??{}))if(uniform.value?.isTexture)renderer.initTexture(uniform.value);
    }
    parts.forEach(part=>{part.visible=true;holder.add(part);});
    const target=renderer.getRenderTarget();
    renderer.setRenderTarget(pipeline.target);
    const compiled=renderer.compileAsync(holder,camera,scene);
    renderer.setRenderTarget(target);
    try{await compiled;}finally{parts.forEach((part,index)=>{holder.remove(part);part.visible=visible[index];});}
  }
  async function switchArtifact(id,direction=1){
    if(preparing||loading||isBlocked())return;
    if(transfer){
      if(id===transfer.fromItem.id)transfer.motion.retarget(0);
      if(id===transfer.toItem.id)transfer.motion.retarget(1);
      collectionState();return;
    }
    if(id===artifact.id||!sources.has(id))return;
    const key=`${artifact.id}>${id}`;
    if(!cache.has(id)||!journeys.has(key)){
      const ticket=generation,from=artifact.id,entry=sources.get(id);
      loading=id;root.dataset.loading=id;stage.setAttribute('aria-busy','true');
      find('.inspection-state').textContent=`正在载入${titleOf(entry.artifact)}…`;
      try{
        const to=await ensurePrepared(entry);
        if(ticket!==generation||!active||artifact.id!==from)return;
        if(!journeys.has(key)){
          const bridge=createInspectionTransfer(cache.get(from),to,renderer,reducedMotion);
          journeys.set(key,bridge);
          await warmSwitch(to,bridge);
        }
      }catch(error){
        console.error('Inspection model switch failed',error);
        if(ticket===generation)find('.inspection-state').textContent=`${titleOf(entry.artifact)}未能载入，请点击箭头重试`;
        return;
      }finally{
        if(ticket===generation){loading=null;delete root.dataset.loading;stage.setAttribute('aria-busy','false');}
      }
      if(ticket!==generation||!active||transfer||isBlocked()||artifact.id!==from)return;
    }
    const entry=sources.get(id),to=cache.get(id),bridge=journeys.get(key);
    if(!entry||!bridge)return;
    const fromFrame=motion.frame;
    transfer={from:resource,to,fromItem:artifact,toItem:entry.artifact,bridge,direction,motion:new InspectionTransfer(reducedMotion),
      fromMotion:{...motion},fromFrame,fromSelected:selected,fromView:root.dataset.view,fromReaderOpen:readerOpen,
      startPosition:camera.position.clone(),startTarget:controls.target.clone(),startHome:homeDistance,
      startSpherical:new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)),
      initialAlpha:resource.particles.uniforms.uAlpha.value,initialHologram:resource.particles.uniforms.uHologram.value};
    bridge.uniforms.uInitialSpread.value=fromFrame.spread;bridge.uniforms.uInitialScan.value=fromFrame.scan;
    bridge.uniforms.uTime.value=resource.particles.uniforms.uTime.value;
    bridge.points.visible=true;scene.add(bridge.points);addResource(to);
    resource.particles.points.visible=false;to.particles.points.visible=false;to.reveal.scan.value=1;to.reveal.value=0;to.model.visible=false;
    flight=null;clearDamping();controls.enabled=false;pointers.clear();
    reader(false);
    [...markers.children].forEach(marker=>{marker.hidden=true;});
    find('#inspection-title').textContent=`${titleOf(artifact)} → ${titleOf(entry.artifact)}`;
    root.dataset.switchFrom=artifact.id;root.dataset.switchTo=id;root.dataset.state='switching';
    setSwitching(true);
  }
  function finishTransfer(){
    const journey=transfer,arrived=journey.motion.target===1;
    scene.remove(journey.bridge.points);journey.bridge.points.visible=false;
    removeResource(journey.from);removeResource(journey.to);
    artifact=arrived?journey.toItem:journey.fromItem;resource=arrived?journey.to:journey.from;
    addResource(resource);transfer=null;selected=null;
    homeDistance=fitFor(resource,artifact);controls.minDistance=resource.size.length()*.12;controls.maxDistance=homeDistance*3;
    showDetails();
    if(arrived){motion.settle();reset(true);}
    else{
      Object.assign(motion,journey.fromMotion);selected=journey.fromSelected;
      camera.position.copy(journey.startPosition);controls.target.copy(journey.startTarget);controls.update();
      root.dataset.view=journey.fromView;root.dataset.focus=selected?.id??'';
      if(selected){
        if(journey.fromReaderOpen)showHistory(selected);
        root.querySelectorAll('[data-inspect-detail]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.inspectDetail===selected.id)));
      }
    }
    resource.reveal.value=motion.frame.reveal;resource.reveal.scan.value=motion.frame.scan;
    resource.model.visible=motion.frame.reveal>.0001&&motion.frame.scan>0;
    lastPhase='';root.dataset.switchProgress=arrived?'1.000':'0.000';setSwitching(false);
    if(handheld)releaseOthers();
    queueNeighborPrefetch();
  }
  /** Free every sampled artifact except the one on screen, with the bridges that touch it; a later
   *  switch back loads and samples it again. */
  function releaseOthers(){
    for(const [id,data] of cache){
      if(data===resource)continue;
      for(const [key,bridge] of journeys)if(key.split('>').includes(id)){bridge.dispose();journeys.delete(key);}
      removeResource(data);data.hologram.dispose();data.particles.dispose();data.materials.forEach(material=>material.dispose());
      cache.delete(id);
      const entry=sources.get(id);if(entry){entry.model=null;entry.unloadModel?.();}
    }
  }
  function updateTransfer(dt,time){
    const journey=transfer,frame=journey.motion.update(dt),p=frame.progress;
    const fromFit=fitFor(journey.from,journey.fromItem),toFit=fitFor(journey.to,journey.toItem);
    const start=journey.startSpherical;
    const view=journey.toItem.inspection?.initialView==='back'?[0,.09,-1]:[0,.09,1];
    const end=new THREE.Spherical().setFromVector3(new THREE.Vector3().fromArray(view));
    const spin=reducedMotion?(p>=.5?1:0):transferRange(p,.23,.77);
    const theta=start.theta+Math.atan2(Math.sin(end.theta-start.theta),Math.cos(end.theta-start.theta))*spin;
    const scale=Math.max(journey.bridge.uniforms.uScale.value,journey.bridge.uniforms.uToScale.value);
    const cloudFit=inspectionDistance([scale*1.5,scale*1.3,scale*.6],camera.fov,camera.aspect,1);
    const startRadius=start.radius*fromFit/journey.startHome;
    const outward=frame.disperse,inward=frame.gather;
    const far=Math.max(cloudFit,startRadius,toFit);
    const radius=reducedMotion?(p<.5?startRadius:toFit):THREE.MathUtils.lerp(THREE.MathUtils.lerp(startRadius,far,outward),toFit,inward);
    controls.target.copy(journey.startTarget).multiplyScalar(reducedMotion?(p<.5?1:0):1-transferRange(p,0,.38));
    camera.position.setFromSpherical(new THREE.Spherical(radius,THREE.MathUtils.lerp(start.phi,end.phi,spin),theta)).add(controls.target);
    camera.lookAt(controls.target);camera.updateMatrixWorld();
    journey.bridge.uniforms.uDisperse.value=frame.disperse;
    journey.bridge.uniforms.uGather.value=frame.gather;
    journey.bridge.uniforms.uAlong.value=frame.along;
    journey.bridge.uniforms.uTime.value=reducedMotion?0:time;
    journey.bridge.uniforms.uAlpha.value=reducedMotion?0:Math.max(frame.cloud,journey.initialAlpha*(1-transferRange(p,0,.12)));
    journey.bridge.uniforms.uPixelRatio.value=renderer.getPixelRatio();
    journey.bridge.uniforms.uHologram.value=THREE.MathUtils.lerp(journey.initialHologram,hologramEnabled?1:0,transferRange(p,0,.23));
    const complete={scan:1,scanning:false,rays:0,rain:0,sweep:.5,scatter:0};
    for(const [data,opacity,pose] of [[journey.from,frame.from,journey.fromFrame],[journey.to,frame.to,complete]]){
      data.reveal.value=(data===journey.from?journey.fromFrame.reveal:1)*opacity;data.reveal.scan.value=pose.scan;
      data.model.visible=data.reveal.value>.0001&&pose.scan>0;data.particles.points.visible=false;
      const field=data.hologram.update(dt,time,{enabled:hologramEnabled,focused:data===journey.from&&!!journey.fromSelected,
        frame:pose,camera,width:renderer.domElement.clientWidth,height:renderer.domElement.clientHeight,dpr:renderer.getPixelRatio(),opacity});
      data.reveal.hologram.value=field;data.reveal.time.value=reducedMotion?0:time;data.reveal.sweep.value=pose.sweep;
    }
    const stars=reducedMotion?0:Math.max(journey.fromFrame.scatter,frame.disperse)*(1-frame.gather);
    pipeline.setStrength(THREE.MathUtils.lerp(hologramEnabled?.65:0,.3,stars));
    pipeline.setSpectrum(stars);
    const returning=journey.motion.target===0;
    const phase=returning?({dispersing:'assembling',assembling:'dispersing',flowing:'flowing'})[frame.phase]:frame.phase;
    const destination=returning?journey.fromItem:journey.toItem;
    find('.inspection-state').textContent=`${phase==='flowing'?'星点散落':({dispersing:'形散为星',assembling:'星聚成器'})[phase]} · ${titleOf(destination)}`;
    const progress=find('.inspection-scan-progress');progress.hidden=false;
    const fraction=returning?1-p:p;progress.setAttribute('aria-valuenow',String(Math.round(fraction*100)));
    progress.firstElementChild.style.width=`${fraction*100}%`;root.style.setProperty('--transfer-progress',fraction.toFixed(4));
    root.dataset.switchProgress=p.toFixed(3);root.dataset.switchPhase=phase;root.dataset.programs=String(renderer.info.programs.length);
    if(frame.done)finishTransfer();
  }
  function close() {
    if (!active) return;
    clearTimeout(neighborTimer);neighborTimer=0;
    generation++; active = false; preparing = false; loading = null; delete root.dataset.loading; flight = null; pointers.clear();gesture.stop();clearMagneticPointer();handMotion.reset();cameraGesture.reset();tools(false);waterPanel.close();guide(false);
    if(transfer){scene.remove(transfer.bridge.points);removeResource(transfer.to);transfer=null;}
    setSwitching(false);
    controls.enabled = false; root.hidden = true; root.inert = false;
    renderer.toneMappingExposure = exposure;
    renderer.domElement.setAttribute('aria-label', canvasLabel);
    renderer.setViewport(0,0,renderer.domElement.clientWidth,renderer.domElement.clientHeight);
    onClose?.();
    if (lastFocus?.isConnected) lastFocus.focus({preventScroll:true});
  }
  on(root, 'click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled || isBlocked()) return;
    const action = button.dataset.inspectAction;
    if (action === 'close') { close(); return; }
    if (action === 'gesture-help' || action === 'gesture-help-close') { guide(action==='gesture-help'&&find('.inspection-gesture-guide').hidden,true); return; }
    if (action === 'gesture') {gesture.toggle();return;}
    if (preparing) return;
    if(action==='previous'||action==='next'){navigateArtifact(action==='previous'?-1:1);return;}
    if(action==='background'){tools(false);waterPanel.toggle();return;}
    if(transfer)return;
    if (action === 'tools') {tools(button.getAttribute('aria-expanded')!=='true');return;}
    if (action === 'reader-close') {motion.assemble();reset();return;}
    if(action==='detail-previous'||action==='detail-next'){
      const index=resource.anchors.findIndex(item=>item.id===selected?.id),step=action==='detail-previous'?-1:1;
      focus(resource.anchors[(index+step+resource.anchors.length)%resource.anchors.length]);return;
    }
    if (action === 'info') { tools(false);modalFocus = find('[data-inspect-action="tools"]'); onInfo?.(artifact); }
    if (action === 'particles') setParticles(!motion.target);
    if (action === 'hologram') {
      hologramEnabled=!hologramEnabled;root.dataset.hologram=String(hologramEnabled);
      button.setAttribute('aria-pressed',String(hologramEnabled));
    }
    if (action === 'reset') { tools(false);motion.assemble(); motion.completeScan(); reset(); }
    if (action === 'scan') { tools(false);reset(); motion.enter(); }
    if (action === 'zoom-in') zoom(.82);
    if (action === 'zoom-out') zoom(1/.82);
    if (button.dataset.inspectView) reset(false, button.dataset.inspectView);
    if (button.dataset.inspectDetail) focus(resource.anchors.find(item => item.id === button.dataset.inspectDetail));
  });
  // The mouse gets the same magnetic stars as the hand once the particles are spread.
  on(root, 'pointermove', event => {
    if (event.pointerType==='touch'||!stageRect||motion.scatter<=.85||!motion.target||readerOpen||preparing||transfer||isBlocked()||waterPanel.opened) { mouseMagnet.reset(); return; }
    const button=event.target.closest?.('button');
    if (button&&!button.dataset.inspectDetail) { mouseMagnet.reset(); return; }
    const x=event.clientX-stageRect.left,y=event.clientY-stageRect.top;
    if (x<0||y<0||x>stageRect.width||y>stageRect.height) { mouseMagnet.reset(); return; }
    mouseMagnet.feedScreen(x,y,performance.now());
  }, {passive:true});
  on(root, 'pointerleave', () => mouseMagnet.reset());
  on(stage, 'pointerdown', event => {
    for (const value of pointers.values()) value.moved = true;
    pointers.set(event.pointerId, {x:event.clientX,y:event.clientY,moved:pointers.size>0,time:performance.now()});
  });
  on(stage, 'pointermove', event => {
    const down = pointers.get(event.pointerId);
    if (down && Math.hypot(event.clientX-down.x,event.clientY-down.y)>5) down.moved=true;
  });
  on(stage, 'pointerup', event => {
    const down = pointers.get(event.pointerId); pointers.delete(event.pointerId);
    if (!down || down.moved || event.button !== 0 || preparing || transfer || isBlocked() || !resource || performance.now()-down.time > 750) return;
    const rect = stage.getBoundingClientRect();
    // Spread into stars: a click near a colour star picks it (same capture radius as the cursor).
    if (motion.scatter > .85 && motion.target) {
      const hit=pickMagneticTarget({x:event.clientX-rect.left,y:event.clientY-rect.top},starTargets,mouseMagnet.hover);
      if(hit)focus(resource.anchors.find(detail=>detail.id===hit.id));
      return;
    }
    if (motion.scatter > .25) return;
    pointer.set((event.clientX-rect.left)/rect.width*2-1, -(event.clientY-rect.top)/rect.height*2+1);
    raycaster.setFromCamera(pointer,camera);
    const hit=raycaster.intersectObjects(resource.meshes,false)[0];
    if (hit && hit.point.y<=inspectionScanHeight(resource.size.y,motion.frame.scan)) {
      const detail=nearestDetail(resource.anchors,hit.point);
      if(detail)focus({...detail,point:hit.point.clone()});
    }
  });
  on(stage, 'pointercancel', () => pointers.clear());
  on(document, 'keydown', event => {
    if (!active || isBlocked()) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); if(!find('.inspection-gesture-guide').hidden){guide(false,true);}else if(waterPanel.opened){waterPanel.close({focus:true});}else if(readerOpen){reset();}else if(!find('.inspection-tools').hidden)tools(false);else close(); return; }
    if (event.key === 'Tab') {
      const buttons=[...root.querySelectorAll('button,input,select,a[href],summary,[tabindex="0"]')].filter(el=>!el.disabled&&el.getClientRects().length&&!el.closest('[hidden],[inert]'));
      const first=buttons[0],last=buttons.at(-1);
      if (event.shiftKey && (document.activeElement===first || !root.contains(document.activeElement))) {event.preventDefault();last?.focus();}
      else if (!event.shiftKey && (document.activeElement===last || !root.contains(document.activeElement))) {event.preventDefault();first?.focus();}
    }
    if (document.activeElement !== stage || preparing || transfer) return;
    if (event.key==='+'||event.key==='=') {event.preventDefault();zoom(.85);}
    if (event.key==='-') {event.preventDefault();zoom(1/.85);}
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) {
      event.preventDefault();flight=null;clearDamping();
      const spherical=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      spherical.theta += event.key==='ArrowLeft'?.12:event.key==='ArrowRight'?-.12:0;
      spherical.phi=THREE.MathUtils.clamp(spherical.phi+(event.key==='ArrowUp'?-.12:event.key==='ArrowDown'?.12:0),.025,Math.PI-.025);
      camera.position.setFromSpherical(spherical).add(controls.target);controls.update();
    }
  }, {capture:true});
  on(document,'visibilitychange',()=>{if(document.hidden)gesture.stop();});
  on(window,'pagehide',()=>gesture.stop());
  async function prepare(source, item) {
    const model=source.clone(true), materials=new Map(), meshes=[];
    accelerateSurfaceMeshes(model);
    model.visible=true;
    model.traverse(mesh=>{
      if (!mesh.isMesh) return;
      mesh.material=(Array.isArray(mesh.material)?mesh.material:[mesh.material]).map(material=>{
        if (!materials.has(material)) {const copy=material.clone();copySurfaceArtwork(material,copy);materials.set(material,copy);}
        return materials.get(material);
      });
      if (mesh.material.length===1) mesh.material=mesh.material[0];
      mesh.castShadow=false;mesh.receiveShadow=false;meshes.push(mesh);
    });
    model.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(model),center=bounds.getCenter(new THREE.Vector3());
    model.position.sub(center);model.updateMatrixWorld(true);
    bounds.setFromObject(model);
    const size=bounds.getSize(new THREE.Vector3());
    const reveal=attachInspectionReveal(materials.values(),size);
    const particles=await createInspectionParticlesAsync(model,size,renderer);
    const hologram=createInspectionHologram(particles.points.geometry.attributes.position,size,reducedMotion);
    const data={model,meshes,bounds,size,reveal,particles,hologram,materials:[...materials.values()],anchors:[]};
    data.anchors=linkDetailStars(particles,(item.inspection?.details??[]).map(detail=>anchorFor({...detail,history:historyForDetail(detail.id)},data)),size);
    if(disposed){data.hologram.dispose();data.particles.dispose();data.materials.forEach(material=>material.dispose());return data;}
    cache.set(item.id,data);
    warmed=false;
    return data;
  }
  async function open(item, source) {
    const prepTimings=[],timed=(label,since)=>{prepTimings.push({label,ms:Math.round((performance.now()-since)*100)/100});};
    const ticket=++generation;
    lastFocus=document.activeElement;exposure=renderer.toneMappingExposure;
    renderer.toneMappingExposure=1.0;
    active=true;preparing=true;artifact=item;root.hidden=false;root.inert=false;wasBlocked=false;modalFocus=null;
    find('.inspection-preparing').hidden=false;lastPhase='';stageRect=null;selected=null;reader(false);handMotion.reset();clearMagneticPointer();gesture.stop();
    root.dataset.hologram=String(hologramEnabled);
    find('[data-inspect-action="hologram"]').setAttribute('aria-pressed',String(hologramEnabled));
    find('#inspection-title').textContent=titleOf(item);
    find('.inspection-back').focus({preventScroll:true});
    renderer.domElement.setAttribute('aria-label','独立鉴赏：使用交互区域环绕文物、缩放或点击细节');
    // Let the preparation curtain paint before first-time surface sampling / PMREM.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (ticket!==generation || !active) return false;
    if (!environment) {
      const started=performance.now();
      environment=createInspectionEnvironment(renderer);
      scene.environment=environment.texture;scene.environmentIntensity=.55;
      timed('environment',started);
    }
    if (resource)removeResource(resource);
    // Only the opened artifact is sampled now; the others load and gain their particle bridge on
    // the first switch to them (switchArtifact), and the neighbours are fetched ahead.
    const entry={...sources.get(item.id),artifact:item,model:source??sources.get(item.id)?.model};
    sources.set(item.id,entry);
    {
      const started=performance.now();
      await ensurePrepared(entry);
      timed(`sample:${item.id}`,started);
      if(ticket!==generation||!active)return false;
    }
    resource=cache.get(item.id);
    addResource(resource);
    resize();reset(true);
    showDetails();
    setSwitching(false);
    if (!warmed) {
      const started=performance.now();
      const shadowState={auto:renderer.shadowMap.autoUpdate,needs:renderer.shadowMap.needsUpdate};
      try {
        for(const data of cache.values()){
          data.model.visible=true;data.reveal.value=1;data.reveal.scan.value=1;
          data.particles.points.visible=true;data.hologram.group.visible=true;addResource(data);
        }
        for(const bridge of journeys.values()){bridge.points.visible=true;scene.add(bridge.points);}
        await warmupRenderResources(renderer,scene,camera,{target:pipeline.target,render:()=>pipeline.render(scene,camera,stageRect)});
        warmed=true;
        timed('gpu-warmup',started);
      } finally {
        renderer.shadowMap.autoUpdate=shadowState.auto;renderer.shadowMap.needsUpdate=shadowState.needs;
        for(const data of cache.values())if(data!==resource)removeResource(data);
        for(const bridge of journeys.values()){bridge.points.visible=false;scene.remove(bridge.points);}
      }
    }
    if (ticket!==generation || !active) return false;
    resource.reveal.value=1;resource.reveal.scan.value=0;resource.model.visible=false;
    preparing=false;find('.inspection-preparing').hidden=true;
    controls.enabled=!isBlocked();motion.enter();root.dataset.particles=String(resource.particles.count);
    if(import.meta.env.DEV&&new URLSearchParams(location.search).has('performance'))root.dataset.preparation=JSON.stringify(prepTimings);
    queueNeighborPrefetch();
    return true;
  }
  function update(dt,time) {
    if (!active) return;
    water.update(dt,renderer.domElement.clientWidth,renderer.domElement.clientHeight);
    const blocked = isBlocked();
    root.inert=blocked;controls.enabled=!preparing&&!blocked&&!transfer;
    if (wasBlocked && !blocked && modalFocus?.isConnected) { modalFocus.focus({preventScroll:true}); modalFocus=null; }
    wasBlocked=blocked;
    if (preparing || blocked || !resource){cameraGesture.reset();clearMagneticPointer();return;}
    if(transfer){cameraGesture.reset();clearMagneticPointer();updateTransfer(dt,time);return;}
    applyGestureCamera(dt);
    const frame=motion.update(dt);
    pipeline.setSpectrum(reducedMotion?0:frame.scatter);
    resource.reveal.value=frame.reveal;resource.reveal.scan.value=frame.scan;
    resource.model.visible=frame.reveal>.0001&&frame.scan>0;
    resource.particles.uniforms.uScatter.value=frame.spread;
    resource.particles.uniforms.uScan.value=frame.scan;
    resource.particles.uniforms.uTime.value=reducedMotion?0:time;
    resource.particles.uniforms.uPixelRatio.value=renderer.getPixelRatio();
    if (flight) {
      springVector(camera.position,flight.cameraVelocity,flight.position,dt);
      springVector(controls.target,flight.targetVelocity,flight.target,dt);
      if (camera.position.distanceToSquared(flight.position)<.000001&&controls.target.distanceToSquared(flight.target)<.000001) {
        camera.position.copy(flight.position);controls.target.copy(flight.target);flight=null;
      }
    }
    controls.update(dt);camera.updateMatrixWorld();
    const field=resource.hologram.update(dt,time,{enabled:hologramEnabled,focused:!!selected,frame,camera,
      width:renderer.domElement.clientWidth,height:renderer.domElement.clientHeight,dpr:renderer.getPixelRatio()});
    resource.reveal.hologram.value=field;resource.reveal.time.value=reducedMotion?0:time;
    resource.reveal.sweep.value=frame.sweep;
    pipeline.setStrength(THREE.MathUtils.lerp(field*(frame.scanning?1.05:.65),.3,reducedMotion?0:frame.scatter));
    resource.particles.uniforms.uHologram.value=field;
    resource.particles.uniforms.uAlpha.value=Math.max(frame.alpha,field*.025);
    resource.particles.points.visible=resource.particles.uniforms.uAlpha.value>.001||frame.scanning;
    if (frame.phase!==lastPhase) {
      find('.inspection-state').textContent=({model:'拖拽环绕 · 点击一处细节',particles:'点击亮星，阅读一段历史',dispersing:'形散为星',assembling:'微光重聚',scanning:'数字扫描 · 0%'})[frame.phase];
      root.dataset.state=frame.phase;lastPhase=frame.phase;
    }
    const percent=Math.round(frame.scan*100),progress=find('.inspection-scan-progress');
    progress.hidden=!frame.scanning;
    if(progress.getAttribute('aria-valuenow')!==String(percent)) {
      progress.setAttribute('aria-valuenow',String(percent));progress.firstElementChild.style.width=`${percent}%`;
      if(frame.phase==='scanning')find('.inspection-state').textContent=`数字扫描 · ${percent}%`;
    }
    const particleButton=find('[data-inspect-action="particles"]');
    const particleLabel=motion.target?'凝聚文物':'展开星点';
    if (particleButton.textContent!==particleLabel) particleButton.textContent=particleLabel;
    particleButton.setAttribute('aria-pressed',String(!!motion.target));
    const particleView=frame.scatter>.85;
    starTargets.length=0;
    resource.anchors.forEach((detail,index)=>{
      const marker=markers.children[index];
      const point=particleView?detailParticlePosition(detail,resource.particles,reducedMotion?0:time,frame.spread):detail.point.clone();
      const projected=point.project(camera);
      const front=detail.normal.dot(camera.position.clone().sub(detail.point))>0;
      marker.hidden=readerOpen||frame.scanning||(!particleView&&(frame.scatter>.15||!front))||Math.abs(projected.x)>.87||Math.abs(projected.y)>.84||projected.z<-1||projected.z>1;
      if (!marker.hidden) {
        marker.dataset.mode=particleView?'star':'surface';marker.dataset.align=projected.x>.18?'left':'right';
        marker.style.left=`${(projected.x*.5+.5)*100}%`;marker.style.top=`${(-projected.y*.5+.5)*100}%`;
        if(particleView)starTargets.push({id:detail.id,x:(projected.x*.5+.5)*stageRect.width,y:(-projected.y*.5+.5)*stageRect.height,slot:index,color:detail.starColor});
      }
    });
    // Hand or mouse cursor → magnetic field (shader) → liquid-glass lens (compositor).
    const now=performance.now(),fieldReady=particleView&&!!motion.target&&!readerOpen&&!frame.scanning&&!waterPanel.opened;
    const handPointer=fingertip.update(now,dt,stageRect.width,stageRect.height,starTargets,fieldReady&&gesture.state==='on');
    const mousePointer=mouseMagnet.update(now,dt,stageRect.width,stageRect.height,starTargets,fieldReady&&!(gesture.state==='on'&&Number(root.dataset.handCount)>0));
    const contact=handPointer.visible?handPointer:mousePointer,magnet=magneticField.update(contact,starTargets,dt,fieldReady),fieldUniforms=resource.particles.uniforms;
    fieldUniforms.uFieldPosition.value.set(magnet.x,magnet.y);fieldUniforms.uFieldViewport.value.set(stageRect.width,stageRect.height);
    fieldUniforms.uFieldStrength.value=magnet.strength;fieldUniforms.uFieldRadius.value=magnet.radius;fieldUniforms.uFieldCaptured.value=magnet.captured;
    magnet.offsets.forEach((offset,slot)=>fieldUniforms.uFieldStarOffsets.value[slot].set(offset.x,offset.y));
    const glass=glassCursor.update(contact,dt,time);
    pipeline.setGlassCursor(glass,stageRect);
    cursor.hidden=!contact.visible;
    if(contact.visible){
      cursor.style.setProperty('--glass-radius',`${glass.radius}px`);cursor.style.setProperty('--glass-stretch',glass.stretch);
      cursor.style.setProperty('--glass-squash',1/glass.stretch);cursor.style.setProperty('--glass-angle',`${-glass.angle}rad`);
      cursor.dataset.pressed=String(!!contact.pressed);
      cursor.style.transform=`translate3d(${stageRect.left+contact.x-58}px,${stageRect.top+contact.y-58}px,0)`;
      cursor.style.setProperty('--contact',contact.progress);cursor.style.setProperty('--capture-color',contact.color);
      cursor.dataset.touching=String(!!contact.hover);cursor.dataset.source=contact.source;cursor.dataset.tracking=String(contact.tracking!==false);
      cursor.querySelector('em').textContent=contact.tracking===false?'短暂遮挡':contact.hover?(contact.source==='hand'?'捏合查看':'点击查看'):'';
    }
    if(root.dataset.fieldActive!==String(!!contact.visible))root.dataset.fieldActive=String(!!contact.visible);
    if(root.dataset.fieldTarget!==(contact.hover??''))root.dataset.fieldTarget=contact.hover??'';
    // The HTML stars follow the same offsets as the GPU stars.
    for(const target of starTargets){
      const offset=magnet.offsets[target.slot],marker=markers.children[target.slot];
      marker.style.left=`${(target.x+offset.x)/stageRect.width*100}%`;marker.style.top=`${(target.y+offset.y)/stageRect.height*100}%`;
    }
    for(const marker of markers.children){const hovered=contact.hover===marker.dataset.inspectDetail;if(marker.dataset.handHover!==String(hovered))marker.dataset.handHover=String(hovered);}
    if(contact.activate){feedback.notify('detail','已打开细节 · 张掌返回');focus(resource.anchors.find(detail=>detail.id===contact.activate));}
    telemetryTime+=dt;
    if (telemetryTime>.1) {
      telemetryTime=0;root.dataset.scatter=motion.scatter.toFixed(3);
      root.dataset.particleRotation=((reducedMotion?0:time)*PARTICLE_SPIN_SPEED).toFixed(3);
      root.dataset.scan=frame.scan.toFixed(3);
      root.dataset.lasers=frame.rays.toFixed(3);root.dataset.rain=frame.rain.toFixed(3);
      root.dataset.programs=String(renderer.info.programs.length);
      root.dataset.lightField=field.toFixed(3);
      root.dataset.camera=camera.position.toArray().map(v=>v.toFixed(3)).join(',');
      root.dataset.target=controls.target.toArray().map(v=>v.toFixed(3)).join(',');
    }
  }
  function render() {
    // Async HDR warmup may have yielded with its target still bound. The live
    // preparing frame and shared glass capture always belong to the screen.
    renderer.setRenderTarget(null);
    const width=renderer.domElement.clientWidth,height=renderer.domElement.clientHeight;
    renderer.setViewport(0,0,width,height);
    if (preparing || !resource || !stageRect) {renderer.setClearColor(0x030405);renderer.clear();return;}
    pipeline.render(scene,camera,stageRect);
  }
  return {
    get active(){return active;},open,close,update,render,
    dispose(){
      disposed=true;
      close();events.abort();waterPanel.dispose();observer.disconnect();controls.dispose();root.remove();if(!sharedEnvironment)environment?.dispose();pipeline.dispose();water.dispose();
      journeys.forEach(bridge=>bridge.dispose());journeys.clear();
      for(const data of cache.values()){data.hologram.dispose();data.particles.dispose();data.materials.forEach(material=>material.dispose());}
      cache.clear();
    },
  };
}
