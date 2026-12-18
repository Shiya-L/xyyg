import * as T from 'three';

// The user's game pin places this view on the north transverse street looking
// west. This is a contextual street-front detail, not a surveyed perimeter.
export const northLane=Object.freeze({
  x0:94,x1:169.9,roadZ:-249,width:7,top:.07707,
  wallZ:-255.15,wallX0:95,wallX1:169.65,wallTop:2.07,
  openingX:141.7,openingHalf:3.35,
  lampX:Object.freeze([159.15,132.5,104.7]),lampZ:-253.49,
});
export function northLaneEdges(l,r){
  const {x0,x1}=northLane;
  return [[l,Math.min(r,x0)],[Math.max(l,x1),r]].filter(([a,b])=>b>a);
}
export function northLaneSite(k,c,surfaces){
  const {x0,x1,roadZ:z,width,openingX:ox,openingHalf:half,top}=c;
  const north=z-width*.5,south=z+width*.5;
  const root=new T.Group();root.name='北侧林荫横路 · 路缘与现场小设施';k.scene.add(root);
  const gray=new T.MeshLambertMaterial({color:0xffffff});
  gray.name='北道旧水泥路缘 · 磨浅的灰色';
  surfaces.set(gray,'concrete');
  const groundMat=new T.MeshLambertMaterial({color:0xffffff});
  groundMat.name='北道窄带 · 暗绿地被与裸土';
  surfaces.set(groundMat,'grass');
  const branchMat=new T.MeshLambertMaterial({color:0x9a9c95});
  branchMat.name='北道左侧原铺地的灰色开口';surfaces.set(branchMat,'concrete');
  const iron=new T.MeshLambertMaterial({color:0x4e524f});
  const slot=new T.MeshLambertMaterial({color:0x333937});
  const concrete=new T.MeshLambertMaterial({color:0xaaa79d});
  const postWhite=new T.MeshLambertMaterial({color:0xdedfd7});
  const postMetal=new T.MeshLambertMaterial({color:0xbec1bb});
  const lightGlass=new T.MeshLambertMaterial({color:0xd0d2c4});
  const grayB=[0xa2a097,0x9a9b91,0xa5a399,0x999a90,0xabad9f];
  const stone=new T.BoxGeometry(1,1,1),plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const V=(a,b,d)=>new T.Vector3(a,b,d),temp=new T.Object3D(),color=new T.Color();
  function put(geo,mat,name,x,y,z,w=1,h=1,d=1,parent=root){
    const mesh=new T.Mesh(geo,mat);mesh.name=name;mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
    mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  const ctx=[];function kerb(a,b,side){
    const n=Math.max(1,Math.round((b-a)/.77)),length=(b-a)/n;
    for(let i=0;i<n;i++){
      const ramp=Math.min(1,Math.min(i,n-i-1)/2+.25), y=top+.036+ramp*.015;
      ctx.push([a+(i+.5)*length,y,(side<0?north:south)+side*.078,length-.007,.110+ramp*.026,.155,
        grayB[(i*37+Math.round(a*100)+side+30)%grayB.length]]);
    }
  }
  kerb(x0,x1,-1);
  kerb(x0,ox-half,1);kerb(ox+half,x1,1);
  const curb=new T.InstancedMesh(stone,gray,ctx.length);curb.name='北横路两边 · 分段浅灰缘石';
  for(const [i,[x,y,z,w,h,d,c]] of ctx.entries()){
    temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.updateMatrix();
    curb.setMatrixAt(i,temp.matrix);curb.setColorAt(i,color.setHex(c));
  }
  curb.receiveShadow=true;curb.computeBoundingSphere();root.add(curb);

  // Low earth and groundcover fill the previously broad empty frontage. The
  // right bed follows the white wall, not the campus boundary. The left
  // opening is just a connection into the already open forecourt.
  const bed=(a,b,l,r,left)=>{
    const width=b-a,length=r-l;
    const land=put(plane,groundMat,left?'北道左侧绿篱土带':'北道右侧靠墙窄地被',(l+r)*.5,.055,(a+b)*.5,length,1,width);
    land.material=groundMat;
    const ortho=put(plane,left?slot:iron,'暗色路缘根部接土边',(r+l)*.5,.060,left?a+.058:b-.045,length-.027,1,left?.18:.11);
    ortho.receiveShadow=true;
  };
  groundMat.color.setHex(0x59694c);
  bed(c.wallZ+.015,north-.13,x0+.07,x1-.07,false);
  // A wider mature wooded bed is seen to the south, but its back edge isn't
  // forced against any unnamed building.
  const backOfBed=-239.26;
  for(const [a,b] of [[x0+.09,ox-half-.08],[ox+half+.08,x1-.09]])
    bed(south+.135,backOfBed,a,b,true);
  put(plane,branchMat,'北道左侧 · 现有场坪接路开口',ox,top-.001,(south+backOfBed)/2,
    half*2,1,backOfBed-south);
  for(const s of [-1,1]){
    const a=ox+s*(half+.074);
    put(stone,gray,'入口两边转入缘石',a,top+.036,south+(.49+s*.04),.145,.115,.894);
  }

  // Recessed drain near the confirmed side opening and the faint round
  // inspection cover offset toward that same road edge. No colliders.
  const drainX=ox+half+.68,drainZ=south-.31;
  put(stone,concrete,'左侧进水篦石框',drainX,top-.010,drainZ,.82,.021,.37);
  put(stone,slot,'左侧进水篦下的暗槽',drainX,top-.002,drainZ,.691,.009,.253);
  for(let j=-5;j<=5;j++)put(stone,iron,'左侧雨水篦实际金属齿',drainX+j*.057,top+.004,drainZ,.026,.008,.263);
  const coverX=ox+12.72,coverZ=z+.63;
  const cover=put(new T.CylinderGeometry(.298,.300,.014,38),iron,'北道偏左 · 齐地圆检修盖',
    coverX,top+.002,coverZ);
  put(new T.RingGeometry(.261,.285,38).rotateX(-Math.PI*.5),concrete,'北道圆盖薄磨边',coverX,top+.0096,coverZ);
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)if(Math.hypot(i,j)<4.4)
    put(stone,slot,'圆盖细细压花',coverX+i*.057,top+.0092,coverZ+j*.057,.030,.002,.028);
  cover.receiveShadow=true;

  // The slender pale shafts are visibly very close to the north kerb, not
  // buried along the far property line.
  for(const [i,x] of c.lampX.entries()){
    const depth=c.lampZ, y=4.73-(i%2)*.22;
    const pole=new T.Group();pole.name='北横路白杆单臂灯';pole.position.set(x,.060,depth);root.add(pole);
    const cyl=(a,b,f,h,mat,n)=>put(new T.CylinderGeometry(a,b,h-f,12),mat,n,0,(f+h)*.5,0,1,1,1,pole);
    put(stone,concrete,'小型路灯脚座',0,.027,0,.195,.056,.192,pole);
    cyl(.051,.067,.054,1.44,postWhite,'旧白漆灯脚');
    cyl(.024,.052,1.42,y,postMetal,'细镀锌灯杆');
    const arc=new T.CubicBezierCurve3(V(0,y-.22,0),V(0,y+.12,.01),V(0,y+.16,.36),V(0,y+.22,.64));
    put(new T.TubeGeometry(arc,12,.020,8,false),postMetal,'一段短弯臂',0,0,0,1,1,1,pole);
    const head=put(stone,postMetal,'小型灯壳',0,y+.205,.70,.140,.058,.294,pole);head.rotation.x=-.14;
    const glass=put(stone,lightGlass,'向下透光面',0,y+.178,.754,.111,.014,.210,pole);glass.rotation.x=-.14;
    k.block(x,depth,.193,.190,y+.31);
  }
  root.userData={x0,x1,north,south,opening:{x:ox,half},lanePreserved:true};
  return root;
}
