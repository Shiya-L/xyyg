import * as T from 'three';

export const PI=Math.PI;
export const v=(x,y,z)=>new T.Vector3(x,y,z);
let state=1907;
export function rand(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
export function skipRand(steps){
  let a=1664525,c=1013904223,accA=1,accC=0,n=steps>>>0;
  while(n>0){
    if(n&1){accA=Math.imul(accA,a)>>>0;accC=(Math.imul(accC,a)+c)>>>0}
    c=Math.imul(a+1,c)>>>0;
    a=Math.imul(a,a)>>>0;
    n>>>=1;
  }
  state=(Math.imul(accA,state)+accC)>>>0;
}
export function canvasMap(w,h,paint){
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  paint(canvas.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}
export function kit(scene){
  const boxes=new T.BoxGeometry(), tube=new T.CylinderGeometry(1,1,1,12),
    ball=new T.SphereGeometry(1,12,8), vertical=new T.PlaneGeometry(),
    floor=new T.PlaneGeometry().rotateX(-PI/2);
  const batches=new Map(), plans=[],obstacles=[],walkSurfaces=[],paWalls=[], m=new T.Matrix4(), q=new T.Quaternion();
  let zone='';
  const setZone=z=>{zone=z};
  const mat=new T.MeshLambertMaterial(), flat=new T.MeshLambertMaterial(),
    glow=new T.MeshBasicMaterial();
  const axis=v(0,1,0);
  const shadeMap=canvasMap(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgba(22,30,29,.58)');g.addColorStop(.48,'rgba(30,32,22,.25)');g.addColorStop(1,'rgba(38,44,55,0)');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const shade=new T.MeshBasicMaterial({map:shadeMap,transparent:true,depthWrite:false});
  function push(geo,material,x,y,z,w,h,d,color,angle=0,cast=true){
    const bucket=zone==='outer'?(x>=0?'E':'W')+(z>=-130?'S':'N'):zone;
    const key=geo.id+'-'+material.id+'-'+cast+'-'+bucket;
    if(!batches.has(key))batches.set(key,{geo,material,items:[],cast});
    const quat=typeof angle==='number'?q.setFromAxisAngle(axis,angle):angle;
    m.compose(v(x,y,z),quat,v(w,h,d));
    batches.get(key).items.push([m.clone(),color]);
  }
  const box=(x,y,z,w,h,d,col,a=0,cast=true,surface=mat)=>push(boxes,surface,x,y,z,w,h,d,col,a,cast);
  const cyl=(x,y,z,r,h,c)=>push(tube,mat,x,y,z,r,h,r,c);
  const orb=(x,y,z,r,c,lit=false)=>push(ball,lit?glow:mat,x,y,z,r,r,r,c,0,!lit);
  const slab=(x,z,w,d,c,y=.04,a=0,material=flat)=>push(floor,material,x,y,z,w,1,d,c,a,false);
  const shadow=(x,z,w,d,y=.116)=>slab(x,z,w,d,0xffffff,y,0,shade);
  const panel=(x,y,z,w,h,a,material,col=0xffffff)=>push(vertical,material,x,y,z,w,h,1,col,a,false);
  function line(a,b,r,c){
    let vec=b.clone().sub(a),o=a.clone().lerp(b,.5),len=vec.length();
    push(tube,mat,o.x,o.y,o.z,r,len,r,c,new T.Quaternion().setFromUnitVectors(axis,vec.normalize()));
  }
  function label(x,y,z,w,h,angle,text,color='#42362a',bg='',vert=false,bright=false){
    const n=[...text].length, cw=vert?128:Math.max(n*110,128),ch=vert?n*128:128;
    const texture=canvasMap(cw,ch,(c)=>{
      if(bg){c.fillStyle=bg;c.fillRect(0,0,cw,ch)}
      c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
      c.font='bold '+(vert?105:102)+'px KaiTi, STKaiti, SimSun, serif';
      c.shadowColor='rgba(18,16,15,.28)';c.shadowOffsetY=4;c.shadowBlur=2;
      [...text].forEach((chara,i)=>c.fillText(chara,vert?64:cw*(i+.5)/n,vert?128*i+69:68));
    });
    const C=bright?T.MeshBasicMaterial:T.MeshLambertMaterial;
    const mat=new C({map:texture,alphaTest:.38,side:T.DoubleSide});
    panel(x,y,z,w,h,angle,mat);
    return mat;
  }
  function block(x,z,w,d,height){obstacles.push([x-w/2,x+w/2,z-d/2,z+d/2,height])}
  function mark(x,z,w,d,kind='building'){plans.push({x,z,w,d,kind})}
  function finish(){
    for(const {geo,material,items,cast} of batches.values()){
      const obj=new T.InstancedMesh(geo,material,items.length);
      obj.castShadow=cast;obj.receiveShadow=!material.isMeshBasicMaterial;
      items.forEach(([mat,col],i)=>{obj.setMatrixAt(i,mat);obj.setColorAt(i,new T.Color(col))});
      obj.computeBoundingSphere();obj.updateMatrix();obj.matrixAutoUpdate=false;scene.add(obj);
    }
    batches.clear();
  }
  return {scene,box,cyl,orb,push,line,slab,shadow,panel,label,block,mark,setZone,plans,obstacles,walkSurfaces,paWalls,finish};
}
