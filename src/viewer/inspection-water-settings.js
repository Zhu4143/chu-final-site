// v2: default changed from green water to Chu lacquer red; v1 saves were green.
export const WATER_STORAGE_KEY='chu.inspection.water.v2';
export const WATER_COLORS=[
  ['deepA','漆地底色'],['deepB','底色渐变终点'],['jadeA','朱漆流色'],['jadeB','流色渐变终点'],['highlight','金色流光'],
];
export const WATER_RANGES=[
  ['brightness','背景亮度',.2,3,.05,1,'色彩'],
  ['saturation','色彩饱和度',0,2,.05,1,'色彩'],
  ['contrast','明暗对比',.3,2,.05,1,'色彩'],
  ['cycleAmount','颜色渐变幅度',0,1,.05,1,'色彩'],
  ['cycleSpeed','颜色渐变速度',0,3,.05,1,'色彩'],
  ['speed','水流速度',0,4,.05,1,'水流'],
  ['scale','纹理密度',.4,3,.05,1,'水流'],
  ['distortion','水流弯曲',0,2,.05,1,'水流'],
  ['direction','流动方向',0,360,5,0,'水流'],
  ['ribbon','波光强度',0,3,.05,1,'细节'],
  ['sharpness','波光锐度',.3,2.5,.05,1,'细节'],
  ['ripples','细纹强度',0,3,.05,1,'细节'],
  ['vignette','边缘暗角',0,1,.01,.34,'细节'],
];
export const WATER_DEFAULTS=Object.freeze({
  ...Object.fromEntries(WATER_RANGES.map(([key,,,,,value])=>[key,value])),
  // Lacquer black first; the vermilion current and gold glints stay quiet behind the artefact.
  deepA:'#0c0303',deepB:'#120504',jadeA:'#2e0a06',jadeB:'#381208',highlight:'#5c3412',
  brightness:.75,ribbon:.75,vignette:.5,paused:false,
});
export const WATER_PRESETS=[
  {name:'朱漆流光',values:{}},
  {name:'玄漆暗红',values:{deepA:'#0a0303',deepB:'#120504',jadeA:'#360c07',jadeB:'#3f1209',highlight:'#5a2a10',brightness:.8,ribbon:.65,scale:.8,speed:.65}},
  {name:'金漆描线',values:{deepA:'#120806',deepB:'#1a0c06',jadeA:'#3d1a0a',jadeB:'#4a250c',highlight:'#b07a32',brightness:1.05,ribbon:1.2,sharpness:1.4,distortion:1.3}},
  {name:'翡翠水光（原绿）',values:{deepA:'#0d291f',deepB:'#10322c',jadeA:'#1f5b41',jadeB:'#215f51',highlight:'#1f422f'}},
  // User's saved selection, 2026-10-25. Kept in the offline build as well as browser autosave.
  {name:'我的预设',values:{
    deepA:'#0d291f',deepB:'#10322c',jadeA:'#1f5b41',jadeB:'#215f51',highlight:'#1f422f',
    brightness:.35,saturation:.45,contrast:2,cycleAmount:0,cycleSpeed:1.4,
    speed:.75,scale:.4,distortion:1.25,direction:125,ribbon:2,sharpness:.3,ripples:1.6,vignette:1,paused:false,
  }},
];

/** Only known, bounded settings reach the shader or persistent storage. */
export function normalizeWaterSettings(input={},fallback=WATER_DEFAULTS){
  const result={...fallback};
  if(!input||typeof input!=='object'||Array.isArray(input))return result;
  for(const [key] of WATER_COLORS)if(typeof input[key]==='string'&&/^#[\da-f]{6}$/i.test(input[key]))result[key]=input[key].toLowerCase();
  for(const [key,,min,max] of WATER_RANGES)if(typeof input[key]==='number'&&Number.isFinite(input[key]))result[key]=Math.min(max,Math.max(min,input[key]));
  if(typeof input.paused==='boolean')result.paused=input.paused;
  return result;
}
export function loadWaterSettings(storage){
  try{return normalizeWaterSettings(JSON.parse(storage.getItem(WATER_STORAGE_KEY)));}catch{return {...WATER_DEFAULTS};}
}
export function saveWaterSettings(storage,settings){
  try{storage.setItem(WATER_STORAGE_KEY,JSON.stringify(normalizeWaterSettings(settings)));return true;}catch{return false;}
}
