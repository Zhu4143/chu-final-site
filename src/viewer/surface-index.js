import {MeshBVH,acceleratedRaycast} from 'three-mesh-bvh';

/** Binary sidecar: prebuilt on disk, no BVH construction or triangle walking during a click. */
export function packSurfaceIndices(entries){
  let offset=0;const chunks=[];
  const header=entries.map(({geometry,tree})=>{
    const data=MeshBVH.serialize(tree,{cloneBuffers:false});
    const append=array=>{const view=new Uint8Array(array.buffer??array,array.byteOffset??0,array.byteLength);const part={offset,length:view.byteLength};chunks.push(view);offset+=view.byteLength;return part;};
    return {positions:geometry.attributes.position.count,indices:geometry.index.count,roots:data.roots.map(append),indirect:append(data.indirectBuffer),indirectType:data.indirectBuffer.constructor.name};
  });
  const json=new TextEncoder().encode(JSON.stringify(header)),padded=Math.ceil(json.length/4)*4;
  const result=new Uint8Array(4+padded+offset);new DataView(result.buffer).setUint32(0,padded,true);result.fill(32,4,4+padded);result.set(json,4);
  let cursor=4+padded;for(const chunk of chunks){result.set(chunk,cursor);cursor+=chunk.byteLength;}return result;
}
export function unpackSurfaceIndices(buffer){
  const length=new DataView(buffer).getUint32(0,true),base=4+length;
  return JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length))).map(entry=>({
    ...entry,version:1,roots:entry.roots.map(part=>buffer.slice(base+part.offset,base+part.offset+part.length)),
    indirectBuffer:entry.indirectType==='Uint16Array'?new Uint16Array(buffer,base+entry.indirect.offset,entry.indirect.length/2):new Uint32Array(buffer,base+entry.indirect.offset,entry.indirect.length/4),
  }));
}
export function applySurfaceIndices(model,entries){
  const used=new Set();
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;const geometry=mesh.geometry;
    const index=entries.findIndex((entry,i)=>!used.has(i)&&entry.positions===geometry.attributes.position.count&&entry.indices===geometry.index?.count);
    if(index<0)throw new Error('Surface index does not match supplied display geometry');
    used.add(index);geometry.boundsTree=MeshBVH.deserialize({...entries[index],index:geometry.index.array},geometry,{setIndex:false});mesh.raycast=acceleratedRaycast;
  });
}
export function accelerateSurfaceMeshes(model){model.traverse(mesh=>{if(mesh.isMesh&&mesh.geometry.boundsTree)mesh.raycast=acceleratedRaycast;});}
export async function loadSurfaceIndices(model,url){
  const response=await fetch(url);if(!response.ok)throw new Error('Surface index unavailable');
  applySurfaceIndices(model,unpackSurfaceIndices(await response.arrayBuffer()));
}
