import * as T from 'three';

// Two currently identifiable local details in the south-looking athletics-lane
// references: light single-arm poles on the track (west) side and an iron
// grate at the opposite curb. No blue-panel layout is inferred from foliage.
export function trackWalkHardware(k,cfg,drainTemplate=null){
  const {x,width,start,end,y,viewZ}=cfg;
  if(![x,width,start,end,y,viewZ].every(Number.isFinite)||width<3||end-start<30)
    throw Error('Athletics walk hardware requires registered lane coordinates');
  const root=new T.Group();
  root.name='运动区东林荫道 · 现场路灯与雨水格栅';
  root.userData.evidence='南向两张实拍，白脚单臂灯及东路缘暗铁篦；尺度按景估算';
  k.scene.add(root);

  const castIron=new T.MeshLambertMaterial({color:0x414344});
  const graphite=new T.MeshLambertMaterial({color:0x292c2e});
  const white=new T.MeshStandardMaterial({color:0xe4e5df,roughness:.8});
  const body=new T.MeshStandardMaterial({color:0xaeb6b4,roughness:.51,metalness:.27});
  const seam=new T.MeshStandardMaterial({color:0x75817f,roughness:.67,metalness:.18});
  const housing=new T.MeshStandardMaterial({color:0xc4cac7,roughness:.49,metalness:.21});
  const glass=new T.MeshLambertMaterial({color:0xe5e7d9});
  const concrete=new T.MeshLambertMaterial({color:0x989b91});

  function mesh(g,m,name,at,parent=root){
    const o=new T.Mesh(g,m);o.name=name;o.position.fromArray(at);
    o.receiveShadow=true;o.castShadow=false;parent.add(o);return o;
  }
  function box(dx,dy,dz,m,name,at,parent){
    return mesh(new T.BoxGeometry(dx,dy,dz),m,name,at,parent);
  }

  // The wide dimension is transverse to the lane and ends just inside the
  // paving line. Recessed slots and actual separate ribs read at walking height.
  // Since the retaining surface is shared, keep the rim within 2 mm of grade.
  const drainZ=cfg.drainZ??viewZ+11.5;
  const drainW=.64,drainD=.332,dx=x+width*.5-.336;
  if(drainZ>start+.5&&drainZ<end-.6){
    const g=new T.Group();g.name='东路缘 · 铸铁雨水篦';g.position.set(dx,y+.0017,drainZ);root.add(g);
    if(drainTemplate?.getObjectByProperty('isMesh',true)){
      const native=drainTemplate.clone(true);native.name='雨水篦 · Blender';
      native.scale.set(drainW/.94,1,drainD/.22);native.position.y=-.0017;
      native.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true;}});
      g.add(native);
    }else{
    box(drainW-.025,.008,drainD-.025,graphite,'可见篦下暗槽',[0,-.0053,0],g);
    const rim=.027,dz=(drainD-rim)/2;
    for(const side of [-1,1]){
      box(drainW,.021,rim,castIron,'四边铸铁压框',[0,-.011,side*dz],g);
      box(rim,.021,drainD-2*rim,castIron,'四边铸铁压框',[side*(drainW-rim)/2,-.011,0],g);
    }
    for(let i=-5;i<=5;i++)
      box(.024,.021,drainD-2*rim,castIron,'垂直于排水沟的实体篦齿',[i*.0505,-.011,0],g);
    // Low middle stabilizer sits below the top ribs, not a bump in the walking path.
    box(drainW-.047,.008,.012,castIron,'下部承托横撑',[0,-.027,0],g);
    }
    root.userData.drain={x:dx,z:drainZ,top:y+.0012,width:drainW,depth:drainD};
  }

  const laX=cfg.lampX??x-width*.5-.79;
  const lamps=cfg.lampZs??[viewZ+17.5,viewZ+42];
  const L=[];
  if(laX<=x-width*.5-.23)for(const [idx,z] of lamps.slice(0,2).entries()){
    if(z<start+2||z>end-2)continue;
    const o=new T.Group();
    o.name=idx?'体育围网侧 · 后一支白底单臂灯':'体育围网侧 · 近处白底单臂灯';
    o.position.set(laX,y,z);root.add(o);
    const h=idx?5.06:5.16;
    function cone(top,bottom,y1,y2,m,tag){
      return mesh(new T.CylinderGeometry(top,bottom,y2-y1,14),m,tag,[0,(y1+y2)*.5,0],o);
    }
    box(.254,.092,.250,concrete,'低矮混凝土脚座',[0,.016,0],o).castShadow=true;
    cone(.061,.074,.045,1.43,white,'下段旧白漆保护管').castShadow=true;
    cone(.058,.066,1.412,1.452,seam,'白漆套管收口');
    cone(.025,.056,1.434,h-.58,body,'收细的镀锌灯杆').castShadow=true;
    const V=(a,b)=>new T.Vector3(a,b,0);
    const curve=new T.CubicBezierCurve3(V(0,h-.58),V(.012,h-.078),V(.34,h-.16),V(.95,h+.24));
    const arm=mesh(new T.TubeGeometry(curve,14,.024,7,false),body,'细的向道路单弯臂',[0,0,0],o);
    arm.castShadow=true;
    const cover=box(.367,.075,.156,housing,'单个仰式灯壳',[1.027,h+.268,0],o);
    cover.rotation.z=.274;cover.castShadow=true;
    const lens=box(.301,.023,.126,glass,'遮檐下透光灯面',[1.033,h+.222,0],o);lens.rotation.z=.274;
    L.push({x:laX,z,height:h+.29});
    // Poles and feet are behind the walking edge; no grate or verge collider.
    if(k.block)k.block(laX,z,.252,.252,h+.29);
  }
  root.userData.lamps=L;
  return root;
}

