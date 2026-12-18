import * as T from 'three';

// Photo #1 matched against the user's walkthrough camera. The approved footprint
// stays put. Local +U follows the west elevation toward the porch (world +Z);
// local +N points out toward the crossing (world -X). Y is vertical.
export const CHONGXIN_BASE=Object.freeze({
  west:57,north:-231,returnLength:16.667,width:12,greyTop:3.34,capY:4.02,
  porchStart:9.6,threshold:.62,doorDepth:1.45
});
const WEST_OPENINGS=[{u:7.36,w:.86,y0:2.30,y1:3.18,style:'high'}];
const NORTH_OPENINGS=[
  {u:1.48,w:1.65,y0:1.10,y1:3.26,style:'barred'},
  {u:4.20,w:1.86,y0:1.09,y1:3.27,style:'barred'},
  {u:6.98,w:1.69,y0:1.10,y1:3.26,style:'barred'}
];
const PALETTE={mortar:0x6c7375,ashlar:0x93999a,white:0xdce0de,hidden:0x687277,
  reveal:0x737c80,glass:0x394a52,glassHigh:0x566773,frame:0xc1c9ca,bar:0x87959a,
  sill:0xa6adae,vent:0x596466,unit:0xb4b8b7,door:0x4f595a,green:0x336b5b};
const BOX=new T.BoxGeometry(1,1,1);

