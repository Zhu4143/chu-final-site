import * as THREE from 'three';

const repairs=new WeakMap();
const smooth=(a,b,v)=>{const t=THREE.MathUtils.clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const edge=(u,v)=>smooth(0,.016,Math.min(u,1-u,v,1-v));
const plane=(distance,tolerance)=>1-smooth(tolerance*.55,tolerance,Math.abs(distance));

/** Generated paint is projected onto the supplied mesh, never onto added geometry. */
export async function applyLacquerRepair(model,config,manager){
  if(!config)return;
  const loader=new THREE.TextureLoader(manager),textures={};
  for(const key of ['rear','side','band']){
    const texture=await loader.loadAsync(config[key]);
    texture.colorSpace=THREE.SRGBColorSpace;texture.flipY=false;texture.anisotropy=8;textures[key]=texture;
  }
  const seen=new Set();
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
      if(seen.has(material))continue;seen.add(material);repairs.set(material,{config,textures});
      for(const key of ['rear','side','band'])material[`lacquer${key}Map`]=textures[key];
      // The original export has a specular color of 2; keep the lacquer from bleaching under the museum lights.
      material.specularColor?.setRGB(.72,.72,.72);if('specularIntensity' in material)material.specularIntensity=.6;
      const previous=material.onBeforeCompile,key=material.customProgramCacheKey;
      material.onBeforeCompile=function(shader){previous.call(this,shader);injectLacquerRepair(this,shader);};
      material.customProgramCacheKey=function(){return `${key.call(this)}:lacquer-repair-v1`;};material.needsUpdate=true;
    }
  });
}

export function copyLacquerRepair(source,copy){
  const state=repairs.get(source);if(!state)return;repairs.set(copy,state);
  for(const key of ['rear','side','band'])copy[`lacquer${key}Map`]=state.textures[key];
}

export function injectLacquerRepair(material,shader){
  const state=repairs.get(material);if(!state)return;
  for(const key of ['rear','side','band'])shader.uniforms[`uLacquer_${key}`]={value:state.textures[key]};
  shader.vertexShader=`varying vec3 vLacquerPosition,vLacquerNormal;\n${shader.vertexShader}`;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLacquerPosition=position;vLacquerNormal=normal;');
  shader.fragmentShader=`varying vec3 vLacquerPosition,vLacquerNormal;
    uniform sampler2D uLacquer_rear,uLacquer_side,uLacquer_band;
    float lacquerEdge(vec2 q){vec2 d=min(q,1.-q);return smoothstep(0.,.016,min(d.x,d.y));}
    float lacquerPlane(float d,float t){return 1.-smoothstep(t*.55,t,abs(d));}
    ${shader.fragmentShader}`;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec3 lp=vLacquerPosition,ln=normalize(vLacquerNormal);float lh=-lp.z;
    vec2 rearUv=vec2((.409-lp.x)/.818,(lh-.107)/.346);
    vec2 sideUv=vec2((lp.x>0.? .256-lp.y:lp.y+.274)/.530,(lh-.107)/.346);
    float rearFacing=smoothstep(.6,.92,-ln.y),sideFacing=smoothstep(.6,.92,abs(ln.x));
    float rearDepth=lacquerPlane(lp.y+.285,.008),sideDepth=lacquerPlane(abs(lp.x)-.424,.013);
    float rearMask=lacquerEdge(rearUv)*rearFacing*rearDepth;
    float sideMask=lacquerEdge(sideUv)*sideFacing*sideDepth;
    // Some bronze mounting triangles were exported flush with the board and have low metalness.
    float headRadius=length(vec2((lp.y+.007)/.075,(lh-.375)/.063));
    sideMask*=smoothstep(.88,1.05,headRadius);
    vec2 endBandUv=vec2((lp.y>0.?lp.x+.409:.409-lp.x)/.818,(lh-.474)/.083);
    vec2 sideBandUv=vec2(sideUv.x,(lh-.474)/.083);
    float endBandMask=lacquerEdge(endBandUv)*smoothstep(.6,.92,abs(ln.y))*lacquerPlane(lp.y-(lp.y>0.?.267:-.285),.010);
    float sideBandMask=lacquerEdge(sideBandUv)*sideFacing*lacquerPlane(abs(lp.x)-.418,.008);
    float sourceMetal=0.;
    #ifdef USE_METALNESSMAP
      sourceMetal=texture2D(metalnessMap,vMetalnessMapUv).b;
    #endif
    float lacquerPaint=1.-smoothstep(.07,.22,sourceMetal);
    rearMask*=lacquerPaint;sideMask*=lacquerPaint;endBandMask*=lacquerPaint;sideBandMask*=lacquerPaint;
    diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uLacquer_rear,vec2(rearUv.x,1.-rearUv.y)).rgb,rearMask);
    diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uLacquer_side,vec2(sideUv.x,1.-sideUv.y)).rgb,sideMask);
    diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uLacquer_band,vec2(endBandUv.x,.263+(1.-endBandUv.y)*.400)).rgb,endBandMask);
    diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uLacquer_band,vec2(sideBandUv.x,.263+(1.-sideBandUv.y)*.400)).rgb,sideBandMask);
    float lacquerCoverage=max(max(rearMask,sideMask),max(endBandMask,sideBandMask));
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,max(.72,roughnessFactor),lacquerPaint);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.015,lacquerCoverage);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,lacquerCoverage*.85));');
}

