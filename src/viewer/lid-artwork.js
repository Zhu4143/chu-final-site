import * as THREE from 'three';

const states=new WeakMap();
const smooth=(a,b,v)=>{const t=THREE.MathUtils.clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};

/** Paint follows the supplied lid's actual triangles. No overlay mesh or new artifact geometry. */
export async function applyLidArtwork(model,config,manager){
  if(!config)return;
  const texture=await new THREE.TextureLoader(manager).loadAsync(config.url);
  texture.colorSpace=THREE.SRGBColorSpace;texture.flipY=false;texture.anisotropy=8;
  const seen=new Set();
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
      if(seen.has(material))continue;seen.add(material);
      states.set(material,{config,texture});material.lidArtworkMap=texture;
      const previous=material.onBeforeCompile,key=material.customProgramCacheKey;
      material.onBeforeCompile=function(shader){previous.call(this,shader);injectLidArtwork(this,shader);};
      material.customProgramCacheKey=function(){return `${key.call(this)}:lid-artwork-v1`;};material.needsUpdate=true;
    }
  });
}

export function copyLidArtwork(source,copy){
  const state=states.get(source);if(!state)return;
  states.set(copy,state);copy.lidArtworkMap=state.texture;
}

export function injectLidArtwork(material,shader){
  const state=states.get(material);if(!state)return;
  const {config,texture}=state;
  shader.uniforms.uLidArtwork={value:texture};
  shader.uniforms.uLidCircle={value:new THREE.Vector4(...config.center,...config.radius)};
  shader.uniforms.uLidHeight={value:new THREE.Vector2(...config.height)};
  shader.vertexShader=`varying vec3 vLidPosition,vLidNormal;\n${shader.vertexShader}`;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLidPosition=position;vLidNormal=normal;');
  shader.fragmentShader=`varying vec3 vLidPosition,vLidNormal;
    uniform sampler2D uLidArtwork;uniform vec4 uLidCircle;uniform vec2 uLidHeight;
    ${shader.fragmentShader}`;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec2 lidPoint=(vLidPosition.xy-uLidCircle.xy)/uLidCircle.zw;
    float lidRadius=length(lidPoint);
    float lidCoverage=(1.-smoothstep(.97,1.02,lidRadius))*smoothstep(uLidHeight.x,uLidHeight.y,-vLidPosition.z)*smoothstep(.02,.32,-normalize(vLidNormal).z);
    vec2 lidUv=lidPoint*.49+.5;
    diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uLidArtwork,lidUv).rgb,lidCoverage);
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,max(.78,roughnessFactor),lidCoverage);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.015,lidCoverage);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,lidCoverage*.92));');
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.specularColor=mix(material.specularColor,vec3(.018),lidCoverage);');
}

/** CPU equivalent keeps the repaired paint on the same surface points during dispersal. */
export function lidSample(config,point,normal){
  const x=(point.x-config.center[0])/config.radius[0],y=(point.y-config.center[1])/config.radius[1];
  const mask=(1-smooth(.97,1.02,Math.hypot(x,y)))*smooth(...config.height,-point.z)*smooth(.02,.32,-normal.z/(Math.hypot(normal.x,normal.y,normal.z)||1));
  return mask>0?{u:x*.49+.5,v:y*.49+.5,mask}:null;
}

export function sampleLidArtwork(material,point,normal,color,pixelData){
  const state=states.get(material);if(!state||typeof normal==='number')return;
  const sample=lidSample(state.config,point,normal),pixels=pixelData(state.texture);if(!sample||!pixels)return;
  const side=Math.round(Math.sqrt(pixels.length/4)),last=side-1;
  const x=THREE.MathUtils.clamp(Math.floor(sample.u*last),0,last),y=THREE.MathUtils.clamp(Math.floor(sample.v*last),0,last),i=(y*side+x)*4;
  const tint=new THREE.Color().setRGB(pixels[i]/255,pixels[i+1]/255,pixels[i+2]/255).convertSRGBToLinear();
  color.lerp(tint,sample.mask);
}
