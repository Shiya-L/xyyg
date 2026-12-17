import {MODELS} from './asset-manifest.js';
import {loadGlb} from './gltf-loader.js';

// Keep the old south gate usable for side-by-side checks (?gate=legacy).
export async function loadMainGate(onProgress){
  const url=MODELS['main-gate'];
  if(!url||new URLSearchParams(location.search).get('gate')==='legacy')return null;
  try{
    const {scene}=await loadGlb(url,onProgress);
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