// Separately callable and only for the matching off-campus tower on the lane's
// southern sightline. Keeps the old mass/parcel dimensions and scenic height.
// Decorative floor rhythms are approximate, with no building name or count claim.
export function trackContextTower(k,x,z,w,d,h){
  if(![x,z,w,d,h].every(Number.isFinite)||h<=20||w<12||d<10)
    throw Error('Invalid registered skyline bounds');
  const box=(u,y,v,sx,sy,sz,c)=>k.box(x+u,y,z+v,sx,sy,sz,c,0,false);
  const coral=0xac553b,shade=0x884b3d,cream=0xe0d9c8,
    band=0xc5c3b8,mullion=0xaab4b2,darkBar=0x4f5656;
  const wallRoof=h-.11,split=h*.77,front=-d*.5;
  // A clear brick-orange trunk, pale crown seen above the trees, and a modest
  // two-step roof mass. This is not a floor-plan or a full photogrammetric tower.
  box(0,split*.5,0,w,split,d,coral);
  box(0,(split+wallRoof)*.5,0,w,wallRoof-split,d,cream);
  box(0,h-.20,0,w+.28,.41,d+.25,band);
  for(const side of [-1,1]){
    // Deep vertical strips + light lintels create the repeated facade cadence.
    // The more distant side is deliberately less elaborate than the north face.
    box(side*w*.382,split*.5,front-.112,w*.029,split,.28,shade);
    box(side*w*.264,split*.5,front-.072,w*.019,split,.163,shade);
    box(side*w*.058,h*.50,front-.132,w*.022,h,.31,cream);
    box(side*(w/2-.44),h*.5,front-.035,.74,h,.12,band);
    box(side*(w*.5+.06),split*.52,0,.118,split*.94,d*.08,shade);
    box(side*w*.249,h+.522,d*.012,w*.306,1.13,d*.64,cream);
    box(side*w*.249,h+1.132,d*.012,w*.319,.10,d*.655,band);
  }
  box(-.28,h+.765,d*.008,w*.327,1.53,d*.70,cream);
  box(-.28,h+1.548,d*.008,w*.340,.10,d*.72,band);
  // Individual dark blue-grey glazed bays, not an image copied onto the tower.
  const columns=[-.426,-.334,-.238,-.133,-.043,.049,.143,.245,.341,.431];
  const tone=[0x465f70,0x50646d,0x364f65,0x587179,0x7b8c8b];
  const P=2.20,F=1.34;
  for(let j=0,y=2.16;y<h-.94;j++,y+=P){
    const upper=y>=split;
    for(const [i,uv] of columns.entries()){
      const u=w*uv,gw=w*(i===4||i===5?.052:.063);
      const sillY=y-.67;
      box(u,y,front-.022,gw+.067,F+.079,.068,upper?0xaaa9a0:0xa37a67);
      box(u,y,front-.066,gw,F,.047,tone[(i*9+j*3+i*j)%tone.length]);
      box(u,sillY,front-.084,gw+.17,.069,.13,upper?0xbbc2c2:0x9f806e);
      if(i===3||i===4||i===5||i===6||upper)
        box(u+gw*.13,y,front-.094,.052,F-.067,.016,upper?0xaeb7b6:mullion);
    }
    // Only the two side bay strips visible in the off-axis approach.
    for(const side of [-1,1])for(const t of [-.365,-.20,.255,.395])
      box(side*(w*.5+.041),y,d*t,.095,F*.88,d*.064,tone[(j+Math.round(t*30)+32)%tone.length]);
    if(upper)box(0,y-.96,front-.05,w-.55,.09,.115,band);
  }
  // Open, horizontal charcoal grilles above the two crown shoulders and centre.
  // No fill planes: the sky remains visible between the actual thin members.
  for(const [u,span,roofY] of [[-w*.305,w*.20,h+1.15],[0,w*.326,h+1.58],[w*.303,w*.19,h+1.15]]){
    const v=front*.688,r=.085,around=d*.258,head=roofY+1.08;
    for(const sign of [-1,1]){
      box(u+sign*(span*.5-r),roofY+.56,v,r*2,1.12,r*2,darkBar);
      box(u+sign*(span*.5-r),roofY+.56,v+around,r*2,1.12,r*2,darkBar);
      box(u+sign*(span*.5-r),head,v+around*.5,r*2,r*2,around,darkBar);
    }
    box(u,head,v,span,.135,.164,darkBar);
    box(u,head,v+around,span,.135,.164,darkBar);
    for(let i=1;i<7;i++)box(u-span*.5+i*span/7,head,v+around*.5,.113,.112,around-.16,darkBar);
    for(let i=1;i<5;i++)box(u-span*.5+i*span/5,roofY+.54,v,.112,1.08,.114,darkBar);
    box(u,roofY+.103,v,span,.11,.13,darkBar);
  }
}
