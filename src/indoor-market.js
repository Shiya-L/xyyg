import * as T from 'three';
import geometry from './assets/campus-indoor-shop-meshes.json' with {type:'json'};

// Designed for the game in a public residential-zone retail strip. This is not
// a survey, floor plan or assertion about an actual school shop or dormitory.
export const MARKET={x:203.5,z:-172.15,base:.145,w:8.8,d:6.6,roof:3.45,name:'男生宿舍区小卖部'};
const {x,z,w,d,base,roof}=MARKET;
export const marketMask={x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,ceiling:base+roof-.13};
export const inMarket=(xx,zz,margin=0)=>Math.abs(xx-x)<w/2-margin&&Math.abs(zz-z)<d/2-margin;
export const marketRoofAt=(xx,zz)=>inMarket(xx,zz)?base+roof:0;
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;

function unpack(parts,cache){
 const out=new T.Group();
 for(const [key,buff] of Object.entries(parts)){
  const buf=new T.BufferGeometry();
  const pos=Float32Array.from(new Int16Array(un64(buff.pos)),v=>v*geometry.quantization);
  buf.setAttribute('position',new T.BufferAttribute(pos,3));buf.setIndex(new T.BufferAttribute(new Uint16Array(un64(buff.idx)),1));
  buf.computeVertexNormals();buf.computeBoundingSphere();let mat=cache.get(key);
  if(!mat){
   const glass=geometry.transparent?.[key]??0;
   mat=new T.MeshStandardMaterial({color:'#'+geometry.palette[key],roughness:glass?.19:.7,metalness:glass?.08:.015,transparent:!!glass,opacity:glass||1,depthWrite:!glass});
   if(geometry.emissive?.[key]){ mat.emissive.copy(mat.color);mat.emissiveIntensity=geometry.emissive[key]; }
   cache.set(key,mat);
  }
  const mesh=new T.Mesh(buf,mat);mesh.name=key;mesh.receiveShadow=!mat.transparent;out.add(mesh);
 }
 return out;
}
function label(parent,lines,xx,yy,zz,width,height,{yaw=0,bg='#214e47',ink='#fff9e9',size=60}={}){
 const c=document.createElement('canvas'),res=1280;c.width=res;c.height=Math.round(res*height/width);const ctx=c.getContext('2d');
 ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';
 for(const [s,scale,y] of lines){ctx.font='650 '+Math.round(size*scale)+'px "Microsoft YaHei", "Noto Sans CJK SC",sans-serif';ctx.fillText(s,c.width/2,c.height*y,c.width*.94);}
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const p=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:tex}));p.position.set(xx,yy,zz);p.rotation.y=yaw;parent.add(p);return p;
}
export function mountMarket(k){
 const root=new T.Group(),materials=new Map();root.name='北区生活服务店 · Blender 建筑';root.position.set(x,base,z);k.scene.add(root);
 for(const [group,parts] of Object.entries(geometry.groups)){
  const o=unpack(parts,materials);o.name=group;if(group!=='indoorShell')o.userData.indoor=true;root.add(o);
 }
 label(root,[['校园小卖部',1,.51]],0,2.93,3.337,6.78,.445,{size:66,bg:'#214d49'});
 label(root,[['面点零食   /   日用纸品',1,.50]],0,2.155,-2.867,3.53,.206,{size:61,bg:'#70563e'});
 label(root,[['冷藏饮品',1,.52]],3.157,2.252,-.55,2.27,.177,{yaw:-Math.PI/2,size:72,bg:'#335969'});
 label(root,[['收银台',1,.50]],-4.111,1.64,.65,1.37,.199,{yaw:Math.PI/2,size:94,bg:'#214d49'});
 // Storefronts have two solid window bays, not a solid footprint. A modest
 // threshold stays flush to the paved approach and is traversed by normal WASD.
 const box=(xx,zz,ww,dd,h)=>k.block(x+xx,z+zz,ww,dd,base+h);
 box(-4.31,0,.18,6.6,3.38);box(4.31,0,.18,6.6,3.38);box(0,-3.21,8.75,.18,3.38);
 for(const side of [-1,1])box(2.70*side,3.22,3.40,.16,3.38);
 box(0,-2.77,4.6,.66,2.24);box(3.78,-.55,.89,3.07,2.25);box(-3.25,.65,1.52,1.80,1.18);
 k.walkSurfaces.push([x,z,w-.16,d-.12,base+.033]);
 return root;
}
export const storeTargets=[
 {direction:'z',p:-2.405,min:-2.29,max:2.29,sign:-1,label:'零食与日用品货架'},
 {direction:'x',p:3.31,min:-2.05,max:.98,sign:1,label:'冷藏饮品柜'},
 {direction:'x',p:-2.46,min:-.25,max:1.55,sign:-1,label:'收银台'}
];
