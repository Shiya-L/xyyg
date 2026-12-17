import {MODELS} from './asset-manifest.js';
import {loadGlb} from './gltf-loader.js';

const zones={
  gate:'门内大屏与读报栏',main:'行政楼',teaching:'六号楼与七号楼',
  sport:'运动区设施',classroom:'十九班内景',chongliPlinth:'崇礼楼南廊石柱脚'
};
const coreIds=['gate','main','teaching','sport','chongliPlinth'];
const modelKey=id=>id==='chongliPlinth'?'chongli-plinth':id;

async function loadZone(id,onProgress){
  const url=MODELS[modelKey(id)];
  if(!url)return null;
  const {scene}=await loadGlb(url,onProgress);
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

export function isLegacyModels(){
  return new URLSearchParams(location.search).get('models')==='legacy';
}

export async function loadCoreCampusModels(onZoneProgress){
  // A failed asset should not remove the other buildings, or stop walking.
  if(isLegacyModels())return {};
  const entries=await Promise.all(coreIds.map(async id=>{
    try{
      return [id,await loadZone(id,onZoneProgress?(l,t)=>onZoneProgress(id,l,t):undefined)];
    }catch(e){
      console.warn(zones[id]+'：使用简化模型',e);
      return [id,null];
    }
  }));
  return Object.fromEntries(entries.filter(([,scene])=>scene));
}

let classroomPromise=null;
export function loadClassroomModel(){
  if(isLegacyModels()||!MODELS.classroom)return Promise.resolve(null);
  if(!classroomPromise){
    classroomPromise=loadZone('classroom').catch(e=>{
      console.warn(zones.classroom+'：加载失败',e);
      classroomPromise=null;
      return null;
    });
  }
  return classroomPromise;
}
