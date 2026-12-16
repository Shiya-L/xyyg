// Merge Blender-generated visibility into the in-memory glTF, not the
// editable files. A changed mesh or a checkout without the cache builds
// with plain materials instead of mapping old vertex indices to new faces.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {basename} from 'node:path';
import {inflateSync} from 'node:zlib';

export async function lightMesh(file){
  const data=await readFile(file);
  const zone=basename(file,'.glb');
  if(!['gate','main','sport','teaching','classroom'].includes(zone))return data;
  let cache;
  try{cache=await readFile(new URL('./indirect/'+zone+'.ao',import.meta.url))}
  catch(e){if(e.code==='ENOENT')return data;throw e}
  if(!createHash('sha256').update(data).digest().equals(cache.subarray(0,32))){
    console.warn('Ambient data stale; plain materials:',zone);return data;
  }
  const n=data.readUInt32LE(12),g=JSON.parse(data.subarray(20,20+n));
  const values=inflateSync(cache.subarray(32));
  const binary=data.subarray(28+n);
  const rgb=Buffer.alloc(values.length*4,255);
  let k=0;
  for(const mesh of g.meshes)for(const p of mesh.primitives){
    if('COLOR_0' in p.attributes)throw Error('Cannot replace existing colours in '+zone);
    const count=g.accessors[p.attributes.POSITION].count;
    const view=g.bufferViews.push({buffer:0,byteOffset:binary.length+4*k,byteLength:4*count,byteStride:4,target:34962})-1;
    p.attributes.COLOR_0=g.accessors.push({bufferView:view,componentType:5121,count,type:'VEC3',normalized:true})-1;
    const m=g.materials[p.material],skip=m.extensions?.KHR_materials_unlit||m.alphaMode==='BLEND';
    for(let j=0;j<count;j++,k++){
      if(!skip)rgb.fill(255-Math.round(values[k]*3.26),k*4,k*4+3);
    }
  }
  if(k!==values.length)throw Error('Wrong visibility sample count: '+zone);
  g.buffers[0].byteLength=binary.length+rgb.length;
  const json=Buffer.from(JSON.stringify(g));
  const pad=Buffer.alloc((4-json.length%4)%4,32);
  const head=Buffer.from(data.subarray(0,20)),tail=Buffer.from(data.subarray(n+20,n+28));
  head.writeUInt32LE(json.length+pad.length,12);
  head.writeUInt32LE(28+json.length+pad.length+g.buffers[0].byteLength,8);
  tail.writeUInt32LE(g.buffers[0].byteLength,0);
  console.log('Baked visibility:',zone,k,'vertices');
  return Buffer.concat([head,json,pad,tail,binary,rgb]);
}
