import {MODELS,MODEL_SIZES} from './asset-manifest.js';
import {loadGlb} from './gltf-loader.js';

export function isLegacyGate(){
  return !MODELS['main-gate']||new URLSearchParams(location.search).get('gate')==='legacy';
}

// Keep the old south gate usable for side-by-side checks (?gate=legacy).
export async function loadMainGate(onProgress){
  if(isLegacyGate())return null;
  try{
    const {scene}=await loadGlb(MODELS['main-gate'],onProgress,MODEL_SIZES['main-gate']||0);
    if(!scene.getObjectByName('AR_MainGate_NameFront_LOD0'))throw new Error('missing name wall');
    scene.name='南正门 · Blender';
    scene.traverse(obj=>{
      if(!obj.isMesh)return;
      obj.castShadow=obj.receiveShadow=true;
      if(obj.material.map)obj.material.map.anisotropy=4;
    });
    return scene;
  }catch(error){
    console.warn('校门模型读取失败，已使用原版校门',error);
    return null;
  }
}
