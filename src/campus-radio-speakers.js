import {Group,Vector3,Quaternion,InstancedMesh,Matrix4,Object3D} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import embeddedHorn from './assets/campus-pa-horn.glb';
import redWallHorn from '../blender/campus-radio/red-wall-pa.glb';
const parseCompressed=async data=>{
   const bytes=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   return (await new GLTFLoader().parseAsync(bytes,'')).scene;
};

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
   const [scene,wall]=await Promise.all([
     parseCompressed(embeddedHorn),
     parseCompressed(redWallHorn).catch(e=>{console.warn('壁挂广播模型未载入',e);return null;})
   ]);
   const horn=scene.getObjectByName('PA_Horn'),unit=scene.getObjectByName('PA_Pole_Horn');
   if(!unit||!horn||!horn.getObjectByName('AcousticEmitter')||!horn.getObjectByProperty('isMesh',true))throw Error('PA mount node missing');
   return {horn,unit,wall};
 }catch(e){console.warn('校园广播模型未载入，保留空间音源。',e);return null;}
}
export function mountRadioSpeakers(scene,template,world){
 const installations=new Group();installations.name='校园广播 · Blender 室外号筒';scene.add(installations);
 const outdoor=MOUNTS.map(({name,pivot,heading,standalone=false})=>{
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
 const wallRows=(world.paWalls??[]).flatMap((bank,index)=>bank.heights.map(height=>({...bank,height,index})));
 const parts=[];
 if(template?.wall){
   template.wall.updateMatrixWorld(true);
   template.wall.traverse(o=>{if(o.isMesh)parts.push(o)});
 }
 if(wallRows.length&&parts.length){
   const placement=new Object3D(),m=new Matrix4();
   for(const part of parts){
     const inst=new InstancedMesh(part.geometry,part.material,wallRows.length);
     inst.name='红色壁挂广播';
     inst.receiveShadow=true;inst.castShadow=false;
     for(let i=0;i<wallRows.length;i++){
       const a=wallRows[i];placement.position.set(a.x,a.height,a.z);
       placement.rotation.y=a.heading;placement.updateMatrix();
       m.multiplyMatrices(placement.matrix,part.matrixWorld);
       inst.setMatrixAt(i,m);
     }
     inst.instanceMatrix.needsUpdate=true;inst.computeBoundingSphere();installations.add(inst);
   }
 }
 const walls=wallRows.map(a=>{
   const direction=new Vector3(-Math.sin(a.heading),0,-Math.cos(a.heading));
   const position=new Vector3(a.x,a.height-.025,a.z).addScaledVector(direction,.43);
   return {name:a.name,position,direction,acousticGroup:'wall-'+a.index,wall:true,art:!!parts.length};
 });
 return [...outdoor,...walls];
}