/** CPU equivalent keeps paint colors on the same points during particle transfers. */
export function lacquerSamples(point,normal,metalness=0){
  const x=point.x,y=point.y,h=-point.z,length=Math.hypot(normal.x,normal.y,normal.z)||1;
  const nx=normal.x/length,ny=normal.y/length,paint=1-smooth(.07,.22,metalness);
  const rearU=(.409-x)/.818,sideU=(x>0?.256-y:y+.274)/.530,bodyV=(h-.107)/.346,bandV=(h-.474)/.083;
  const rearFacing=smooth(.6,.92,-ny),sideFacing=smooth(.6,.92,Math.abs(nx));
  const samples=[
    {name:'rear',u:rearU,v:1-bodyV,mask:edge(rearU,bodyV)*rearFacing*plane(y+.285,.008)},
    {name:'side',u:sideU,v:1-bodyV,mask:edge(sideU,bodyV)*sideFacing*plane(Math.abs(x)-.424,.013)*smooth(.88,1.05,Math.hypot((y+.007)/.075,(h-.375)/.063))},
    {name:'band',u:(y>0?x+.409:.409-x)/.818,v:.263+(1-bandV)*.4,mask:edge((y>0?x+.409:.409-x)/.818,bandV)*smooth(.6,.92,Math.abs(ny))*plane(y-(y>0?.267:-.285),.01)},
    {name:'band',u:sideU,v:.263+(1-bandV)*.4,mask:edge(sideU,bandV)*sideFacing*plane(Math.abs(x)-.418,.008)},
  ];
  return samples.map(s=>({...s,mask:s.mask*paint})).filter(s=>s.mask>0);
}

export function sampleLacquerRepair(material,point,normal,color,pixelData,uv){
  const state=repairs.get(material);if(!state||typeof normal==='number')return;
  const read=(map,u,v)=>{
    const pixels=pixelData(map);if(!pixels)return null;
    const side=Math.round(Math.sqrt(pixels.length/4)),last=side-1;
    const i=(THREE.MathUtils.clamp(Math.floor(v*last),0,last)*side+THREE.MathUtils.clamp(Math.floor(u*last),0,last))*4;
    return [pixels[i]/255,pixels[i+1]/255,pixels[i+2]/255];
  };
  const metal=uv&&material.metalnessMap?read(material.metalnessMap,uv.x,uv.y)?.[2]??0:0;
  for(const s of lacquerSamples(point,normal,metal)){
    const rgb=read(state.textures[s.name],s.u,s.v);if(rgb)color.lerp(new THREE.Color().setRGB(...rgb).convertSRGBToLinear(),s.mask);
  }
}
