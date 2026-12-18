// All leaves are real Blender meshes. Only their hinge transform and collisions are dynamic.
import * as T from 'three';
const doors=[],hits=[],caster=new T.Raycaster(),focus=new T.Vector2(0,0);
const LIMIT=Math.PI*0.485;
function distSeg(x,z,door,angle){
  const c=Math.cos(angle),s=-Math.sin(angle),dx=x-door.x,dz=z-door.z;
  const u=Math.max(0,Math.min(door.width,dx*c+dz*s));
  return Math.hypot(dx-u*c,dz-u*s);
}
export function registerClassDoor(scene,asset,id,center,z,dir,width,initial=0){
  const parent=new T.Group();parent.name=id;
  const x=center-width/2;
  parent.position.set(x,.15,z);
  const mesh=asset.clone(true);mesh.position.set(0,0,0);mesh.scale.x=width;parent.add(mesh);scene.add(parent);
  const d={id,hinge:parent,x,z,width,dir,a:initial*LIMIT,want:initial*LIMIT,blocked:false};
  parent.rotation.y=-dir*d.a;
  parent.traverse(o=>{if(o.isMesh){o.userData.classDoor=d;hits.push(o)}});
  parent.updateMatrixWorld(true);doors.push(d);
}
export function resetClassDoors(){doors.length=hits.length=0}
export function classDoorHeight(x,z){
  for(const d of doors){
    if(Math.abs(x-d.x)>2||Math.abs(z-d.z)>2)continue;
    if(distSeg(x,z,d,-d.dir*d.a)<.315)return 2.50;
  }
  return 0;
}
export function pickClassDoor(camera,reach=2.7){
  if(!hits.length)return null;
  // Limit the ray list to nearby doors without excluding third-person views.
  camera.updateMatrixWorld();caster.setFromCamera(focus,camera);caster.far=reach;
  const near=hits.filter(o=>{const d=o.userData.classDoor;return Math.hypot(camera.position.x-d.x,camera.position.z-d.z)<reach+2});
  const h=caster.intersectObjects(near,false)[0];if(!h)return null;
  const d=h.object.userData.classDoor;
  return {distance:h.distance,point:h.point,prompt:d.want>.1?'E · 关教室门':'E · 开教室门',id:d.id,
    activate(){d.want=d.want>.1?0:LIMIT;d.blocked=false;return true}};
}
export function updateClassDoors(dt,walker){
  let changed=false;
  for(const d of doors){
    const delta=d.want-d.a;if(Math.abs(delta)<1e-6)continue;
    const step=Math.sign(delta)*Math.min(Math.abs(delta),Math.min(.085,Math.max(0,dt))*2.55);
    const next=d.a+step;
    if(walker&&distSeg(walker.x,walker.z,d,-d.dir*next)<.32){
      if(delta<0)d.want=LIMIT; // release rather than closing on a standing player
      continue;
    }
    d.a=next;d.hinge.rotation.y=-d.dir*next;d.hinge.updateMatrixWorld(true);changed=true;
  }
  return changed;
}
