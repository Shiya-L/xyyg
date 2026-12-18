import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {creativeFlightPose} from './walker.js';
import {SEATED_HIP} from './seating.js';
import tafiBytes from './assets/tafi/tafi-v7.glb';

// The campus build embeds the compressed GLB. Never fetch a sidecar asset,
// including when the HTML is opened directly from disk.
export async function loadTafi(scene){
  if(!globalThis.DecompressionStream)return null;
  try{
    const raw=new Blob([tafiBytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const {scene:model}=await new GLTFLoader().parseAsync(await new Response(raw).arrayBuffer(),'');
    return createTafi(scene,model);
  }catch(err){
    console.warn('Tafi V7 unavailable; keeping other characters playable.',err);
    return null;
  }
}

// The V7 skeleton is authored in metres with identity joint orientations.
// It faces +Z (left is +X); only the model turns to match the walker's -Z.
export function createTafi(scene,model){
  const root=new T.Group();
  root.name='Tafi V7';
  root.visible=false;
  model.rotation.y=Math.PI;
  root.add(model);
  const joints=new Map(),materials=new Set(),skirt=[];
  let meshCount=0;
  model.traverse(o=>{
    if(o.isBone)joints.set(o.name,o);
    if(!o.isMesh)return;
    meshCount++;
    o.castShadow=o.receiveShadow=false; // the campus shadow map is static
    if(o.isSkinnedMesh)o.frustumCulled=false;
    const index=o.morphTargetDictionary?.Seated;
    if(index!==undefined)skirt.push({weights:o.morphTargetInfluences,index});
    for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);
  });
  if(!meshCount||!skirt.length)throw Error('Incomplete Tafi V7 mesh or seated morph');
  const joint=name=>{
    const j=joints.get(name);
    if(!j)throw Error('Missing Tafi V7 joint: '+name);
    return j;
  };
  const hips=joint('Hips'),spine=joint('Spine'),head=joint('Head');
  const sides=['L','R'].map((s,i)=>({
    sign:i===0?1:-1,arm:joint('UpperArm'+s),elbow:joint('Forearm'+s),tail:joint('Tail'+s),
    thigh:joint('Thigh'+s),shin:joint('Shin'+s),foot:joint('Foot'+s),
  }));
  const hipY=hips.getWorldPosition(new T.Vector3()).y;
  // Use the painted vertex colours for a soft fill on the shadow side.
  // Adding an emissive colour to the white base material washes out the eyes.
  for(const m of materials){
    if(!m.isMeshStandardMaterial)continue;
    m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.12;');
    };
    m.customProgramCacheKey=()=> 'tafi-v7-vertex-fill';
  }
  scene.add(root);

  const {sin,cos,PI}=Math;
  const {clamp,smoothstep}=T.MathUtils;
  let action='idle',headPitch=0,headYaw=0;
  function look(pitch=0,yaw=0){
    head.rotation.set(headPitch-clamp(pitch*.55,-.30,.36),
      headYaw+clamp(Math.atan2(sin(yaw),cos(yaw)),-.64,.64),0,'YXZ');
  }
  function body(next,y,twist,lean,roll,nod){
    if((next==='sit')!==(action==='sit')){
      for(const {weights,index} of skirt)weights[index]=Number(next==='sit');
    }
    action=next;
    model.position.y=y;
    hips.rotation.y=twist;
    spine.rotation.set(lean,-twist*1.65,roll);
    headPitch=nod-lean*.72;
    headYaw=twist*.65;
    look();
  }
  function leg(side,thigh,knee,toe){
    side.thigh.rotation.x=thigh;
    side.shin.rotation.x=knee;
    side.foot.rotation.x=toe-thigh-knee;
  }
  // Ankle rise relative to rest. Lower the pelvis by the support leg's
  // rise, without recalculating a bounding box over the entire skin.
  function rise(side){
    const a=side.thigh.rotation.x,b=a+side.shin.rotation.x;
    const u=side.shin.position,v=side.foot.position;
    return u.y*(cos(a)-1)-u.z*sin(a)+v.y*(cos(b)-1)-v.z*sin(b);
  }
  function pose(phase,gain,jump=-1,sprinting=false){
    // The shared walker emits eight radians per metre. Longer cycles keep
    // this jointed gait readable at the campus's fast travel speeds.
    const cycle=phase*.27;
    const air=jump>=0?sin(PI*jump):0;
    const strength=smoothstep(gain,0,.40)*(1-air);
    const swing=sin(cycle)*strength;
    const run=sprinting?1:0;
    for(const side of sides){
      const s=side.sign,wave=s*swing;
      const lift=Math.max(0,s*cos(cycle))**2*strength;
      const bend=(.66+.33*run)*lift;
      side.arm.rotation.set(wave*(.38+.22*run)-.57*air,0,s*(.08*run*strength+.23*air));
      side.elbow.rotation.set(-.11*strength-.31*run*strength-.39*air,0,-s*.09*strength);
      side.tail.rotation.set(.14*strength+.24*air+.06*wave,0,s*(.04*strength+.09*air)+swing*.063);
      leg(side,-wave*(.32+.11*run)-.38*bend-(.39+s*.16)*air,
        .065*strength+bend+(.62+s*.12)*air,(.09+.07*run)*lift+.20*air);
    }
    const drop=Math.min(rise(sides[0]),rise(sides[1]))*(1-air);
    body(jump>=0?'jump':gain>.095?(sprinting?'run':'walk'):'idle',
      -drop,-swing*.107,(.046+.07*run)*strength+.08*air,-swing*.046,-.047*air);
  }
  function sitPose(){
    // main.js places the shared root SEATED_HIP below the seat surface.
    // Leave room for the thighs and fold the skirt over the bent knees.
    body('sit',SEATED_HIP+.06-hipY,0,.061,0,.01);
    for(const side of sides){
      const s=side.sign;
      side.arm.rotation.set(-.27,0,-s*.13);
      side.elbow.rotation.set(-.72,0,-s*.51);
      side.tail.rotation.set(.07,0,s*.03);
      leg(side,-1.44,1.47,0);
    }
  }
  function flyPose(phase,motion){
    const f=creativeFlightPose(phase,motion);
    body('fly',0,0,f.lean,0,-.069*motion);
    for(let i=0;i<sides.length;i++){
      const side=sides[i],s=side.sign;
      side.arm.rotation.set(f.arms[i],0,s*(.12+.20*motion));
      side.elbow.rotation.set(-.19,0,0);
      side.tail.rotation.set(.1+.31*motion+.047*sin(phase),0,s*(.061+.09*motion));
      leg(side,f.legs[i],.14+.10*motion,.24+.19*motion);
    }
  }
  function hugPose(w,spread){
    for(const side of sides){
      const a=side.arm.rotation,e=side.elbow.rotation,s=side.sign;
      // Tafi's authored front is +Z; turn only the upper limbs.
      a.x+=(-1.12-a.x)*w;a.z+=(s*(.30+.26*spread)-a.z)*w;
      e.x+=(-.27-e.x)*w;e.y+=(-s*(.94-.51*spread)-e.y)*w;
    }
  }
  return {root,hugPose,meshCount,boneCount:joints.size,get action(){return action},pose,sitPose,flyPose,look};
}
