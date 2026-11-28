/** Shrink the display copies for web hosting by re-encoding their PNG textures as JPEG.
 * Geometry is left byte-for-byte as optimize-models.js wrote it, so the offline .bvh surface
 * indices and every UV/normal/sampling coordinate stay valid. Run after optimize-models.js. */
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import sharp from 'sharp';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=new URL('../../',import.meta.url),io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const names=process.argv.length>2?process.argv.slice(2):['57b0b91872a67eef2c7ffbaa26974297','d8e7639984bbf294e12cccc7fa5b2d60','71bf882148d432633b0fddad0f2e668d','443de8b2043b83fd64343c3fc50fd493'];
if(names.some(name=>!/^[a-f0-9]{32}$/.test(name)))throw new Error('Expected supplied model hashes');
// Base colour keeps full resolution for close inspection; normal and metal/roughness drop to 2048.
// 4:4:4 keeps the metal/roughness B channel clean (lacquer-repair reads it as its metal mask).
const settings={baseColor:{size:4096,quality:86},normal:{size:2048,quality:92},metallicRoughness:{size:2048,quality:92}};
const limit=24*1024*1024,report=[];
const hash=data=>createHash('sha256').update(data).digest('hex');
const geometryHash=document=>hash(Buffer.concat(document.getRoot().listAccessors().map(a=>Buffer.from(a.getArray().buffer,a.getArray().byteOffset,a.getArray().byteLength))));
for(const name of names){
  const file=fileURLToPath(new URL(`public/models/optimized/${name}.glb`,root)),bvh=new URL(`public/models/optimized/${name}.bvh`,root);
  const document=await io.read(file),before=(await stat(file)).size,geometry=geometryHash(document),bvhHash=hash(await readFile(bvh));
  const slot=new Map();
  for(const material of document.getRoot().listMaterials()){
    slot.set(material.getBaseColorTexture(),'baseColor');slot.set(material.getNormalTexture(),'normal');slot.set(material.getMetallicRoughnessTexture(),'metallicRoughness');
  }
  const textures=[];
  for(const texture of document.getRoot().listTextures()){
    const kind=slot.get(texture);if(!kind)throw new Error(`${name}: texture outside the three PBR slots`);
    if(texture.getMimeType()!=='image/png')throw new Error(`${name}: ${kind} is already ${texture.getMimeType()}`);
    const {size,quality}=settings[kind],source=Buffer.from(texture.getImage());
    if((await sharp(source).metadata()).hasAlpha)throw new Error(`${name}: ${kind} has alpha`);
    const jpeg=await sharp(source).resize(size,size,{kernel:'lanczos3'}).jpeg({quality,mozjpeg:true,chromaSubsampling:'4:4:4'}).toBuffer();
    texture.setImage(new Uint8Array(jpeg)).setMimeType('image/jpeg').setURI(texture.getURI().replace(/\.png$/i,'.jpg'));
    textures.push({kind,size,quality,pngBytes:source.length,jpegBytes:jpeg.length});
  }
  await io.write(file,document);
  const verified=await io.read(file),after=(await stat(file)).size;
  if(geometryHash(verified)!==geometry)throw new Error(`${name}: geometry changed`);
  if(hash(await readFile(bvh))!==bvhHash)throw new Error(`${name}: surface index changed`);
  if(after>limit)throw new Error(`${name}: ${after} bytes is over the ${limit} byte hosting limit`);
  const result={name,beforeBytes:before,afterBytes:after,geometrySha256:geometry,geometryUnchanged:true,textures};
  report.push(result);console.log(JSON.stringify({name,beforeMB:(before/1048576).toFixed(1),afterMB:(after/1048576).toFixed(1)}));
}
const reportUrl=new URL('docs/model-texture-compression.json',root),previous=JSON.parse(await readFile(reportUrl,'utf8').catch(()=> '[]'));
await writeFile(reportUrl,JSON.stringify([...previous.filter(item=>!names.includes(item.name)),...report],null,2)+'\n');
