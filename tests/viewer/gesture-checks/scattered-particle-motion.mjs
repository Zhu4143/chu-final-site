// Ported from the 2026-11-08 handoff check: there it ran the bundle's minified star projection;
// here it runs src/viewer/inspection-constellation.js (the CPU hit targets) against the shared formula.
import assert from 'node:assert/strict';
import {scatteredParticlePosition,PARTICLE_SPIN_SPEED} from '../../../src/viewer/gesture/particle-spin.js';
import {detailParticlePosition} from '../../../src/viewer/inspection-constellation.js';
const period=2*Math.PI/PARTICLE_SPIN_SPEED;assert.ok(period>60&&period<180,'The cloud should rotate slowly');
const points=[[-.32,.17,.12],[.29,-.18,-.24],[.13,.32,.28],[-.12,-.3,-.1]],surface=points.map(p=>p.map(v=>v*.4));const attr=data=>({getX:i=>data[i][0],getY:i=>data[i][1],getZ:i=>data[i][2]});
for(let i=0;i<points.length;i++){const phase=i*.8,artifact={starIndex:i,starScale:2},particles={points:{geometry:{attributes:{position:attr(surface),aStarPosition:attr(points),aStar:{getW:()=>phase}}}}};
 const first=detailParticlePosition(artifact,particles,0,1),later=detailParticlePosition(artifact,particles,10,1);assert.ok(Math.hypot(later.x-first.x,later.z-first.z)>.06,'Each interactive colour star should move with the cloud');
 const expected=scatteredParticlePosition(...points[i],phase,10,2);for(const key of ['x','y','z'])assert.ok(Math.abs(later[key]-expected[key])<1e-9,'Hit target must share the visible star motion');
 const assembled=detailParticlePosition(artifact,particles,10,0);for(let axis=0;axis<3;axis++)assert.ok(Math.abs(assembled[['x','y','z'][axis]]-surface[i][axis])<1e-9,'Assembling returns to the original model surface');
 const static1=detailParticlePosition(artifact,particles,0,1),static2=detailParticlePosition(artifact,particles,0,1);assert.deepEqual(static1.toArray(),static2.toArray(),'A fixed reduced-motion time remains still');
}
console.log('SCATTERED_PARTICLE_MOTION PASS: slow motion, all four moving targets, coordinate agreement and stable model assembly');
