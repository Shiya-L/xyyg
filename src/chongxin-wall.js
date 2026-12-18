import {BufferAttribute,BufferGeometry,FrontSide,Group,Mesh,MeshLambertMaterial,MeshStandardMaterial} from 'three';
import wall from './chongxin-wall.json' with {type:'json'};

// Native metres converted from Blender [x,y,z] to glTF/Three [x,z,-y].
// Original model retains every step, brick, beam, rail, window and wall collider.
// Drop the old decorative triangles, not the shared material or its other uses.
const expected=new Map([['04 Belt',4],['24 Accent',86],['30 Glass',84],['10 Steel',8],['25 Leaves',16],['26 Accent',20]]);
function removeOldPaint(teaching){
  const cuts=[],totals=new Map();
  let hasBody=false;
  teaching.traverse(o=>{
    if(!o.isMesh||Array.isArray(o.material)||!o.geometry.index)return;
    const geom=o.geometry,p=geom.getAttribute('position');
    if(o.material.name.startsWith('01 Brick') && p.count>6000)hasBody=true;
    const id=[...expected.keys()].find(k=>o.material.name.startsWith(k));
    if(!id)return;
    const index=geom.index.array,keep=[];
    const inOldPaint=j=>{
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
      return -53.984<x&&x< -53.974&&3.85<y&&y<13.1&&-103.01<z&&z< -93.39;
    };
    for(let t=0;t<index.length;t+=3){
      const a=index[t],b=index[t+1],c=index[t+2];
      if(!(inOldPaint(a)&&inOldPaint(b)&&inOldPaint(c)))keep.push(a,b,c);
    }
    const removed=(index.length-keep.length)/3;
    if(removed){
      cuts.push({o,keep,index});
      totals.set(id,(totals.get(id)||0)+removed);
    }
  });
  if(!hasBody||[...expected].some(([k,n])=>totals.get(k)!==n))return 0;
  for(const {o,keep,index} of cuts){
    const geometry=o.geometry.clone();
    geometry.setIndex(new BufferAttribute(new index.constructor(keep),1));
    o.geometry=geometry;
  }
  return [...totals.values()].reduce((n,k)=>n+k,0);
}

function read16(payload,signed){
  const bytes=Uint8Array.from(atob(payload),c=>c.charCodeAt(0));
  const view=new DataView(bytes.buffer);
  const out=signed?new Int16Array(bytes.length/2):new Uint16Array(bytes.length/2);
  for(let k=0;k<out.length;k++)out[k]=signed?view.getInt16(k*2,true):view.getUint16(k*2,true);
  return out;
}
function makeWall(){
  const group=new Group();
  group.name='崇信楼 · 七号楼实拍校名及东墙绘';
  group.position.set(-54,0,-93.25);
  const paints=new Map();
  const metal=new MeshStandardMaterial({color:0x817c66,metalness:.43,roughness:.42,side:FrontSide});
  for(const spec of wall){
    const i=read16(spec.i,false),p=read16(spec.p,true),a=new Float32Array(spec.v*3);
    if(i.length!==spec.tri*3||p.length!==spec.v*4)throw Error('七号楼墙绘数据长度错误');
    const solid=spec.name.startsWith('Sign.');
    for(let j=0;j<spec.v;j++){
      a[j*3]=p[j*4+2]/20000;a[j*3+1]=p[j*4+1]/1000;a[j*3+2]=-p[j*4]/1000;
    }
    // The photos only provide empty outlines between pigments. Triangulated
    // faces have no visible backside; enforce the actual east-facing normal.
    if(!solid)for(let j=0;j<i.length;j+=3){
      const u=i[j]*3,v=i[j+1]*3,w=i[j+2]*3;
      if((a[v+1]-a[u+1])*(a[w+2]-a[u+2])-(a[v+2]-a[u+2])*(a[w+1]-a[u+1])<0)[i[j+1],i[j+2]]=[i[j+2],i[j+1]];
    }
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new BufferAttribute(a,3));
    geometry.setIndex(new BufferAttribute(i,1));geometry.computeVertexNormals();
    if(!solid&&!paints.has(spec.color))paints.set(spec.color,new MeshLambertMaterial({
      color:Number.parseInt(spec.color,16),side:FrontSide,polygonOffset:true,polygonOffsetFactor:-.75,polygonOffsetUnits:-1
    }));
    const decal=new Mesh(geometry,solid?metal:paints.get(spec.color));
    decal.name='崇信楼东墙 · '+spec.name;
    decal.castShadow=solid;decal.receiveShadow=true;
    group.add(decal);
  }
  return group;
}

export function registerChongxinWall(teaching){
  if(teaching.userData.chongxinWall)return teaching.userData.chongxinWall;
  // Construct first so a load error cannot erase the existing artwork.
  const newWall=makeWall();
  const removed=teaching.userData.chongxinOldPaintRemoved||removeOldPaint(teaching);
  if(!removed){
    // Unexpected source mesh: don't layer art over a different or updated wall.
    console.warn('崇信楼：保留原端墙，未匹配到旧墙绘的完整三角片');
    return false;
  }
  teaching.add(newWall);
  teaching.userData.chongxinWall={removed,drawBatches:newWall.children.length};
  return teaching.userData.chongxinWall;
}