export function buildChongxinBase(k,opts={}){
  const cfg={...CHONGXIN_BASE,...opts};
  // Also accept the site's world-space anchor object. Named metric values are
  // normalized once, without pushing placement logic into the material code.
  if(Number.isFinite(opts.south))cfg.width=opts.south-cfg.north;
  if(Number.isFinite(opts.cutX))cfg.returnLength=opts.cutX-cfg.west;
  if(Number.isFinite(opts.ceiling))cfg.capY=opts.ceiling;
  if(Number.isFinite(opts.sill))cfg.threshold=opts.sill;
  if(cfg.porchStart<0)cfg.porchStart=cfg.porchStart-cfg.north;
  if(cfg.porchStart<8.8||cfg.width-cfg.porchStart<2.05||cfg.returnLength<11.35||cfg.capY<3.82)
    throw Error('Invalid bounds for registered Chongxin ground-floor detail');
  const group=new T.Group();
  group.name='崇新楼 · 5号楼照片基座与西端门廊';
  group.position.set(cfg.west,0,cfg.north);
  group.rotation.y=-Math.PI/2;
  group.userData={evidence:'5号楼雨天照片；西端主面/北墙返角/门廊',corner:[cfg.west,cfg.north],
    dimensions:[cfg.width,cfg.capY,cfg.returnLength],openings:[...WEST_OPENINGS,...NORTH_OPENINGS].map(o=>({...o}))};
  k.scene.add(group);
  const batches=new Map(),place=(tag,mat,x0,x1,y0,y1,z0,z1,tint=undefined)=>{
    if(x1-x0<=.001||y1-y0<=.001||z1-z0<=.001)return;
    const key=tag+' / '+mat;
    if(!batches.has(key))batches.set(key,{tag,mat,items:[]});
    batches.get(key).items.push([x0,x1,y0,y1,z0,z1,tint]);
  };
  // Each side function receives coordinates running along its own wall. Its
  // depth parameter is positive outward. True window holes in wall and masonry
  // extend back to the separate glazing plane, rather than painted rectangles.
  const west=(s,m,a,b,y0,y1,d0,d1,t)=>place(s,m,a,b,y0,y1,d0,d1,t);
  const north=(s,m,a,b,y0,y1,d0,d1,t)=>place(s,m,-d1,-d0,y0,y1,-b,-a,t);
  const batchWith=(fn,side)=>(part,m,...a)=>fn(side+' · '+part,m,...a);
  const w=batchWith(west,'5号楼西端'),n=batchWith(north,'5号楼北侧');
  const openings=arr=>arr.map(q=>({...q,x0:q.u-q.w/2,x1:q.u+q.w/2}));
  const wopen=openings(WEST_OPENINGS),nopen=openings(NORTH_OPENINGS);

  function wall(fn,max,os,grayBase,d0,d1){
    const heights=[.035,cfg.capY,...os.flatMap(o=>[o.y0,o.y1]),grayBase].sort((a,b)=>a-b);
    for(let j=0;j<heights.length-1;j++){
      const a=heights[j],b=heights[j+1],mid=(a+b)*.5;
      let u=0;
      const sectors=os.filter(o=>mid>o.y0&&mid<o.y1).sort((p,q)=>p.x0-q.x0);
      for(const o of sectors){
        fn('实体开孔墙',mid<=grayBase?'mortar':'white',u,o.x0,a,b,d0,d1);
        u=o.x1;
      }
      fn('实体开孔墙',mid<=grayBase?'mortar':'white',u,max,a,b,d0,d1);
    }
    // Segmented stretcher bond: 18 wide/faint grey courses, not a thin slab with
    // large contrasting strips. Each tile has a real recessed mortar gap.
    const h=.182,L=1.19;let row=0;
    for(let sy=.047;sy<grayBase-.008;sy+=h,row++){
      const ey=Math.min(sy+h-.009,grayBase-.006);
      for(let sa=-((row%2)*.5)*L,col=0;sa<max;sa+=L,col++){
        const x0=Math.max(.004,sa+.005),x1=Math.min(max-.003,sa+L-.005);
        if(x1<=x0)continue;
        let boxes=[[x0,x1,sy,ey]];
        for(const o of os){
          const next=[];
          for(const [a,b,c,d] of boxes){
            const ia=Math.max(a,o.x0),ib=Math.min(b,o.x1),ic=Math.max(c,o.y0),id=Math.min(d,o.y1);
            if(ia>=ib||ic>=id){next.push([a,b,c,d]);continue;}
            if(a<ia)next.push([a,ia,c,d]);
            if(ib<b)next.push([ib,b,c,d]);
            if(c<ic)next.push([ia,ib,c,ic]);
            if(id<d)next.push([ia,ib,id,d]);
          }
          boxes=next;
        }
        const tint=.935+(Math.abs(col*11+row*19+col*row*3)%17)*.0078;
        for(const [a,b,c,d] of boxes)fn('青灰横砌块及勾缝','ashlar',a,b,c,d,-.051,-.004,tint);
      }
    }
    fn('勒脚','sill',0,max,.042,.106,-.06,.007,.95);
  }
  function windows(fn,os){
    for(const q of os){
      const {x0:a,x1:b,y0:c,y1:d,style}=q,small=style==='high',W=b-a,H=d-c;
      const sash=small?.043:.037,transom=c+.71*H;
      fn('真实窗台','sill',a-.045,b+.045,c-.069,c-.014,-.245,.062);
      fn('真实窗台','sill',a-.031,b+.031,c-.014,c+.011,-.21,.048);
      // Recess and light-painted liner are separate meshes: shadow visible on
      // both near corner and a second oblique view; no texture billboard.
      for(const [x,y] of [[a,a+.031],[b-.031,b]])fn('窗洞侧壁','reveal',x,y,c,d,-.232,-.011);
      fn('窗洞侧壁','reveal',a,b,d-.029,d,-.23,-.011);
      fn('玻璃层',small?'glassHigh':'glass',a+.025,b-.025,c+.033,d-.03,-.238,-.218);
      if(!small)fn('玻璃上亮层','glassHigh',a+.025,b-.025,transom+.016,d-.029,-.215,-.210);
      for(const x of [a+.028,b-.028])fn('金属窗框','frame',x-sash*.5,x+sash*.5,c+.024,d-.023,-.200,-.118);
      for(const y of [c+.037,d-.037])fn('金属窗框','frame',a+.027,b-.027,y-sash*.5,y+sash*.5,-.200,-.118);
      const N=small?2:3;
      for(let j=1;j<N;j++){
        const x=a+j*W/N;
        fn('金属窗框','frame',x-sash*.46,x+sash*.46,c+.044,d-.044,-.178,-.115);
      }
      if(!small){
        fn('金属窗框','frame',a+.048,b-.048,transom-.020,transom+.020,-.181,-.118);
        const bars=Math.round((W-.10)/.132);
        for(let j=1;j<=bars;j++){
          const x=a+.05+j*(W-.10)/(bars+1);
          fn('防护铁竖杆','bar',x-.010,x+.010,c+.086,d-.073,-.091,-.070);
        }
        for(const y of [c+.079,c+.48,transom-.018,d-.070])
          fn('防护铁横杆','bar',a+.049,b-.049,y-.011,y+.011,-.098,-.065);
      }
    }
  }
  wall(w,cfg.porchStart,wopen,cfg.greyTop,-.37,-.05);
  wall(n,cfg.returnLength,nopen,cfg.greyTop,-.31,-.05);
  windows(w,wopen);windows(n,nopen);
  // Wrap the first grey course tightly across the corner, without two overlapping
  // planes. Local x=0 corresponds to the existing north-wall line.
  w('首层西北角锁边','ashlar',.005,.044,.105,cfg.greyTop,-.049,-.005,.96);

  // Ground-level side-wall units seen under the large barred windows.
  for(const u of [3.06,6.42]){
    n('可见空调外机外壳','unit',u-.34,u+.34,.445,.950,.075,.374);
    n('可见空调面板','reveal',u-.285,u+.282,.503,.893,.372,.380);
    for(let l=0;l<9;l++)
      n('可见空调面板','unit',u-.275,u+.272,.535+.036*l,.550+.036*l,.379,.391);
    for(const d of [-1,1])n('可见支架','vent',u+d*.23-.029,u+d*.23+.029,.338,.475,.023,.239);
  }
  // High square vent plate beside the smaller window; intentionally a plate,
  // not a second blue window guessed behind the tree.
  w('小排风盖','reveal',8.73,9.13,2.45,2.88,-.015,.014,.91);
  for(let j=0;j<7;j++)
    w('小排风百叶','vent',8.754,9.106,2.50+j*.045,2.516+j*.045,.014,.023,1.07);

  const P=cfg.porchStart,Q=cfg.width,door=cfg.doorDepth,Y=cfg.threshold;
  w('门廊顶部板与白色檐口','white',P-.04,Q+.03,3.45,3.80,-door-.06,.43);
  w('门廊顶部板与白色檐口','white',P-.03,Q,3.80,cfg.capY,-.30,.03);
  w('门廊阴面','reveal',P+.04,Q-.04,3.428,3.454,-door+.06,.360);
  w('门廊实墙边墩','mortar',P-.29,P+.012,Y,3.454,-door,-.01);
  w('门廊外柱','ashlar',Q-.454,Q-.035,Y,3.45,-.26,.145);
  w('门廊外柱','sill',Q-.482,Q-.01,Y,Y+.103,-.281,.17);
  for(let j=1;j<14;j++)w('门廊柱真实勾缝','mortar',Q-.452,Q-.037,Y+.194*j,Y+.194*j+.009,.142,.146);
  w('门廊尽端墙','ashlar',Q-.17,Q,Y,3.448,-door,0);
  w('门后侧墙','reveal',P,P+.036,Y,3.41,-door,.01);
  const mid=(P+Q)*.5-.08,low=Y+.015,top=2.97;
  w('门后深墙','hidden',P+.012,Q-.17,Y,3.43,-door-.11,-door-.042);
  w('简化门洞暗部','door',mid-.84,mid+.84,low,top,-door-.038,-door);
  for(const x of [mid-.855,mid,mid+.855])
    w('简化门洞边框','frame',x-.027,x+.027,low,top,-door,-door+.031);
  for(const y of [low+.025,top-.025])
    w('简化门洞边框','frame',mid-.855,mid+.855,y-.023,y+.023,-door,-door+.031);
  // Visible green exit marker; no invented institutional wording.
  w('小绿疏散牌','green',5.68,6.00,1.83,2.03,.001,.016);
  w('小绿疏散牌图示','frame',5.729,5.762,1.874,1.984,.016,.021);
  w('小绿疏散牌图示','frame',5.786,5.948,1.932,1.946,.016,.021);

  // Finish the hidden mass where the original generic core was shortened. Avoid
  // any interior geometry claimed as photo evidence; it only prevents sky leaks.
  w('被遮蔽底层背隔','hidden',0,cfg.width,.02,cfg.capY,-cfg.returnLength-.015,-cfg.returnLength+.09);
  w('被遮蔽底层背隔','hidden',.30,Q-.23,.028,cfg.capY,-2.54,-2.41);
  w('被遮蔽底层背隔','hidden',Q-.15,Q,.035,cfg.capY,-cfg.returnLength,-door-.07);
  w('被遮蔽底层背隔','white',.04,Q-.04,cfg.capY-.104,cfg.capY,-cfg.returnLength,-.13);

  const material=(n)=>new T.MeshStandardMaterial({color:PALETTE[n],roughness:n==='glass'||n==='glassHigh'?.34:.88,metalness:n==='bar'?.22:n==='frame'?.12:0});
  const done=new Map(),tmp=new T.Matrix4(),c=new T.Color();
  for(const {tag,mat,items} of batches.values()){
    if(!done.has(mat))done.set(mat,material(mat));
    const obj=new T.InstancedMesh(BOX,done.get(mat),items.length);
    obj.name=tag;obj.userData.region='photo5';
    obj.receiveShadow=true;obj.castShadow=!['ashlar','mortar','glass','glassHigh'].includes(mat);
    for(let i=0;i<items.length;i++){
      const [a,b,d,e,f,g,t]=items[i];
      tmp.makeScale(b-a,e-d,g-f);tmp.setPosition((a+b)/2,(d+e)/2,(f+g)/2);obj.setMatrixAt(i,tmp);
      if(t!==undefined)obj.setColorAt(i,c.setRGB(t,t,t));
    }
    obj.computeBoundingBox();obj.computeBoundingSphere();group.add(obj);
  }
  // Actual extruded octet “5”: no local system CJK font or photo billboard.
  const badge=new T.Group();badge.name='原位红色五号牌';badge.position.set(Q-.249,2.637,.147);
  const disk=(radius,depth,color,z)=>{
    const g=new T.CylinderGeometry(radius,radius,depth,48);g.rotateX(Math.PI/2);
    const o=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.57}));
    o.position.z=z;badge.add(o);
  };
  disk(.218,.020,0xd2c1bd,.012);disk(.201,.015,0xa83b3d,.026);
  const digits=new T.Shape();
  digits.moveTo(-.055,.122);digits.lineTo(.064,.122);digits.lineTo(.064,.089);
  digits.lineTo(-.020,.089);digits.lineTo(-.024,.030);
  digits.bezierCurveTo(.031,.056,.080,.023,.076,-.038);
  digits.bezierCurveTo(.073,-.100,.003,-.129,-.060,-.098);
  digits.lineTo(-.060,-.066);digits.bezierCurveTo(-.009,-.100,.037,-.073,.037,-.042);
  digits.bezierCurveTo(.038,-.008,.007,.003,-.058,-.017);digits.closePath();
  const numeral=new T.Mesh(new T.ExtrudeGeometry(digits,{depth:.002,bevelEnabled:false,curveSegments:14}),
    new T.MeshLambertMaterial({color:0xf6eee5}));
  numeral.position.z=.035;badge.add(numeral);group.add(badge);

  // Only walls/door/pier block movement. Leave exact landing, ramp and staircase
  // geometry/surfaces to the adjacent entrance module; do not block that route.
  function lock(a,b,d0,d1,h){
    if(typeof k.block==='function'&&opts.collision!==false)
      k.block(cfg.west-(d0+d1)*.5,cfg.north+(a+b)*.5,d1-d0,b-a,h);
  }
  lock(0,P,-.39,.002,cfg.capY);lock(P,Q,-door-.125,-door+.01,3.42);
  lock(Q-.465,Q-.03,-.26,.151,3.45);lock(Q-.17,Q,-door-.014,.01,3.445);
  lock(-.005,Q-.23,-2.58,-2.42,cfg.capY);
  lock(0,.32,-cfg.returnLength,-.015,cfg.capY);
  lock(Q-.15,Q,-cfg.returnLength,-door-.10,cfg.capY);
  return group;
}
