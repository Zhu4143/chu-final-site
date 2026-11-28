import { scatteredParticleGLSL } from './gesture/particle-spin.js';

const templates = new Map();
export const DETAIL_STAR_COLORS = ['#ffc66d', '#ff819f', '#c09aff', '#79b8ff'];
// Codes 2–5 are reserved for clickable landmarks; ordinary stars retain their 0–1 tint.
const detailStarShader = DETAIL_STAR_COLORS.map((hex,index)=>{
  const value=parseInt(hex.slice(1),16);
  const linear=[value>>16,(value>>8)&255,value&255].map(channel=>{
    const srgb=channel/255;
    return (srgb<=.04045?srgb/12.92:((srgb+.055)/1.055)**2.4).toFixed(6);
  });
  return `if(vStar.z>${index+1.5}&&vStar.z<${index+2.5})starlight=vec3(${linear.join(',')});`;
}).join('\n');

/** Shared by manual expansion and model changes: no grid, shell or clipped slab. */
export function createInspectionStarfield(count) {
  if (templates.has(count)) return templates.get(count);
  let state = 94183;
  const random = () => { state = state * 16807 % 2147483647; return (state - 1) / 2147483646; };
  const normal = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, random()))) * Math.cos(random() * Math.PI * 2);
  const positions = new Float32Array(count * 3), appearance = new Float32Array(count * 4), seeds = new Float32Array(count);
  const pockets = [[-.32,.17,.12],[.29,-.18,-.24],[.13,.32,.28],[-.12,-.3,-.1]];
  for (let i = 0; i < count; i++) {
    const halo = random() < .24;
    const center = pockets[Math.floor(random() * pockets.length)];
    const width = halo ? .68 : .22 + random() * .16;
    const x = normal() * width + (halo ? 0 : center[0]);
    const y = normal() * width + (halo ? 0 : center[1]);
    const z = normal() * width + (halo ? 0 : center[2]);
    // Smoothly compress rare outliers, without truncating any axis into a plane.
    const taper = 1 / (1 + Math.hypot(x,y,z) * .16);
    positions.set([x*taper,y*taper,z*taper],i*3);
    const bright = random(), size = random(), luminosity = random();
    appearance.set([
      bright > .998 ? 6 + size*2 : bright > .978 ? 2.2 + size*2.4 : .35 + size**2*1.4,
      bright > .978 ? .8 + luminosity*1.2 : .025 + luminosity**3*.55,
      random(), random()*Math.PI*2,
    ],i*4);
    seeds[i] = random();
  }
  const field = {positions,appearance,seeds};
  templates.set(count,field);
  return field;
}

// Both paths use the same positions, subtle drift, slow spin, point profile and exposure.
export const inspectionStarVertex = `
  ${scatteredParticleGLSL}
  float inspectionPointSize(float seed, vec4 star, float expanded, float depth, float scale) {
    float surfaceSize=clamp((1.5+seed)*5./max(.5,depth),1.1,3.6);
    float starSize=clamp(star.x*scale*3./max(.7,depth),.65,12.);
    return mix(surfaceSize,starSize,expanded);
  }
`;

export const inspectionStarFragment = `
  uniform float uAlpha,uTime,uHologram;
  varying vec3 vColor; varying vec4 vStar;
  varying float vSeed,vScanMask,vScanBand,vExpanded;
  void main() {
    float radius=length(gl_PointCoord-.5)*2.;
    if(radius>1.)discard;
    float surfaceGlow=pow(1.-radius,1.35);
    float starGlow=exp(-radius*radius*6.)*(1.-smoothstep(.8,1.,radius));
    vec3 surface=mix(vColor,vec3(1.1,.42,.12),max(uHologram,vScanBand));
    float ordinaryTint=clamp(vStar.z,0.,1.);
    vec3 starlight=mix(vec3(.92,.5,.28),vec3(1.16,1.,.84),ordinaryTint);
    starlight=mix(starlight,vec3(1.2,.91,.57),smoothstep(.92,1.,ordinaryTint));
    ${detailStarShader}
    float twinkle=.84+.16*sin(uTime*(.32+vSeed*.23)+vStar.w);
    float luminosity=mix(.85+.15*sin(uTime+vSeed*70.),vStar.y*twinkle,vExpanded);
    gl_FragColor=vec4(mix(surface,starlight*1.65,vExpanded),
      max(uAlpha,vScanBand*.85)*vScanMask*mix(surfaceGlow,starGlow,vExpanded)*luminosity);
    #include <colorspace_fragment>
  }
`;
