import * as T from 'three';

// Idle pose, sip hold and repeated bite lift remain visual-only. The item
// timer, input, crumbs, and replenishment still belong to campus items.
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), rot=new T.Euler();
const ease=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x));
const cache=new WeakMap(),inv=new T.Matrix4(),world=new T.Matrix4(),point=V();
export function consumeReach(form,phase){
 if(!Number.isFinite(phase)||phase<=0||phase>=1)return 0;
 if(form==='drink')return ease((phase-.13)/.34)*ease((.94-phase)/.29);
 const entrance=ease((phase-.075)/.16)*ease((.89-phase)/.27);
 return entrance*(.80+.20*Math.cos((phase-.253)*Math.PI*2/.155));
}
function fitItem(item){
 let shape=cache.get(item);if(shape)return shape;
 const samples=[],box=new T.Box3();item.updateWorldMatrix(true,true);inv.copy(item.matrixWorld).invert();
 item.traverse(o=>{
  const p=o.geometry?.getAttribute('position');if(!o.isMesh||!p)return;
  world.multiplyMatrices(inv,o.matrixWorld);
  for(let i=0;i<p.count;i++){point.fromBufferAttribute(p,i).applyMatrix4(world);samples.push(point.x,point.y,point.z);box.expandByPoint(point);}
 });
 if(box.isEmpty())box.set(V(-.03,0,-.03),V(.03,.12,.03));
 shape={box,center:box.getCenter(V()),size:box.getSize(V()),samples:new Float32Array(samples)};
 cache.set(item,shape);return shape;
}
const P=V(),top=V(),grip=V(),lip=V(),origin=V(),rest=V(),grasp=V(),mouth=V(),delta=new T.Quaternion();
const ori=new T.Quaternion(),parentRot=new T.Quaternion(),rotInv=new T.Quaternion();
const from=V(),want=V(),joint=V(),wrist=V(),side=V(),elbow=V(),armEnd=V(),bend=V(),goal=V();
function faceOf(avatar){
 // Each preset is in actor-local coordinates, facing -Z. The face stop is
 // slightly in front of the nose/snout, not at the head bone pivot.
 const id=avatar.name.toLowerCase();
 if(id.includes('tafi'))return {mouth:[.018,1.205,-.286],front:-.276,id:'tafi'};
 if(id.includes('naiwa'))return {mouth:[.016,1.112,-.380],front:-.370,id:'naiwa'};
 return {mouth:[.014,1.322,-.224],front:-.211,id:'steve'};
}
function roomToFace(geometry,q,scale=1){
 const a=geometry.samples;let rear=-Infinity;
 for(let i=0;i<a.length;i+=3)rear=Math.max(rear,point.set(a[i],a[i+1],a[i+2]).applyQuaternion(q).z*scale);
 return Number.isFinite(rear)?rear:0;
}
function pointJoint(node,current,target){
 if(!node?.parent||current.lengthSq()<1e-10||target.lengthSq()<1e-10)return;
 from.copy(current).normalize();want.copy(target).normalize();
 delta.setFromUnitVectors(from,want);node.getWorldQuaternion(ori);
 node.quaternion.copy(node.parent.getWorldQuaternion(parentRot).invert().multiply(delta).multiply(ori));
 node.updateWorldMatrix(false,true);
}
function solveGrip(anchor,target){
 if(!anchor)return;
 const {arm,forearm,tip,wrist:hand}=anchor;
 arm.getWorldPosition(joint);
 hand.localToWorld(wrist.copy(tip));
 if(forearm&&arm!==forearm){
  forearm.getWorldPosition(elbow);
  const L=joint.distanceTo(elbow),S=elbow.distanceTo(wrist);
  if(L>.01&&S>.01){
   side.copy(target).sub(joint);const reach=Math.max(Math.abs(L-S)+.002,Math.min(L+S-.002,side.length()));side.normalize();
   const x=(L*L-S*S+reach*reach)/(2*reach),y=Math.sqrt(Math.max(0,L*L-x*x));
   bend.copy(elbow).sub(joint);bend.addScaledVector(side,-bend.dot(side));
   if(bend.lengthSq()<1e-7)bend.set(0,-1,0).addScaledVector(side,side.y);
   armEnd.copy(joint).addScaledVector(side,x).addScaledVector(bend.normalize(),y);
   pointJoint(arm,elbow.sub(joint),armEnd.sub(joint));
   forearm.getWorldPosition(elbow);hand.localToWorld(wrist.copy(tip));
   pointJoint(forearm,wrist.sub(elbow),want.copy(target).sub(elbow));return;
  }
 }
 pointJoint(arm,wrist.sub(joint),want.copy(target).sub(joint));
}
export function poseAvatarConsumable(avatar,anchor,stage,item,form,phase){
 const g=fitItem(item),f=faceOf(avatar),drink=form==='drink',u=consumeReach(form,phase);
 const h=g.size.y;
 // Where the fingers grip the side is lower than the rim/bite point.
 grip.set(g.center.x,g.box.min.y+h*(drink?.30:.38),g.center.z);
 top.set(g.center.x,g.box.max.y-h*.018,g.center.z);
 if(!drink)top.z=g.box.max.z-g.size.z*.13;
 rest.set(f.id==='steve'?.29:.23,f.id==='steve'?.89:.82,f.id==='naiwa'?-.48:-.32);
 if(anchor){
  solveGrip(anchor,avatar.localToWorld(goal.copy(rest)));
  anchor.wrist.localToWorld(rest.copy(anchor.tip));avatar.worldToLocal(rest);
 }
 // +X tilts the opening back toward the lips while the bottom stays below
 // and in front. A small inward roll shows this is a sip rather than a bite.
 rot.set((drink?1.04:.20)*u,.04*u,(drink?-.35:.15)*u,'YXZ');
 rotInv.setFromEuler(rot);
 origin.copy(rest).sub(P.copy(grip).applyQuaternion(rotInv));
 mouth.fromArray(f.mouth);
 lip.copy(origin).add(P.copy(top).applyQuaternion(rotInv)).lerp(mouth,u);
 origin.copy(lip).sub(P.copy(top).applyQuaternion(rotInv));
 // Compare the whole oriented mesh to the avatar-front plane instead of
 // merely checking the cap or hand. Softly separate geometry/face by 2 cm.
 const rear=origin.z+roomToFace(g,rotInv);
 origin.z-=Math.max(0,rear-(f.front-.02));
 grasp.copy(origin).add(P.copy(grip).applyQuaternion(rotInv));
 if(anchor)solveGrip(anchor,avatar.localToWorld(goal.copy(grasp)));
 stage.position.copy(avatar.localToWorld(origin));stage.quaternion.copy(avatar.getWorldQuaternion(ori).multiply(rotInv));stage.scale.setScalar(1);
}
export function poseFallbackConsumable(camera,stage,item,form,phase){
 const g=fitItem(item),u=consumeReach(form,phase),drink=form==='drink',scale=.73;
 rot.set((drink?.91:.26)*u,0,-.10-.16*u,'YXZ');rotInv.setFromEuler(rot);
 const targetZ=-Math.max(.43,camera.near+.08);
 top.set(g.center.x,g.box.max.y,g.center.z);
 origin.set(.215-.154*u,-.205+.071*u,-.59);
 lip.copy(origin).add(P.copy(top).multiplyScalar(scale).applyQuaternion(rotInv));
 mouth.set(.048,-.133,-.45);lip.lerp(mouth,u);origin.copy(lip).sub(P.copy(top).multiplyScalar(scale).applyQuaternion(rotInv));
 origin.z-=Math.max(0,origin.z+roomToFace(g,rotInv,scale)-targetZ);
 stage.position.copy(origin.applyQuaternion(camera.quaternion).add(camera.position));
 stage.quaternion.copy(camera.quaternion).multiply(rotInv);stage.scale.setScalar(scale);
}
