import * as T from 'three';
import {registerClassDoor,resetClassDoors} from './class-door-control.js';
import {class19Furniture,mountClass19Furniture} from './class19-furniture.js';
import {nativeClassroomFinish} from './classroom-finish.js';
export const groundBays=z=>z===-58?[66,90,114,138]:z===-99?[78,90,114,138]:[];
function bounds(x,z,w,d,h){return new T.Box3(new T.Vector3(x-w/2,.15,z-d/2),new T.Vector3(x+w/2,h+.15,z+d/2))}
export function fitClassroomWings(k,rooms,asset,reference){
  const room=asset?.getObjectByName('CR_ROOM_TEMPLATE'),leaf=asset?.getObjectByName('CR_LEAF_TEMPLATE');
  if(!room||!leaf)return false;
  resetClassDoors();room.updateWorldMatrix(true,true);
  const points=[],furniture=[],from19=class19Furniture(reference);
  for(const [b,z] of [[1,-58],[2,-99]]){
    for(const [j,x] of groundBays(z).entries()){
      const old=b===2&&x===78;
      for(const s of [-1,1])registerClassDoor(k.scene,leaf,'ClassDoor_'+b+'_'+(j+1)+'_'+(s<0?'W':'E'),x+s*4.55,z+(old?5.651*12/11.5:5.9),1,old?1.56:1.49);
      if(old)continue;
      points.push([x,.15,z]);
      const r={x0:x-5.80,x1:x+5.80,z0:z-5.79,z1:z+5.79,seats:[],occluders:[]};rooms.push(r);
      k.walkSurfaces.push([x,z,11.9,12.05,.158],[x+5.20,z,1.22,8.22,.325]);
      for(const s of [-1,1])k.block(x+s*5.92,z,.16,11.98,3.95);
      k.block(x,z-5.90,11.85,.19,3.95);
      for(const [l,h] of [[-5.91,-5.34],[-3.76,3.76],[5.34,5.91]])k.block(x+(l+h)/2,z+5.9,h-l,.19,3.95);
      k.block(x+4.80,z-.22,.68,1.88,1.30);
      for(const xx of [-3.9,-2.29,-.68,.93,2.54])for(const yy of [-4.35,-3.40,-1.48,-.53,1.70,2.65,4.16]){
        const dx=x+xx,dz=z-yy,cx=dx-.53;
        k.block(dx,dz,.55,.79,.99);k.block(cx,dz,.42,.43,.95);
        // Preserve every registered place, heading and obstacle footprint.
        // Only the shown furniture and its seat-pick/occlusion heights change.
        if(from19)furniture.push([dx,cx,.15,dz]);
        const top=from19? .15+.4645 : .626;
        const hit=from19? bounds(cx,dz,.368+.09,.389+.08,.4645+.075) : bounds(cx,dz,.47,.49,.845);
        r.occluders.push(from19?bounds(dx,dz,.5,.74,.795):bounds(dx,dz,.55,.79,.84));
        r.seats.push({id:'wing-'+b+'-'+(j+1)+'-'+(r.seats.length+1),x:cx,z:dz,top,yaw:-Math.PI/2,hit});
      }
    }
  }
  // Existing west demo's *actual* doorway is on the north gallery; preserve orientation.
  for(const s of [-1,1])registerClassDoor(k.scene,leaf,'ClassDoor_existing_demo_'+s,-74+s*4.55,-57.75-5.651,-1,1.56);
  const offset=new T.Matrix4(),tmp=new T.Matrix4();
  room.traverse(o=>{if(!o.isMesh||from19&&/^Desk_and_chair_rows|^Desk and chair rows/.test(o.name))return;
    const m=new T.InstancedMesh(o.geometry,nativeClassroomFinish(o),points.length);
    m.name='室内 · Classroom wings · '+o.name;m.userData.indoor=true;
    points.forEach((p,i)=>{tmp.multiplyMatrices(offset.makeTranslation(...p),o.matrixWorld);m.setMatrixAt(i,tmp)});
    m.computeBoundingSphere();m.receiveShadow=true;m.castShadow=false;k.scene.add(m);
  });
  if(from19)mountClass19Furniture(k.scene,from19,furniture);
  return true;
}
