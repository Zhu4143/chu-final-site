import * as THREE from 'three';
import { copyLacquerRepair,injectLacquerRepair,sampleLacquerRepair } from './lacquer-repair.js';
import { copyLidArtwork,injectLidArtwork,sampleLidArtwork } from './lid-artwork.js';

const states=new WeakMap();
const smooth=(a,b,v)=>{const t=THREE.MathUtils.clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};

/** Project onto the supplied mesh's own panel; no added planes or replacement geometry. */
export async function applySurfaceArtwork(model,config,manager){
  if(!config)return;
  const loader=new THREE.TextureLoader(manager),faces={};
  for(const name of ['front','back']){
    const face=config[name],texture=await loader.loadAsync(face.url);
    texture.colorSpace=THREE.SRGBColorSpace;texture.flipY=false;texture.anisotropy=8;
    faces[name]={...face,texture};
  }
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
      states.set(material,faces);
      material.artworkFrontMap=faces.front.texture;material.artworkBackMap=faces.back.texture;
      const previous=material.onBeforeCompile,key=material.customProgramCacheKey;
      material.onBeforeCompile=function(shader){previous.call(this,shader);injectSurfaceArtwork(this,shader);};
      material.customProgramCacheKey=function(){return `${key.call(this)}:surface-artwork-v1`;};
      material.needsUpdate=true;
    }
  });
}

export function copySurfaceArtwork(source,copy){
  copyLacquerRepair(source,copy);
  copyLidArtwork(source,copy);
  const state=states.get(source);if(!state)return;
  states.set(copy,state);copy.artworkFrontMap=state.front.texture;copy.artworkBackMap=state.back.texture;
}

export function injectSurfaceArtwork(material,shader){
  injectLacquerRepair(material,shader);
  injectLidArtwork(material,shader);
  const state=states.get(material);if(!state)return;
  for(const [name,label] of [['front','Front'],['back','Back']]){
    const face=state[name];
    shader.uniforms[`uArtwork${label}`]={value:face.texture};
    shader.uniforms[`uArtwork${label}Rect`]={value:new THREE.Vector4(...face.rect)};
    shader.uniforms[`uArtwork${label}Crop`]={value:new THREE.Vector4(...face.crop)};
    shader.uniforms[`uArtwork${label}Depth`]={value:new THREE.Vector2(face.depth,face.tolerance)};
  }
  shader.vertexShader=`varying vec3 vArtworkPosition,vArtworkNormal;\n${shader.vertexShader}`;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvArtworkPosition=position;vArtworkNormal=normal;');
  shader.fragmentShader=`varying vec3 vArtworkPosition,vArtworkNormal;
    uniform sampler2D uArtworkFront,uArtworkBack;
    uniform vec4 uArtworkFrontRect,uArtworkBackRect,uArtworkFrontCrop,uArtworkBackCrop;
    uniform vec2 uArtworkFrontDepth,uArtworkBackDepth;
    float artworkMask(vec2 uv,vec2 depth,float facing){
      vec2 edge=min(uv,1.-uv);
      return smoothstep(0.,.004,min(edge.x,edge.y))*(1.-smoothstep(depth.y*.6,depth.y,abs(vArtworkPosition.y-depth.x)))*smoothstep(.55,.9,facing);
    }
    ${shader.fragmentShader}`;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec2 artworkPoint=vec2(vArtworkPosition.x,-vArtworkPosition.z);
    vec2 artworkFrontUv=(artworkPoint-uArtworkFrontRect.xy)/uArtworkFrontRect.zw;
    vec2 artworkBackUv=(artworkPoint-uArtworkBackRect.xy)/uArtworkBackRect.zw;
    float artworkFrontMask=artworkMask(artworkFrontUv,uArtworkFrontDepth,vArtworkNormal.y);
    float artworkBackMask=artworkMask(artworkBackUv,uArtworkBackDepth,-vArtworkNormal.y);
    vec2 artworkFrontSample=uArtworkFrontCrop.xy+vec2(artworkFrontUv.x,1.-artworkFrontUv.y)*uArtworkFrontCrop.zw;
    vec2 artworkBackSample=uArtworkBackCrop.xy+vec2(1.-artworkBackUv.x,1.-artworkBackUv.y)*uArtworkBackCrop.zw;
    diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uArtworkFront,artworkFrontSample).rgb*.96,artworkFrontMask);
    diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uArtworkBack,artworkBackSample).rgb*.96,artworkBackMask);
    float artworkCoverage=max(artworkFrontMask,artworkBackMask);
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,max(.8,roughnessFactor),artworkCoverage);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.015,artworkCoverage);');
}

/** Same projection for sampled particles, using the unchanged supplied image pixels. */
export function artworkSample(face,point,normalY,back=false){
  const u=(point.x-face.rect[0])/face.rect[2],v=(-point.z-face.rect[1])/face.rect[3];
  const mask=smooth(0,.004,Math.min(u,1-u,v,1-v))*(1-smooth(face.tolerance*.6,face.tolerance,Math.abs(point.y-face.depth)))*smooth(.55,.9,normalY*(back?-1:1));
  if(mask<=0)return null;
  return {u:face.crop[0]+(back?1-u:u)*face.crop[2],v:face.crop[1]+(1-v)*face.crop[3],mask};
}

export function sampleSurfaceArtwork(material,point,normal,color,pixelData,uv){
  sampleLacquerRepair(material,point,normal,color,pixelData,uv);
  sampleLidArtwork(material,point,normal,color,pixelData);
  const normalY=typeof normal==='number'?normal:normal.y;
  const state=states.get(material);if(!state)return;
  for(const name of ['front','back']){
    const face=state[name],sample=artworkSample(face,point,normalY,name==='back');if(!sample)continue;
    const pixels=pixelData(face.texture);if(!pixels)continue;
    const side=Math.round(Math.sqrt(pixels.length/4)),last=side-1;
    const x=THREE.MathUtils.clamp(Math.floor(sample.u*last),0,last),y=THREE.MathUtils.clamp(Math.floor(sample.v*last),0,last),i=(y*side+x)*4;
    const tint=new THREE.Color().setRGB(pixels[i]/255,pixels[i+1]/255,pixels[i+2]/255).convertSRGBToLinear().multiplyScalar(.96);
    color.lerp(tint,sample.mask);
  }
}
