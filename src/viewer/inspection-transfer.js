import * as THREE from 'three';
import { criticalSpring } from './inspection-motion.js';
import { inspectionStarVertex,inspectionStarFragment } from './inspection-starfield.js';

const clamp=value=>Math.max(0,Math.min(1,value));
export const transferRange=(value,low,high)=>{const t=clamp((value-low)/(high-low));return t*t*(3-2*t);};

/** Spatial weights sent directly to the GPU, also measurable without rendering. */
export function inspectionTransferShape(progress){
  // Overlap the departure and arrival: no fully expanded, motionless middle.
  return {disperse:transferRange(progress,0,.52),gather:transferRange(progress,.4,1),along:transferRange(progress,0,1)};
}

/** A retargetable journey; reversing keeps the current position and velocity. */
export class InspectionTransfer {
  constructor(reducedMotion=false){this.value=0;this.velocity=0;this.target=1;this.reducedMotion=reducedMotion;}
  retarget(target){this.target=target?1:0;}
  update(dt){
    const next=criticalSpring(this.value,this.velocity,this.target,Math.max(0,dt),this.reducedMotion?24:3.4);
    this.value=clamp(next.value);this.velocity=next.velocity;
    if((this.value===0&&this.velocity<0)||(this.value===1&&this.velocity>0))this.velocity=0;
    if(Math.abs(this.value-this.target)<.001&&Math.abs(this.velocity)<.006){this.value=this.target;this.velocity=0;}
    return this.frame;
  }
  get frame(){
    const p=this.value;
    return {progress:p,...inspectionTransferShape(p),from:1-transferRange(p,0,.23),to:transferRange(p,.76,1),
      cloud:transferRange(p,0,.09)*(1-transferRange(p,.91,1)),
      phase:p<.23?'dispersing':p>.76?'assembling':'flowing',
      done:p===this.target&&this.velocity===0};
  }
}

/** A model change expands into precisely the same stars as the manual control. */
export function createInspectionTransfer(from,to,renderer,reducedMotion=false){
  const geometry=new THREE.BufferGeometry();
  const a=from.particles.points.geometry,b=to.particles.points.geometry;
  // Own the small buffers; never dispose either supplied model's surface samples.
  for(const [name,source,key] of [['position',a,'position'],['aTo',b,'position'],['aColorFrom',a,'color'],['aColorTo',b,'color'],['aStarPosition',a,'aStarPosition'],['aStar',a,'aStar'],['aSeed',a,'aSeed']])
    geometry.setAttribute(name,source.attributes[key].clone());
  geometry.setDrawRange(0,Math.min(a.attributes.position.count,b.attributes.position.count));
  const uniforms={uDisperse:{value:0},uGather:{value:0},uAlong:{value:0},uAlpha:{value:0},uPixelRatio:{value:renderer.getPixelRatio()},
    uScale:{value:Math.max(...from.size.toArray())},uToScale:{value:Math.max(...to.size.toArray())},uHologram:{value:1},
    uInitialSpread:{value:0},uInitialScan:{value:1},uTime:{value:0},uHeight:{value:from.size.y},uReduced:{value:reducedMotion?1:0}};
  const material=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,
    vertexShader:`attribute vec3 aTo,aColorFrom,aColorTo,aStarPosition;attribute float aSeed;attribute vec4 aStar;
      uniform float uDisperse,uGather,uAlong,uPixelRatio,uScale,uToScale,uInitialSpread,uInitialScan,uTime,uHeight,uReduced;
      varying vec3 vColor;varying vec4 vStar;varying float vSeed,vScanMask,vScanBand,vExpanded;
      ${inspectionStarVertex}
      void main(){
        float along=uAlong;
        float spread=mix(uInitialSpread,mix(1.,.15,uReduced),uDisperse);
        float gather=uGather;
        float scale=mix(uScale,uToScale,along);
        vec3 cloud=inspectionStarPosition(aStarPosition,aStar,uTime,scale);
        vec3 q=mix(mix(position,cloud,spread),aTo,gather);
        float scanY=uHeight*(uInitialScan*1.09-.545);
        float mask=uInitialScan>=.99999?1.:1.-smoothstep(scanY-uHeight*.008,scanY+uHeight*.006,position.y);
        float band=uInitialScan>.001&&uInitialScan<.99999?exp(-pow((position.y-scanY)/(uHeight*.024),2.)):0.;
        q.y+=band*aSeed*uHeight*.022*(1.-uDisperse);
        q.x+=sin(aSeed*72.+uTime*2.)*band*uHeight*.008*(1.-uDisperse);
        vec4 mv=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*mv;
        vExpanded=smoothstep(.08,.85,spread)*(1.-gather);
        gl_PointSize=inspectionPointSize(aSeed,aStar,vExpanded,-mv.z,scale)*uPixelRatio;
        vScanMask=mix(mask,1.,uDisperse);vScanBand=band*(1.-uDisperse);
        vColor=mix(aColorFrom,aColorTo,along);vSeed=aSeed;vStar=aStar;
      }`,
    fragmentShader:inspectionStarFragment});
  const points=new THREE.Points(geometry,material);points.name='Continuous artifact star expansion';points.frustumCulled=false;points.renderOrder=2;
  return {points,uniforms,dispose(){geometry.dispose();material.dispose();}};
}
