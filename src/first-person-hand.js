import * as T from 'three';
import {MODELS,MODEL_SIZES} from './asset-manifest.js';
import {loadGlb} from './gltf-loader.js';
import {sampleConsumePose,createConsumeParticles} from './first-person-consume-pose.js';
import {consumeReach} from './consume-world-pose.js';
import {SKYDIVE_ITEM} from './skydive-display.js';
import {emeraldHands} from './emerald-hands.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const ZERO=[0,0,0];
export async function loadFirstPersonArm(){
  try{
    const url=MODELS['fp-right-arm'];
    if(!url)return null;
    const {scene}=await loadGlb(url,null,MODEL_SIZES['fp-right-arm']||0);
    const root=scene.getObjectByName('FP_RightArm'),grip=root?.getObjectByName('Grip');
    if(!root||!grip||!root.getObjectByProperty('isMesh',true))throw Error('Missing first-person arm mount');
    scene.updateMatrixWorld(true);
    const anchor=scene.worldToLocal(grip.getWorldPosition(V()));
    return {root:scene,grip,anchor};
  }catch(err){console.warn('保留原有物品显示：第一人称右臂未载入',err);return null;}
}
const sleevePalettes={
  classic:{sleeve:'#28a9b6',trim:'#208b98',cuff:'#30b9c3',seam:'#257d84'},
  summer:{sleeve:'#eef2f7',trim:'#8ec5de',cuff:'#d9e6ee',seam:'#c5d8e8'},
  winter:{sleeve:'#233758',trim:'#9f2634',cuff:'#172942',seam:'#8e9db8'}
};
const summerSource=Object.entries(sleevePalettes.summer).map(([key,value])=>[key,new T.Color(value)]);
function originalTint(source){
  let best='sleeve',bestS=1,error=Infinity;
  for(const [label,c] of summerSource){
    const sh=(source.r*c.r+source.g*c.g+source.b*c.b)/(c.r*c.r+c.g*c.g+c.b*c.b);
    const d=(source.r-c.r*sh)**2+(source.g-c.g*sh)**2+(source.b-c.b*sh)**2;
    if(d<error){error=d;best=label;bestS=sh;}
  }
  return [best,bestS];
}
export function createFirstPersonHands(renderer,canvas,native,avatars){
  if(!native)return {ready:false,draw(){},registerAvatar(){}};
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.018,6);
  const hand=new T.Group(),contact=new T.Group(),mount=new T.Group(),effectRoot=new T.Group();
  scene.add(hand,effectRoot);
  hand.add(native.root);
  native.grip.add(contact);
  contact.add(mount);
  scene.add(new T.HemisphereLight(0xf1f7ff,0x71574b,1.55));
  const key=new T.DirectionalLight(0xfff2e4,1.68);key.position.set(-1.6,2.4,.5);scene.add(key);
  const fill=new T.DirectionalLight(0xdee9ff,.36);fill.position.set(.9,-.3,1.7);scene.add(fill);
  const sleeves=[];
  native.root.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=false;o.receiveShadow=false;
    const mats=Array.isArray(o.material)?o.material:[o.material];
    const ca=o.geometry.getAttribute('color');
    if(!ca||!mats.some(m=>m.name==='FP_Sleeve'))return;
    const original=[],bands=[];
    const tint=new T.Color();
    for(let i=0;i<ca.count;i++){
      tint.setRGB(ca.getX(i),ca.getY(i),ca.getZ(i));
      original.push([tint.r,tint.g,tint.b]);bands.push(originalTint(tint));
    }
    o.geometry=o.geometry.clone();
    const attr=new T.Float32BufferAttribute(original.flat(),3);
    o.geometry.setAttribute('color',attr);
    sleeves.push({attr,original,bands});
  });
  let lastSkin='',kind='',object=null,itemMouth=V(),itemCenter=V(),itemSize=V(),itemScale=1,samples=[];
  const local=V(),basis=V(),contactRotation=new T.Quaternion();
  const fit=new T.Box3(),carriedBounds=new T.Box3();
  const aim=V(),relative=V(),end=V();
  const particles=createConsumeParticles({THREE:T,parent:effectRoot,duration:.76});
  function wardrobe(name){
    if(name===lastSkin)return;
    lastSkin=name;
    const colors=Object.fromEntries(Object.entries(sleevePalettes[name]||sleevePalettes.classic).map(([k,v])=>[k,new T.Color(v)]));
    for(const {attr,original,bands} of sleeves){
      for(let i=0;i<attr.count;i++){
        const [tag,shade]=bands[i],c=colors[tag];
        if(name==='summer')attr.setXYZ(i,...original[i]);
        else attr.setXYZ(i,c.r*shade,c.g*shade,c.b*shade);
      }
      attr.needsUpdate=true;
    }
  }
  function swap(next,make){
    if(next===kind)return;
    kind=next;mount.clear();contact.position.set(0,0,0);object=next?make(next):null;samples=[];
    if(!object)return;
    // The exact same decoded Blender mesh and materials as the marketplace
    // and inventory world object. Only its display-space parent changes.
    object.updateMatrixWorld(true);fit.setFromObject(object);
    fit.getCenter(itemCenter);fit.getSize(itemSize);
    const fromAsset=object.matrixWorld.clone().invert();
    object.traverse(mesh=>{
      const attr=mesh.geometry?.getAttribute('position');
      if(!mesh.isMesh||!attr)return;
      const m=fromAsset.clone().multiply(mesh.matrixWorld);
      for(let i=0;i<attr.count;i++){
        local.fromBufferAttribute(attr,i).applyMatrix4(m);
        samples.push(local.x,local.y,local.z);
      }
    });
    samples=new Float32Array(samples);
    itemMouth.set(itemCenter.x,fit.max.y-itemSize.y*.025,itemCenter.z);
    if(itemSize.y<.13)itemMouth.z=fit.min.z+itemSize.z*.26;
    mount.add(object);
  }
  function setData(mode,item,using,t=0,n=0){
    if(canvas.dataset.firstHand!==mode)canvas.dataset.firstHand=mode;
    if(canvas.dataset.firstHandItem!==item)canvas.dataset.firstHandItem=item;
    if(canvas.dataset.firstHandUsing!==using)canvas.dataset.firstHandUsing=using;
    const phase=t.toFixed(3),particles=String(n);
    if(canvas.dataset.firstHandPhase!==phase)canvas.dataset.firstHandPhase=phase;
    if(canvas.dataset.firstHandParticles!==particles)canvas.dataset.firstHandParticles=particles;
  }
  const emerald=avatars?emeraldHands(scene,native,avatars):null;
  function draw(frame,{aspect=1,skin='classic',character='steve',reduced=false}={}){
    if(!frame){
      setData('','','');
      particles.reset();
      return;
    }
    const {kind:item,form,consumePhase,inspection=0,make}=frame;
    wardrobe(skin);swap(item,make);
    if(aspect!==camera.aspect){camera.aspect=aspect;camera.updateProjectionMatrix();}
    const t=consumePhase;
    const look=item===SKYDIVE_ITEM;
    if(emerald)emerald.rig.visible=look;
    hand.visible=!look;
    const p=look?{offset:ZERO,rotation:ZERO}:sampleConsumePose(form,t,reduced);
    const [dx,dy,dz]=p.offset,[rx,ry,rz]=p.rotation;
    const halfY=.665*Math.tan(camera.fov*Math.PI/360),halfX=halfY*aspect;
    const portrait=aspect<1;
    // Bring the block sleeve inside the lower-right corner at both widest
    // and narrow portrait ratios, instead of cropping to a giant flat fist.
    const armScale=T.MathUtils.clamp(.57+(aspect-.51)*.158,.55,.755);
    hand.scale.setScalar(armScale);
    hand.rotation.set(.155+rx,-(portrait?.416:.369)+ry,-.265+rz,'YXZ');
    // Grip follows a screen-local curve independently of shoulder swivel.
    // Use aspect-relative sideways movement to avoid cropping on phones.
    aim.set(halfX*(item ? (portrait?.48:.54) : (portrait?.43:.50))+dx*Math.min(1,aspect*1.14),
      -halfY*(item ? .565 : .61)+dy,-.665+dz);
    relative.copy(native.anchor).multiply(hand.scale).applyQuaternion(hand.quaternion);
    hand.position.copy(aim).sub(relative);
    let visibleParticles=0;
    if(object&&look){
      emerald.pose(object,aspect,inspection,frame.drawPhase??1,reduced,character,frame.attack);
      particles.reset();
    }else if(object){
      itemScale=Math.min(portrait ? .80 : .96,(portrait ? halfX*.80 : halfX*.61)/Math.max(.025,itemSize.x));
      mount.rotation.set(...(p.itemRotation||ZERO),'YXZ');
      object.scale.setScalar(itemScale);
      object.position.set(-itemCenter.x*itemScale,
        -(fit.min.y+itemSize.y*(form==='drink' ? .36 : .42))*itemScale,-itemCenter.z*itemScale);
      if(item==='bread')object.rotation.y=.20;
      else if(item==='sandwich'||item==='onigiri')object.rotation.y=-.24;
      else object.rotation.y=0;
      // Match the actual projected rim to the inner flat hand face. Using
      // just the rest-pose width causes floating small snacks and penetration
      // by rotating broad items; reusable local points keep both in contact.
      contactRotation.copy(mount.quaternion).multiply(object.quaternion).invert();
      basis.set(1,0,0).applyQuaternion(contactRotation);
      let edge=-Infinity;
      for(let i=0;i<samples.length;i+=3)edge=Math.max(edge,samples[i]*basis.x+samples[i+1]*basis.y+samples[i+2]*basis.z);
      local.copy(object.position).applyQuaternion(mount.quaternion);
      contact.position.x=.033-(edge*itemScale+local.x);
      hand.updateMatrixWorld(true);
      const reach=consumeReach(form,t);
      if(reach){
        // Guide the physical mouth of the bottle rather than the hand origin.
        // The camera sits at the eye, not the lips; the sip finishes below it.
        end.copy(itemMouth);object.localToWorld(end);
        const targetX=Math.min(.060,halfX*.28), targetY=form==='drink'?-.126:-.141;
        local.set(targetX,targetY,-.443).sub(end).multiplyScalar(reach*(reduced?.78:1));
        hand.position.add(local);hand.updateMatrixWorld(true);
      }
      carriedBounds.setFromObject(object);
      const near=carriedBounds.max.z+.355;
      if(near>0){hand.position.z-=near;hand.updateMatrixWorld(true);carriedBounds.setFromObject(object);}
      // The food goes below the avatar eyes. The HUD crosshair remains
      // readable even at the closest sip / bite on a tall viewport.
      if(carriedBounds.max.y>-.042&&carriedBounds.min.x<.067&&carriedBounds.max.x>-.067){
        hand.position.y-=carriedBounds.max.y+.042;hand.updateMatrixWorld(true);
      }
      end.copy(itemMouth);object.localToWorld(end);
      visibleParticles=particles.update(form,item,t,end,reduced);
    }else{
      mount.rotation.set(0,0,0);
      particles.reset();
    }
    setData(item?(look?'display':form==='supply'?'supply':form==='drink'?'drink':'food'):'empty',item,t>0?(form==='drink'?'drink':'eat'):'',t,visibleParticles);
    // Render after weather and the world. Reset depth only for this next
    // independent draw: do not clear color, change the world camera, or
    // retain a renderer setting for any subsequent world frame.
    const oldAuto=renderer.autoClear,oldShadows=renderer.shadowMap.autoUpdate;
    renderer.autoClear=false;renderer.shadowMap.autoUpdate=false;
    try{renderer.clearDepth();renderer.render(scene,camera);}
    finally{renderer.shadowMap.autoUpdate=oldShadows;renderer.autoClear=oldAuto;}
  }
  return {ready:true,draw,registerAvatar(name,av){emerald?.registerAvatar(name,av);}};
}
