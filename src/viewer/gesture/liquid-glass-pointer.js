/* 液态玻璃光标：形变参数在 CPU 上算，折射在鉴赏合成着色器里做（inspection-renderer.js）。
   迁自交接包 dist/gesture/liquid-glass-pointer-v1.js，逻辑未改。 */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export class LiquidGlassCursor{
  constructor({reducedMotion=false}={}){this.reducedMotion=reducedMotion;this.reset();}
  reset(){this.radius=44;this.stretch=1;this.angle=0;this.previous=null;}
  update(pointer,dt,time=0){
    if(!pointer?.visible){this.reset();return{strength:0,x:0,y:0,radius:44,stretch:1,angle:0,contact:0,capture:0,color:'#ffffff',time:0};}
    const step=clamp(dt,1/240,.05),ease=1-Math.exp(-step/.075),dx=this.previous?pointer.x-this.previous.x:0,dy=this.previous?pointer.y-this.previous.y:0,speed=Math.hypot(dx,dy)/step;
    const targetRadius=pointer.pressed?42:pointer.hover?51:44,targetStretch=this.reducedMotion?1:1+clamp(speed/8000,0,.16);
    this.radius=this.reducedMotion?targetRadius:this.radius+(targetRadius-this.radius)*ease;
    this.stretch+=(targetStretch-this.stretch)*ease;
    if(speed>24&&!this.reducedMotion){const desired=Math.atan2(-dy,dx),delta=Math.atan2(Math.sin(desired-this.angle),Math.cos(desired-this.angle));this.angle+=delta*ease;}
    this.previous={x:pointer.x,y:pointer.y};
    return{x:pointer.x,y:pointer.y,radius:this.radius,stretch:this.stretch,angle:this.angle,strength:pointer.tracking===false?.35:1,contact:pointer.pressed?pointer.progress:0,capture:pointer.hover?1:0,color:pointer.color??'#ffffff',time:this.reducedMotion?0:time};
  }
}
export const glassFragmentDeclarations=`
uniform vec2 uGlassCenter,uGlassViewport;
uniform vec3 uGlassTint;
uniform float uGlassStrength,uGlassRadius,uGlassStretch,uGlassAngle,uGlassTime,uGlassCapture,uGlassContact;
// Sample the existing scene and bloom targets: no extra render pass or canvas.
vec3 glassScene(vec2 uv){uv=clamp(uv,vec2(.001),vec2(.999));return texture2D(uSource,uv*uSourceScale).rgb+texture2D(uGlow,uv).rgb*uStrength;}
vec3 applyLiquidGlass(vec3 original,vec2 uv){
  if(uGlassStrength<.001)return original;
  vec2 pixel=uv*uGlassViewport-uGlassCenter;
  float co=cos(uGlassAngle),si=sin(uGlassAngle);
  vec2 q=mat2(co,-si,si,co)*pixel/max(1.,uGlassRadius);
  q/=vec2(uGlassStretch,1./uGlassStretch);
  float theta=atan(q.y,q.x),r=length(q);
  float contour=1.+.008*sin(theta*3.+uGlassTime*1.3)+.005*sin(theta*5.-uGlassTime*.8);
  r/=contour;
  if(r>1.24)return original;
  float mask=1.-smoothstep(.985,1.015,r),rim=pow(smoothstep(.55,1.,r),3.);
  vec2 direction=normalize(pixel+vec2(.0001));
  // Clear magnifying centre, with stronger curved refraction at the perimeter.
  vec2 lensUv=(uGlassCenter+pixel*(.76+.11*smoothstep(0.,1.,r)))/uGlassViewport;
  lensUv-=direction*(rim*uGlassRadius*.17)/uGlassViewport;
  vec2 dispersion=direction*(.3+2.2*rim)/uGlassViewport;
  vec3 refracted=vec3(glassScene(lensUv+dispersion).r,glassScene(lensUv).g,glassScene(lensUv-dispersion).b);
  float edge=exp(-pow((r-.958)/.026,2.));
  float light=pow(max(0.,dot(normalize(q+vec2(.001)),normalize(vec2(-.65,.76)))),3.);
  float bottom=pow(max(0.,dot(normalize(q+vec2(.001)),normalize(vec2(.45,-.9)))),6.);
  float glint=exp(-pow((q.x+.28)/.22,2.)-pow((q.y-.77)/.075,2.));
  vec3 highlight=vec3(.7,.8,.95)*edge*(.12+.65*light+.2*bottom)+vec3(.6,.7,.85)*glint*.25;
  highlight+=uGlassTint*edge*uGlassCapture*.16;
  refracted=refracted*.985+highlight+vec3(.006,.009,.012);
  float shadow=exp(-pow((r-1.055)/.085,2.))*.12;
  vec3 result=mix(original*(1.-shadow*uGlassStrength),refracted,mask*uGlassStrength);
  return result;
}
`;
