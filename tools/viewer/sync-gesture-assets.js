import { mkdir,copyFile,readFile } from 'node:fs/promises';
const root=new URL('../../',import.meta.url);
await mkdir(new URL('public/gesture/wasm/',root),{recursive:true});
for(const name of ['vision_bundle.js','wasm/vision_wasm_internal.js','wasm/vision_wasm_internal.wasm','wasm/vision_wasm_nosimd_internal.js','wasm/vision_wasm_nosimd_internal.wasm']){
  const from=new URL(`node_modules/@mediapipe/tasks-vision/${name}`,root),to=new URL(`public/gesture/${name}`,root);
  const original=await readFile(from),current=await readFile(to).catch(()=>null);
  if(!current||!original.equals(current))await copyFile(from,to);
}
