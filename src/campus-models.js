import {MODELS,MODEL_SIZES} from './asset-manifest.js';
import {loadGlb} from './gltf-loader.js';

export const ZONE_LABELS={
  main:'行政楼',teaching:'六号楼与七号楼',mainGate:'南正门',
  sport:'运动区设施',gate:'门内大屏与读报栏',classroom:'十九班内景',
  chongliPlinth:'崇礼楼南廊石柱脚'
};
const modelKey=id=>id==='chongliPlinth'?'chongli-plinth':id==='mainGate'?'main-gate':id;

export function isLegacyModels(){
  return new URLSearchParams(location.search).get('models')==='legacy';
}

export function hasModelZone(id){
  return !isLegacyModels()&&!!MODELS[modelKey(id)];
}

async function fetchZone(id,onProgress){
  const key=modelKey(id);
  const url=MODELS[key];
  if(!url)return null;
  const {scene}=await loadGlb(url,onProgress,MODEL_SIZES[key]||0);
  if(!scene.getObjectByProperty('isMesh',true))throw Error('空模型');
  scene.name='实景 · '+(ZONE_LABELS[id]||id);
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

const zonePromises=new Map();
export function loadCampusZone(id,onProgress){
  if(!hasModelZone(id))return Promise.resolve(null);
  if(!zonePromises.has(id)){
    zonePromises.set(id,fetchZone(id,onProgress).catch(e=>{
      console.warn((ZONE_LABELS[id]||id)+'：加载失败',e);
      zonePromises.delete(id);
      return null;
    }));
  }
  return zonePromises.get(id);
}

export function loadPlinthModel(){
  return loadCampusZone('chongliPlinth');
}

export function loadClassroomModel(onProgress){
  return loadCampusZone('classroom',onProgress);
}
