import './glass.css';
import * as THREE from 'three';
import {createLiquidGlassPass} from './ui/yun-glass/liquidGlassPass.js';
import {applyLiquidOreGlassSettings} from './ui/yun-glass/liquidOreSource.js';

// DOM text stays sharp. All lenses share the museum renderer and its frame clock.
export function installGlass(){
  // The gallery has bright linear lights; keep their RGB fringe restrained.
  applyLiquidOreGlassSettings({chromatic:.03});
  let pass,renderer,width=0,height=0;
  const buffer=new THREE.Vector2();
  const frameTexture=new THREE.FramebufferTexture(1,1);
  frameTexture.minFilter=frameTexture.magFilter=THREE.LinearFilter;
  const pilot=new URLSearchParams(location.search).has('glass-pilot');
  const register=root=>{
    const nodes=[...(root.matches?.('.glass-surface')?[root]:[]),...root.querySelectorAll?.('.glass-surface')||[]];
    for(const node of nodes){
      if(!(node instanceof HTMLElement)||node.querySelector(':scope > .glass-optical-canvas'))continue;
      node.dataset.yunGlass='surface';
      const canvas=document.createElement('canvas');canvas.className='glass-optical-canvas';canvas.setAttribute('aria-hidden','true');
      const finish=document.createElement('i');finish.className='glass-finish';finish.setAttribute('aria-hidden','true');
      node.prepend(canvas,finish);
    }
  };
  const observer=new MutationObserver(changes=>{
    for(const change of changes){
      if(change.type==='childList'){
        if(change.target.matches?.('.glass-surface'))register(change.target);
        for(const node of change.addedNodes)if(node.nodeType===1)register(node);
      }else if(change.type==='attributes')register(change.target);
    }
  });
  observer.observe(document.querySelector('#app'),{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
  register(document.querySelector('#app'));
  return {
    attach(viewRenderer){
      renderer=viewRenderer;
      const modal=document.querySelector('.modal-scrim');
      pass=createLiquidGlassPass(renderer,{
        sceneTexture:frameTexture,domOnly:true,
        // Only the foreground dialog participates while it opens, scrolls or
        // closes. Background control lenses must not be baked into its copy.
        accept:node=>pilot?node.matches('.zone-navigation'):!modal||modal.hidden||modal.contains(node),invalidate:()=>{},
        readNight:()=>document.documentElement.dataset.glassTheme==='day'?0:1,
      });
    },
    async warmup(renderFrame){
      // Allocate the navigation copies while the existing loading curtain is
      // still visible, instead of paying for their first draw on the entry click.
      const layer=document.querySelector('.museum-ui');
      const waiting=layer.classList.contains('not-entered');
      try{
        layer.classList.remove('not-entered');
        await new Promise(resolve=>requestAnimationFrame(resolve));
        renderFrame();this.render(0);
      }finally{layer.classList.toggle('not-entered',waiting);}
    },
    render(dt){
      if(!pass||renderer.getRenderTarget()!==null)return;
      renderer.getDrawingBufferSize(buffer);
      if(buffer.x!==width||buffer.y!==height){
        width=buffer.x;height=buffer.y;pass.resize(width,height);
        frameTexture.dispose();frameTexture.image={width,height};frameTexture.needsUpdate=true;
      }
      const enabled=document.documentElement.dataset.glassOptics!=='off';
      if(!pass.prepare(dt,enabled))return;
      // Capture the already tone-mapped museum frame on the GPU. Both gallery
      // and inspection keep their original ACES/sRGB pipeline, with no second
      // model draw, CPU readback, or double color conversion in the glass pass.
      // r184's copy helper can retain the last sampler's active unit when the
      // source is already bound on unit 0. Select it through Three's state cache.
      renderer.state.activeTexture(renderer.getContext().TEXTURE0);
      renderer.copyFramebufferToTexture(frameTexture);
      pass.present();
    },
    dispose(){observer.disconnect();pass?.dispose();frameTexture.dispose();},
  };
}

const presence=new WeakMap();
/** Animate both directions; a closing panel stays painted but becomes inert immediately. */
export function setSurfaceVisible(element,visible,{distance=12,scale=.985,duration=300}={}){
  const old=presence.get(element);if(old?.visible===visible)return;
  if(!old&&element.hidden===!visible)return;
  const style=old?getComputedStyle(element):null;
  const initial={opacity:style?Number(style.opacity):visible?0:1,
    translate:style?.translate??(visible?`0 ${distance}px`:'0 0'),scale:style?.scale??(visible?String(scale):'1')};
  old?.animation.cancel();
  element.hidden=false;element.inert=!visible;element.setAttribute('aria-hidden',String(!visible));
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){element.hidden=!visible;presence.delete(element);return;}
  const animation=element.animate([initial,visible?{opacity:1,translate:'0 0',scale:'1'}:{opacity:0,translate:`0 ${distance*.65}px`,scale:String(scale)}],
  {duration:visible?duration:duration*.75,easing:'cubic-bezier(.2,.75,.2,1)',fill:'both'});
  const state={visible,animation};presence.set(element,state);
  animation.onfinish=()=>{if(presence.get(element)!==state)return;element.hidden=!visible;animation.cancel();presence.delete(element);};
}
