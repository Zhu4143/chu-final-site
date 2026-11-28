/* 散开粒子约 0.06 rad/s 缓转：GPU 星点（GLSL）与 CPU 彩点命中坐标共用同一公式，改一处要同步另一处。
   迁自交接包 dist/gesture/scattered-particle-motion-v1.js，逻辑未改。 */
// Shared motion for the GPU cloud and CPU-projected interactive colour stars.
export const PARTICLE_SPIN_SPEED=.06; // radians/second: roughly 105 seconds per turn
export function scatteredParticlePosition(x,y,z,phase,time,scale=1,target={}){
  x+=Math.sin(time*.09+phase)*.008;
  y+=Math.cos(time*.07+phase*2)*.008;
  z+=Math.sin(time*.06+phase*3)*.008;
  const angle=time*PARTICLE_SPIN_SPEED,c=Math.cos(angle),s=Math.sin(angle);
  target.x=(c*x+s*z)*scale;target.y=y*scale;target.z=(c*z-s*x)*scale;
  return target;
}
export const scatteredParticleGLSL=`
  vec3 inspectionStarPosition(vec3 field, vec4 star, float time, float scale) {
    vec3 p=field+vec3(sin(time*.09+star.w),cos(time*.07+star.w*2.),sin(time*.06+star.w*3.))*.008;
    float angle=time*${PARTICLE_SPIN_SPEED.toFixed(6)},c=cos(angle),s=sin(angle);
    return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x)*scale;
  }
`;
