import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import gateBytes from './assets/main-gate.glb';

// Keep the old south gate usable on older browsers, and for side-by-side checks.
export async function loadMainGate(){
  if(new URLSearchParams(location.search).get('gate')==='legacy'||!globalThis.DecompressionStream)return null;
  try{
    const stream=new Blob([gateBytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const bytes=await new Response(stream).arrayBuffer();
    const {scene}=await new GLTFLoader().parseAsync(bytes,'');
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
