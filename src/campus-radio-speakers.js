import {Group,Vector3,Quaternion} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import embeddedHorn from './assets/campus-pa-horn.glb';

// Art-directed fixtures in the virtual map; not a survey of real equipment.
// Values are virtual lamp attachment points and listener-facing yaw.
const MOUNTS=[
 {name:'中心广场',pivot:[41.4,4.43,-78.2],heading:1.17},
 {name:'运动区',pivot:[-153.23,3.92,-83.10],heading:Math.PI/2},
 {name:'校园生活区',pivot:[182,4.42,-40],heading:Math.PI/2},
 {name:'图书馆外',pivot:[-51,4.42,-207],heading:1.78},
 {name:'广场另一侧',pivot:[11,4.39,-173.30],heading:Math.PI},
 {name:'生活区另一侧',pivot:[182,4.42,-194],heading:Math.PI/2},
 {name:'公共景观路',pivot:[104.7,3.60,-253.49],heading:Math.PI},
 {name:'校门内侧',pivot:[-18.60,4.65,-.590],heading:0},
 {name:'运动场西看台',pivot:[-251.83,9.47,-92.14],heading:-Math.PI/2}
];

export async function loadRadioHorn(){
 try{
   const bytes=await new Response(new Blob([embeddedHorn]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   const {scene}=await new GLTFLoader().parseAsync(bytes,'');
   const horn=scene.getObjectByName('PA_Horn'),unit=scene.getObjectByName('PA_Pole_Horn');
   if(!unit||!horn||!horn.getObjectByName('AcousticEmitter')||!horn.getObjectByProperty('isMesh',true))throw Error('PA mount node missing');
   return {horn,unit};
 }catch(e){console.warn('校园广播模型未载入，保留空间音源。',e);return null;}
}
export function mountRadioSpeakers(scene,template,world){
 const installations=new Group();installations.name='校园广播 · Blender 室外号筒';scene.add(installations);
 return MOUNTS.map(({name,pivot,heading,standalone=false})=>{
   const hull=new Group();hull.name='广播喇叭 · '+name;hull.position.set(...pivot);if(standalone)hull.position.y=world.walkHeight(pivot[0],pivot[2])+pivot[1];hull.rotation.y=heading;installations.add(hull);
   const horn=(standalone?template?.unit:template?.horn)?.clone(true);
   if(horn){
     // The source .blend also includes a standalone pole for editability.
     // A mounted horn reuses the already present pole in the playable scene.
     horn.position.set(0,0,0);hull.add(horn);
     horn.traverse(obj=>{if(obj.isMesh){obj.castShadow=false;obj.receiveShadow=true;}});
   }
   const emitter=horn?.getObjectByName('AcousticEmitter');
   const position=emitter?emitter.getWorldPosition(new Vector3()):hull.localToWorld(new Vector3(0,standalone?3.18:.03,-.77));
   const direction=new Vector3(0,0,-1).applyQuaternion(emitter?emitter.getWorldQuaternion(new Quaternion()):hull.quaternion);
   return {name,position,direction,art:!!emitter};
 });
}
