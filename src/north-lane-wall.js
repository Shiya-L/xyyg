import * as T from 'three';

export const N06_WALL=Object.freeze({x0:95,x1:169.65,wallZ:-255.15,
  bottom:.033,top:2.06,thickness:.276,returnDepth:.53,roadEdge:-252.5});
const gray=new T.Color(0xdad8cb),low=new T.Color(0xb5ae97),joint=new T.Color(0xbdbbb0);
const smooth=x=>x*x*(3-2*x);
const unit=x=>Math.max(0,Math.min(1,x));
const makeMat=(color)=>new T.MeshLambertMaterial({color});

// N06: local low pale shoulder wall confirmed in the westward view. This is
// independent of and deliberately does not touch the actual Z=-268 perimeter,
// the road, X=176 crossing, trees or left facade. No network / photo assets.
export function registerN06Wall(k,opts={}){
  if(opts.confirmed!==true)return null;
  const c={...N06_WALL,...opts};
  if(Number.isFinite(opts.height)&&opts.top===undefined)c.top=opts.height;
  const {x0,x1,wallZ,bottom,top,thickness,returnDepth,roadEdge}=c;
  if(![x0,x1,wallZ,bottom,top,thickness,returnDepth,roadEdge].every(Number.isFinite)||
    x1<=x0+4||x0<93.95||x1>169.90||bottom<0||top<1.80||top>2.16||
    thickness<.20||thickness>.36||returnDepth<.31||returnDepth>.60||
    wallZ+thickness*.5+.11>roadEdge-2.34||wallZ-returnDepth< -256.5)
    throw Error('N06 localized shoulder wall violates registered bounds');

  const grp=new T.Group();
  grp.name='北横道 · 白灰路肩实墙';
  grp.userData={source:'N06照片的道路右侧浅白抹灰墙和窄距竖墩；不是校园北界',
    bounds:[x0,x1,wallZ,bottom,top],roadEdge,x176CrossingPreserved:true};
  k.scene.add(grp);
  const capHeight=.071,wallTop=top-capHeight;
  const face=wallZ+thickness*.5,rear=wallZ-thickness*.5;
  const cement=makeMat(0xc7c6bc),cap=makeMat(0xd5d4c9),end=makeMat(0xd1cfc0);
  function solid(name,x,y,z,w,h,d,mat){
    const o=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
    o.name=name;o.position.set(x,y,z);o.receiveShadow=true;o.castShadow=true;
    grp.add(o);return o;
  }
  const length=x1-x0,mid=(x1+x0)*.5;
  // One closed structural strip; only the finish varies. Panels are not detached objects.
  solid('连续实心墙体',mid,(wallTop+bottom)*.5,wallZ,length,wallTop-bottom,thickness,cement);
  solid('薄墙顶压板',mid,top-capHeight*.5,wallZ,length,capHeight,thickness+.064,cap);
  solid('浅收脚线',mid,bottom+.044,face-.018,length,.088,.079,cement);
  for(const sign of [-1,1]){
    const cx=sign<0?x0+thickness*.54+.017:x1-thickness*.54-.017;
    const zc=wallZ-(returnDepth-thickness*.35)*.5;
    solid('封闭墙头 · 短北向回折',cx,(wallTop+bottom)*.5,zc,thickness*1.08,wallTop-bottom,returnDepth+thickness*.35,end);
    solid('短回折压顶',cx,top-capHeight*.5,zc,thickness*1.08+.028,capHeight,returnDepth+thickness*.37,cap);
  }
  const bays=[];let x=x0+.057,j=0;const C=[],P=[],I=[];
  while(x<x1-.048){
    const span=Math.min(x1-.042-x,4.23+.24*Math.sin(j*1.89+.40));
    if(span<.020)break;
    bays.push([x,span]);x+=span;j++;
  }
  const piers=[];
  // Slight low-wall staining tinted in vertex colors, not a noisy photo plane.
  // Cosine and per-bay phases avoid mirroring or repetitive square overlays.
  for(const [i,[a,w]] of bays.entries()){
    const first=P.length/3,N=Math.max(2,Math.ceil(w/.50)),H=[bottom+.004,.12,.22,.37,.54,1.02,wallTop-.005];
    const faceZ=face+.005+(.5+.5*Math.sin(.51+i*1.73))*.002;
    for(const y of H)for(let t=0;t<=N;t++){
      const u=a+.005+t*(w-.010)/N;
      const damp=.31+.055*Math.sin(u*.141)+.048*Math.cos(u*1.72);
      const f=(1-smooth(unit(y/damp)))*(.44+.082*Math.cos(u*1.03)+.035*Math.sin(i*1.93));
      const color=gray.clone().multiplyScalar(.975+.025*Math.sin(i*.79)).lerp(low,f);
      color.lerp(joint,.018*Math.abs(Math.sin(u*2.29+y*.93)));
      P.push(u,y,faceZ);C.push(color.r,color.g,color.b);
    }
    for(let h=0;h<H.length-1;h++)for(let t=0;t<N;t++){
      const n=first+h*(N+1)+t;
      I.push(n,n+1,n+N+2,n,n+N+2,n+N+1);
    }
    if(i===bays.length-1||x1-(a+w)<.47)continue;
    const bx=a+w, d=.085+.013*Math.sin(i*2.10), y0=.078;
    const p=solid('原照窄竖墩',bx,(wallTop+y0)*.5,face+.011,.208,wallTop-y0,d,end);
    p.castShadow=false;piers.push(bx);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));
  g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setIndex(I);
  g.computeVertexNormals();g.computeBoundingBox();
  const skin=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true}));
  skin.name='浅白抹灰面 / 近地色差';skin.receiveShadow=true;grp.add(skin);
  const blockers=[
    [mid,wallZ,length,thickness+.10,top],
    [x0+thickness*.54+.017,wallZ-returnDepth*.45,thickness*1.08,returnDepth,top],
    [x1-thickness*.54-.017,wallZ-returnDepth*.45,thickness*1.08,returnDepth,top]
  ];
  if(typeof k.block==='function'&&opts.collision!==false)for(const b of blockers)k.block(...b);
  grp.userData.blockers=blockers;grp.userData.piers=piers;
  grp.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(grp);
  if(bounds.min.x<x0-.0001||bounds.max.x>x1+.0001||bounds.max.z>roadEdge-2.34||
    bounds.max.y>top+.0001||bounds.min.z<wallZ-returnDepth-.01)
    throw Error('N06 construction escaped the approved roadside strip');
  return grp;
}

export const northLaneWall=(k,cfg={})=>registerN06Wall(k,{...cfg,confirmed:true});
