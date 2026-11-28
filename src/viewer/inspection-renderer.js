import * as THREE from 'three';
import { glassFragmentDeclarations } from './gesture/liquid-glass-pointer.js';

/** Extend the rendered field while preserving every pixel in the interaction stage. */
export function inspectionFrameCamera(viewCamera,stage,frame,output=new THREE.PerspectiveCamera()) {
  if(viewCamera.matrixWorldAutoUpdate)viewCamera.updateMatrixWorld();
  output.matrixAutoUpdate=false;output.matrixWorldAutoUpdate=false;
  output.matrixWorld.copy(viewCamera.matrixWorld);output.matrixWorldInverse.copy(viewCamera.matrixWorldInverse);
  output.layers.mask=viewCamera.layers.mask;
  output.near=viewCamera.near;output.far=viewCamera.far;output.coordinateSystem=viewCamera.coordinateSystem;
  output.projectionMatrix.copy(viewCamera.projectionMatrix);
  const sx=stage.width/frame.width,sy=stage.height/frame.height;
  const ox=(2*(stage.left-frame.left)+stage.width)/frame.width-1;
  const oy=1-(2*(stage.top-frame.top)+stage.height)/frame.height;
  const e=output.projectionMatrix.elements;
  for(let column=0;column<4;column++){
    const i=column*4;e[i]=sx*e[i]+ox*e[i+3];e[i+1]=sy*e[i+1]+oy*e[i+3];
  }
  output.projectionMatrixInverse.copy(output.projectionMatrix).invert();
  return output;
}

