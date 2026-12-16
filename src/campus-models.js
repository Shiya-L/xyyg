import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
// Generated meshes are in metres, not local coordinates. build.mjs embeds their
// compressed bytes in the single-file application; no server or model fetch.
import gate from '../blender/gate/gate.glb';
import main from '../blender/main/main.glb';
import teaching from '../blender/teaching/teaching.glb';
import sport from '../blender/sport/sport.glb';
import classroom from '../blender/classroom/classroom.glb';
import chongliPlinth from '../blender/campus-ref-dec15/arcade/chongli-plinth.glb';
const assets={gate,main,teaching,sport,classroom,chongliPlinth};
const zones={
  gate:'门内大屏与读报栏',main:'行政楼',teaching:'六号楼与七号楼',
  sport:'运动区设施',classroom:'十九班内景',chongliPlinth:'崇礼楼南廊石柱脚'
};

async function loadZone(id,data){
  const unpack=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
  const {scene}=await new GLTFLoader().parseAsync(await new Response(unpack).arrayBuffer(),'');
  if(!scene.getObjectByProperty('isMesh',true))throw Error('空模型');
  scene.name='实景 · '+zones[id];
  scene.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    if(m.map)m.map.anisotropy=4;
    if(m.transparent)m.depthWrite=false;
    o.castShadow=id!=='classroom'&&!m.transparent;
    o.receiveShadow=!m.isMeshBasicMaterial;
    // The classroom is shaded by two solid floors in the campus shadow map.
    // Keep the soft reflected light of the other furniture, without a dynamic lamp.
    if(id==='classroom'&&m.emissive&&m.emissive.getHex()===0){
      m.emissive.copy(m.color);
      m.emissiveMap=m.map;
      m.emissiveIntensity=.29;
    }
  });
  return scene;
}

export async function loadCampusModels(){
  // A failed asset should not remove the other four buildings, or stop walking.
  if(!globalThis.DecompressionStream||new URLSearchParams(location.search).get('models')==='legacy')return {};
  const entries=await Promise.all(Object.entries(assets).map(async([id,bytes])=>{
    try{return [id,await loadZone(id,bytes)]}
    catch(e){console.warn(zones[id]+'：使用简化模型',e);return [id,null]}
  }));
  return Object.fromEntries(entries.filter(([,scene])=>scene));
}
