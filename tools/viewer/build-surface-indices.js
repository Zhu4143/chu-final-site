import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {BufferGeometry,BufferAttribute,Mesh,MeshBasicMaterial,Raycaster,Vector3,DoubleSide} from 'three';
import {MeshBVH,acceleratedRaycast} from 'three-mesh-bvh';
import {packSurfaceIndices} from '../../src/viewer/surface-index.js';
import {readFile,writeFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),root=new URL('../../',import.meta.url),report=[];
const names=process.argv.length>2?process.argv.slice(2):['57b0b91872a67eef2c7ffbaa26974297','d8e7639984bbf294e12cccc7fa5b2d60','71bf882148d432633b0fddad0f2e668d','443de8b2043b83fd64343c3fc50fd493'];
if(names.some(name=>!/^[a-f0-9]{32}$/.test(name)))throw new Error('Expected supplied model hashes');
for(const name of names){
  const document=await io.read(fileURLToPath(new URL(`public/models/optimized/${name}.glb`,root))),entries=[];
  for(const primitive of document.getRoot().listMeshes().flatMap(mesh=>mesh.listPrimitives())){
    const geometry=new BufferGeometry();geometry.setAttribute('position',new BufferAttribute(primitive.getAttribute('POSITION').getArray(),3));geometry.setIndex(new BufferAttribute(primitive.getIndices().getArray(),1));geometry.computeBoundingBox();
    const mesh=new Mesh(geometry,new MeshBasicMaterial({side:DoubleSide}));mesh.updateMatrixWorld();
    const box=geometry.boundingBox,center=box.getCenter(new Vector3()),size=box.getSize(new Vector3());
    const rays=Array.from({length:20},(_,i)=>new Raycaster(new Vector3(center.x+(i%5-2)*size.x*.1,center.y+(Math.floor(i/5)-1.5)*size.y*.12,box.max.z+size.length()),new Vector3(0,0,-1)));
    const measure=()=>{const start=performance.now();const hits=rays.map(ray=>ray.intersectObject(mesh)[0]?.distance??null);return {ms:(performance.now()-start)/rays.length,hits};};
    const before=measure();const tree=new MeshBVH(geometry,{indirect:true,targetLeafSize:12});geometry.boundsTree=tree;mesh.raycast=acceleratedRaycast;rays.forEach(ray=>ray.firstHitOnly=true);const after=measure();
    if(after.hits.some((distance,i)=>distance===null?before.hits[i]!==null:Math.abs(distance-before.hits[i])>1e-6))throw new Error('Raycast result changed');
    entries.push({geometry,tree});report.push({name,triangles:geometry.index.count/3,beforeMs:before.ms,afterMs:after.ms,hitDistancesUnchanged:true});
  }
  const bytes=packSurfaceIndices(entries);await writeFile(new URL(`public/models/optimized/${name}.bvh`,root),bytes);console.log(JSON.stringify({name,bytes:bytes.length,meshes:entries.length}));
}
const reportUrl=new URL('docs/surface-raycast-performance.json',root),previous=JSON.parse(await readFile(reportUrl,'utf8').catch(()=> '[]'));
await writeFile(reportUrl,JSON.stringify([...previous.filter(item=>!names.includes(item.name)),...report],null,2)+'\n');console.log(JSON.stringify(report));
