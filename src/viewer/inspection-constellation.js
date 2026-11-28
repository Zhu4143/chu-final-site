import * as THREE from 'three';
import { DETAIL_STAR_COLORS } from './inspection-starfield.js';
import { scatteredParticlePosition } from './gesture/particle-spin.js';

/** Attach four readable stars to samples from the actual supplied surface. */
export function linkDetailStars(particles,anchors,size){
  const {position,aStarPosition,aStar}=particles.points.geometry.attributes;
  const targets=[[-.32,.23,.12],[.36,.30,-.08],[-.22,-.27,.18],[.32,-.18,-.16]];
  const used=new Set(),sample=new THREE.Vector3();
  return anchors.map((detail,index)=>{
    let nearest=-1,best=Infinity;
    for(let i=0;i<position.count;i++){
      if(used.has(i))continue;
      const distance=sample.fromBufferAttribute(position,i).distanceToSquared(detail.point);
      if(distance<best){best=distance;nearest=i;}
    }
    used.add(nearest);
    // Reuse a naturally sampled location near this region of the cloud.
    const desired=new THREE.Vector3().fromArray(targets[index%targets.length]);
    let fieldIndex=0,fieldDistance=Infinity;
    for(let i=0;i<aStarPosition.count;i++){
      const distance=sample.fromBufferAttribute(aStarPosition,i).distanceToSquared(desired);
      if(distance<fieldDistance){fieldDistance=distance;fieldIndex=i;}
    }
    aStarPosition.setXYZ(nearest,aStarPosition.getX(fieldIndex),aStarPosition.getY(fieldIndex),aStarPosition.getZ(fieldIndex));
    const colorIndex=index%DETAIL_STAR_COLORS.length;
    aStar.setXYZW(nearest,7,2,colorIndex+2,aStar.getW(nearest));
    aStarPosition.needsUpdate=true;aStar.needsUpdate=true;
    return {...detail,starIndex:nearest,starColor:DETAIL_STAR_COLORS[colorIndex],starScale:Math.max(size.x,size.y,size.z)};
  });
}

/** Same drift, spin and mix as inspectionStarPosition in the particle vertex shader (gesture/particle-spin.js). */
export function detailParticlePosition(detail,particles,time,spread,target=new THREE.Vector3()){
  const {position,aStarPosition,aStar}=particles.points.geometry.attributes;
  const i=detail.starIndex,phase=aStar.getW(i),scale=detail.starScale;
  scatteredParticlePosition(aStarPosition.getX(i),aStarPosition.getY(i),aStarPosition.getZ(i),phase,time,scale,target);
  return target.multiplyScalar(spread).addScaledVector(new THREE.Vector3().fromBufferAttribute(position,i),1-spread);
}

export function nearestDetail(anchors,point){
  return anchors.reduce((best,item)=>!best||item.point.distanceToSquared(point)<best.point.distanceToSquared(point)?item:best,null);
}
