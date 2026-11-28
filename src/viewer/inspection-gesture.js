import { HandFrameTracker, GestureIntentLatch } from './gesture/interaction.js';

/**
 * Camera access is opt-in, frames stay in a local worker, only one frame is in flight.
 * Ported from the 2026-11-08 handoff (gesture-20261108-r16): two hands, spatial hand tracking,
 * and a command latch that the inspector can veto (onIntent returning false defers it).
 * While isPaused() (switching, reading the guide, a dialog) inference stops but the video stays
 * on; the latch keeps what it has consumed, so a held fist cannot skip several artifacts.
 */
export function createInspectionGesture({isPaused=()=>false,onIntent,onState,onTracking,onVideo,mediaDevices=globalThis.navigator?.mediaDevices,createWorker=()=>new Worker('/gesture/recognizer-worker-v3.js'),createVideo=()=>document.createElement('video'),capture=globalThis.createImageBitmap}){
  let worker=null,stream=null,video=null,timer=null,permissionTimer=null,cancelReady=null,generation=0,state='off',busy=false,lastVideo=-1,lastSent=0;
  let paused=false,resumeAfter=0,inferenceMs=40;
  const latch=new GestureIntentLatch(),hands=new HandFrameTracker();
  const notify=(next,message)=>{state=next;onState?.(next,message);};
  function stop(message='手势已关闭'){
    generation++;clearInterval(timer);clearTimeout(permissionTimer);timer=null;cancelReady?.();cancelReady=null;worker?.terminate();worker=null;
    stream?.getTracks().forEach(track=>track.stop());stream=null;
    if(video){video.pause();video.srcObject=null;onVideo?.(null);video.remove?.();video=null;}
    busy=false;lastVideo=-1;lastSent=0;paused=false;resumeAfter=0;inferenceMs=40;latch.reset();hands.reset();
    onTracking?.({tracked:false,tip:null});notify('off',message);
  }
  const fail=(message)=>{stop();notify('error',message);};
  async function start(){
    if(state==='starting'||state==='on')return;
    const ticket=++generation;
    notify('starting','请在浏览器提示中允许摄像头 · 画面仅在本机处理');
    permissionTimer=setTimeout(()=>{if(ticket===generation&&state==='starting')notify('starting','仍在等待摄像头权限 · 请检查地址栏的相机图标，或用 Chrome/Edge 打开');},8000);
    try{
      if(!mediaDevices?.getUserMedia||!capture)throw new Error('unsupported');
      // Call directly from the user's click; never request audio or auto-start on entry.
      const incoming=await mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}},audio:false});
      if(ticket!==generation){incoming.getTracks().forEach(track=>track.stop());return;}
      clearTimeout(permissionTimer);notify('starting','摄像头已开启 · 正在下载手势识别资源，请稍候');
      stream=incoming;video=createVideo();video.muted=true;video.playsInline=true;video.srcObject=stream;
      onVideo?.(video);
      stream.getVideoTracks()[0]?.addEventListener?.('ended',()=>{if(ticket===generation)stop('摄像头已断开');},{once:true});
      await video.play();
      if(ticket!==generation)return;
      worker=createWorker();
      const ready=await new Promise((resolve,reject)=>{
        const timeout=setTimeout(()=>reject(new Error('model-timeout')),90000);
        cancelReady=()=>{clearTimeout(timeout);resolve(false);};
        worker.onerror=()=>{clearTimeout(timeout);reject(new Error('worker'));if(state==='on')fail('识别暂不可用，仍可使用粒子按钮');};
        worker.onmessage=({data})=>{
          if(ticket!==generation)return;
          if(data.type==='ready'){clearTimeout(timeout);cancelReady=null;resolve(true);}
          if(data.type==='error'){clearTimeout(timeout);reject(new Error('model'));if(state==='on')fail('识别暂不可用，仍可使用粒子按钮');}
          if(data.type==='result'){
            busy=false;
            if(isPaused()||data.timestamp<resumeAfter)return;
            inferenceMs=inferenceMs*.8+Math.max(1,performance.now()-data.timestamp)*.2;
            // The inspector answers each frame with its policy (e.g. a star is being picked: no switching).
            const frame=hands.update(data),policy=onTracking?.(frame)??{};
            const action=latch.update(frame.name,frame.score,data.timestamp,frame,policy);
            if(action&&onIntent?.(action)===false)latch.defer(data.timestamp);
          }
        };
        worker.postMessage({type:'init'});
      });
      if(!ready||ticket!==generation)return;
      notify('on','单手捏合选点 · 双手张掌旋转 · 双手捏合缩放');
      timer=setInterval(async()=>{
        const now=performance.now();
        if(isPaused()){
          if(!paused){paused=true;latch.suspend();hands.reset();onTracking?.({tracked:false,hands:[],paused:true});}
          return;
        }
        if(paused){paused=false;resumeAfter=now;latch.suspend();hands.reset();lastSent=0;}
        if(busy||!video||video.readyState<2||video.currentTime===lastVideo)return;
        // Pace to the measured inference time: no queue builds up on a slow machine.
        if(now-lastSent<Math.max(50,Math.min(150,inferenceMs*1.25)))return;
        busy=true;lastVideo=video.currentTime;lastSent=now;
        try{
          const frame=await capture(video,{resizeWidth:640,resizeHeight:Math.max(1,Math.round(640*(video.videoHeight||480)/(video.videoWidth||640))),resizeQuality:'low'});
          if(ticket!==generation||isPaused()){frame.close();busy=false;return;}
          worker.postMessage({type:'frame',frame,timestamp:now},[frame]);
        }catch{busy=false;if(ticket===generation)fail('无法读取摄像头画面，仍可使用粒子按钮');}
      },16);
    }catch(error){
      if(ticket!==generation)return;
      const message=error.name==='NotAllowedError'?'摄像头权限未获允许 · 请在地址栏的网站权限中允许摄像头，再点“重试手势”'
        :error.name==='NotFoundError'?'未检测到摄像头 · 请连接摄像头后重试，也可继续使用粒子按钮'
        :error.name==='NotReadableError'?'摄像头可能被其他应用占用 · 关闭其他视频或拍照程序后重试'
        :error.message==='unsupported'?'当前浏览器不支持摄像头手势 · 请用最新版 Chrome/Edge 打开 HTTPS 网页'
        :error.message==='model-timeout'?'手势模型下载超时 · 请检查网络后点“重试手势”':'手势暂不可用 · 可继续使用粒子按钮';
      fail(message);
    }
  }
  return {start,stop,get state(){return state;},toggle(){return state==='on'||state==='starting'?stop():start();}};
}