/** One model draw, quarter-size glow passes, then ACES/sRGB output. */
export function createInspectionRenderer(renderer) {
  const type=renderer.extensions.has('EXT_color_buffer_float')?THREE.HalfFloatType:THREE.UnsignedByteType;
  const color=new THREE.WebGLRenderTarget(1,1,{type,depthBuffer:true});
  const glowA=new THREE.WebGLRenderTarget(1,1,{type,depthBuffer:false});
  const glowB=new THREE.WebGLRenderTarget(1,1,{type,depthBuffer:false});
  const vertexShader='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const pass=new THREE.Scene(),camera=new THREE.Camera(),geometry=new THREE.PlaneGeometry(2,2);
  const quad=new THREE.Mesh(geometry);quad.frustumCulled=false;pass.add(quad);
  const frameCamera=new THREE.PerspectiveCamera();
  const sourceScale={value:new THREE.Vector2(1,1)};
  const material=(uniforms,fragmentShader,toneMapped=false)=>new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false,toneMapped});
  const extract=material({uSource:{value:color.texture},uSpectrum:{value:0},uSourceScale:sourceScale},`varying vec2 vUv;uniform sampler2D uSource;uniform float uSpectrum;uniform vec2 uSourceScale;
    void main(){vec3 c=texture2D(uSource,vUv*uSourceScale).rgb;float brightness=max(c.r,max(c.g,c.b));
      // Scan light is now vermilion/gold like the lacquer, so it is picked by HDR heat, not hue.
      float hot=smoothstep(.9,1.7,brightness);
      gl_FragColor=vec4(c*smoothstep(.3,.85,brightness)*mix(hot,1.,uSpectrum),1.);}`);
  const blur=material({uSource:{value:glowA.texture},uStep:{value:new THREE.Vector2()}},`varying vec2 vUv;uniform sampler2D uSource;uniform vec2 uStep;
    void main(){vec3 c=texture2D(uSource,vUv).rgb*.227027;
      c+=(texture2D(uSource,vUv+uStep).rgb+texture2D(uSource,vUv-uStep).rgb)*.194595;
      c+=(texture2D(uSource,vUv+uStep*2.).rgb+texture2D(uSource,vUv-uStep*2.).rgb)*.121622;
      c+=(texture2D(uSource,vUv+uStep*3.).rgb+texture2D(uSource,vUv-uStep*3.).rgb)*.054054;
      c+=(texture2D(uSource,vUv+uStep*4.).rgb+texture2D(uSource,vUv-uStep*4.).rgb)*.016216;
      gl_FragColor=vec4(c,1.);}`);
  // The liquid-glass cursor (gesture/liquid-glass-pointer.js) refracts these same targets: no extra pass.
  const composite=material({uSource:{value:color.texture},uGlow:{value:glowA.texture},uStrength:{value:1},uSourceScale:sourceScale,
    uGlassCenter:{value:new THREE.Vector2(-1e3,-1e3)},uGlassViewport:{value:new THREE.Vector2(1,1)},uGlassTint:{value:new THREE.Color('#ffffff')},
    uGlassStrength:{value:0},uGlassRadius:{value:44},uGlassStretch:{value:1},uGlassAngle:{value:0},uGlassTime:{value:0},uGlassCapture:{value:0},uGlassContact:{value:0}},
  `varying vec2 vUv;uniform sampler2D uSource,uGlow;uniform float uStrength;uniform vec2 uSourceScale;
    ${glassFragmentDeclarations}
    void main(){vec3 c=texture2D(uSource,vUv*uSourceScale).rgb+texture2D(uGlow,vUv).rgb*uStrength;
      c=applyLiquidGlass(c,vUv);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,true);
  let width=1,height=1;
  function draw(target,shader){renderer.setRenderTarget(target);quad.material=shader;renderer.render(pass,camera);}
  return {
    target:color,
    resize(cssWidth,cssHeight){
      const ratio=Math.min(renderer.getPixelRatio(),1.5);
      const w=Math.max(1,Math.round(cssWidth*ratio)),h=Math.max(1,Math.round(cssHeight*ratio));
      // Reserve the largest frame; reader transitions never resize the scene texture.
      if(w>width||h>height){
        width=Math.max(width,w);height=Math.max(height,h);color.setSize(width,height);glowA.setSize(Math.max(1,Math.round(width/4)),Math.max(1,Math.round(height/4)));glowB.setSize(glowA.width,glowA.height);
      }
      // Draw into an active sub-rectangle; cropping it at output preserves round point sprites.
      color.viewport.set(0,0,w,h);sourceScale.value.set(w/width,h/height);
    },
    /** state from LiquidGlassCursor (stage pixels), rect the stage's client rect; null hides the lens. */
    setGlassCursor(state,rect){
      const uniforms=composite.uniforms,canvas=renderer.domElement,bounds=canvas.getBoundingClientRect();
      uniforms.uGlassViewport.value.set(Math.max(1,canvas.clientWidth),Math.max(1,canvas.clientHeight));
      uniforms.uGlassStrength.value=state?.strength??0;
      if(!state?.strength)return;
      uniforms.uGlassCenter.value.set(rect.left+state.x-bounds.left,canvas.clientHeight-(rect.top+state.y-bounds.top));
      uniforms.uGlassRadius.value=state.radius;uniforms.uGlassStretch.value=state.stretch;uniforms.uGlassAngle.value=state.angle;
      uniforms.uGlassTime.value=state.time;uniforms.uGlassCapture.value=state.capture;uniforms.uGlassContact.value=state.contact;
      uniforms.uGlassTint.value.set(state.color);
    },
    setStrength(value){composite.uniforms.uStrength.value=value;},
    setSpectrum(value){extract.uniforms.uSpectrum.value=value;},
    render(scene,viewCamera,rect){
      const canvas=renderer.domElement,canvasRect=canvas.getBoundingClientRect();
      const frame={left:canvasRect.left,top:canvasRect.top,width:canvas.clientWidth,height:canvas.clientHeight};
      inspectionFrameCamera(viewCamera,rect,frame,frameCamera);
      renderer.setRenderTarget(color);renderer.render(scene,frameCamera);
      draw(glowA,extract);
      blur.uniforms.uSource.value=glowA.texture;blur.uniforms.uStep.value.set(1.8/glowA.width,0);draw(glowB,blur);
      blur.uniforms.uSource.value=glowB.texture;blur.uniforms.uStep.value.set(0,1.8/glowA.height);draw(glowA,blur);
      renderer.setRenderTarget(null);
      renderer.setViewport(0,0,canvas.clientWidth,canvas.clientHeight);renderer.setClearColor(0x030405);renderer.clear();
      quad.material=composite;renderer.render(pass,camera);
      renderer.setViewport(0,0,canvas.clientWidth,canvas.clientHeight);
    },
    dispose(){color.dispose();glowA.dispose();glowB.dispose();geometry.dispose();extract.dispose();blur.dispose();composite.dispose();},
  };
}
