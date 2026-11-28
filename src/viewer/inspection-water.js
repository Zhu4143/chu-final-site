import * as THREE from 'three';
import {normalizeWaterSettings,WATER_DEFAULTS} from './inspection-water-settings.js';

/** Full-frame water beneath the artifact, particles and the existing glass UI. */
export function createInspectionWater({reducedMotion=false,settings:initialSettings}={}){
  let settings=normalizeWaterSettings(initialSettings);
  const uniforms={uTime:{value:0},uColorTime:{value:0},uAspect:{value:1}};
  for(const key of ['deepA','deepB','jadeA','jadeB','highlight'])uniforms[key]={value:new THREE.Color(settings[key])};
  for(const key of Object.keys(WATER_DEFAULTS).filter(key=>typeof WATER_DEFAULTS[key]==='number'))uniforms[key]={value:settings[key]};
  const geometry=new THREE.PlaneGeometry(2,2);
  const material=new THREE.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:`varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    // Work in linear light; the existing inspection composite handles ACES and sRGB once.
    fragmentShader:`
      varying vec2 vUv;
      uniform float uTime,uColorTime,uAspect;
      uniform vec3 deepA,deepB,jadeA,jadeB,highlight;
      uniform float brightness,saturation,contrast,cycleAmount,scale,distortion,direction,ribbon,sharpness,ripples,vignette;
      float hash21(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 cell=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash21(cell),hash21(cell+vec2(1.,0.)),f.x),
          mix(hash21(cell+vec2(0.,1.)),hash21(cell+vec2(1.,1.)),f.x),f.y);
      }
      float current(vec2 p){
        float value=0.,weight=.57;
        mat2 turn=mat2(.8,-.6,.6,.8);
        for(int i=0;i<3;i++){
          value+=noise(p)*weight;
          p=turn*p*2.03+vec2(7.1,3.7);weight*=.48;
        }
        return value;
      }
      void main(){
        vec2 uv=vUv-.5;
        float angle=radians(direction);
        vec2 p=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*(uv*vec2(uAspect,1.))*3.2*scale;
        float t=uTime*.065;
        vec2 drift=vec2(t*.32,-t*.24);
        vec2 flow=vec2(current(p*.76+drift),current(p*.76+vec2(4.8,1.7)-drift*.8));
        vec2 water=p+2.5*distortion*(flow-.5);
        float depth=current(water*.85+vec2(-t*.14,t*.18));
        float stream=sin(water.x*2.3+water.y*1.15+depth*6.3-t*.9);
        float streak=pow(max(0.,1.-abs(stream)),7.*sharpness);
        float ripple=pow(max(0.,1.-abs(sin(water.y*3.1-water.x*.6+depth*3.8+t*.55))),11.*sharpness);
        float season=(.5+.5*sin(uColorTime*.042))*cycleAmount;
        vec3 deep=mix(deepA,deepB,season);
        vec3 jade=mix(jadeA,jadeB,season);
        vec3 color=mix(deep,jade,smoothstep(.12,.83,depth));
        color+=highlight*streak*(.3+.7*depth)*ribbon;
        color+=highlight*vec3(.43,.45,.62)*ripple*.55*ripples;
        color=max(vec3(0.),(color-.035)*contrast+.035);
        color=mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,saturation)*brightness;
        float edge=smoothstep(.15,1.05,length(uv*vec2(.78,1.)));
        color*=1.-edge*vignette;
        gl_FragColor=vec4(max(color,vec3(0.)),1.);
      }`,
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Slow lacquer flow background';mesh.renderOrder=-10000;mesh.frustumCulled=false;
  return {
    mesh,
    get settings(){return {...settings};},
    setSettings(patch){
      settings=normalizeWaterSettings(patch,settings);
      for(const [key,value] of Object.entries(settings)){
        if(uniforms[key]?.value?.isColor)uniforms[key].value.set(value);
        else if(uniforms[key])uniforms[key].value=value;
      }
      return {...settings};
    },
    update(dt,width,height){
      if(!reducedMotion&&!settings.paused&&Number.isFinite(dt)){
        const step=THREE.MathUtils.clamp(dt,0,.1);
        uniforms.uTime.value+=step*settings.speed;
        uniforms.uColorTime.value+=step*settings.cycleSpeed;
      }
      if(width>0&&height>0)uniforms.uAspect.value=width/height;
    },
    dispose(){geometry.dispose();material.dispose();},
  };
}
