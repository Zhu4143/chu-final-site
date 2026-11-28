/** Derive display copies from supplied geometry. Never overwrite a supplied GLB or a texture. */
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {simplify} from '@gltf-transform/functions';
import {MeshoptSimplifier} from 'meshoptimizer';
import {mkdir,readFile,writeFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=new URL('../../',import.meta.url),io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const names=process.argv.length>2?process.argv.slice(2):['57b0b91872a67eef2c7ffbaa26974297','d8e7639984bbf294e12cccc7fa5b2d60','71bf882148d432633b0fddad0f2e668d','443de8b2043b83fd64343c3fc50fd493'];
if(names.some(name=>!/^[a-f0-9]{32}$/.test(name)))throw new Error('Expected supplied model hashes');
await mkdir(new URL('public/models/optimized/',root),{recursive:true});
const report=[];
const hash=data=>createHash('sha256').update(data).digest('hex');
const count=document=>document.getRoot().listMeshes().flatMap(mesh=>mesh.listPrimitives()).reduce((sum,p)=>sum+(p.getIndices()?.getCount()??p.getAttribute('POSITION').getCount())/3,0);
for(const name of names){
  const source=new URL(`source/original-models/${name}.glb`,root),output=new URL(`public/models/optimized/${name}.glb`,root);
  const originalHash=hash(await readFile(source)),document=await io.read(fileURLToPath(source)),before=count(document);
  const textures=document.getRoot().listTextures().map(texture=>hash(texture.getImage()));
  await document.transform(simplify({simplifier:MeshoptSimplifier,ratio:.32,error:.0004,lockBorder:true}));
  await io.write(fileURLToPath(output),document);
  const verified=await io.read(fileURLToPath(output)),after=count(verified);
  if(hash(await readFile(source))!==originalHash)throw new Error('Source changed');
  if(JSON.stringify(verified.getRoot().listTextures().map(texture=>hash(texture.getImage())))!==JSON.stringify(textures))throw new Error('Texture changed');
  const result={name,before,after,reduction:1-after/before,sourceSha256:originalHash,texturesUnchanged:true,errorLimit:.0004,lockedBorders:true,sourceBytes:(await stat(source)).size,displayBytes:(await stat(output)).size};
  report.push(result);console.log(JSON.stringify(result));
}
const reportUrl=new URL('docs/model-optimization.json',root),previous=JSON.parse(await readFile(reportUrl,'utf8').catch(()=> '[]'));
await writeFile(reportUrl,JSON.stringify([...previous.filter(item=>!names.includes(item.name)),...report],null,2)+'\n');
