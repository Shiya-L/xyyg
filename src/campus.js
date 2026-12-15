import {entrance,sage,courtyard} from './landmarks.js';
import * as T from 'three';
import {v,rand,canvasMap,PI,kit} from './kit.js';
import {createGarden} from './garden.js';
import {buildSports} from './sports.js';
import {buildings} from './buildings.js';
import {teachingCourt,courtyardTrees} from './teaching-court.js';
import {fieldAccess,approachReserved} from './field-access.js';

function groundMaterial(size,lines=0,grass=false){
  const tex=canvasMap(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#f5f3ef';ctx.fillRect(0,0,w,h);
    if(lines){
      const unit=w/lines;
      for(let i=0;i<lines;i++)for(let j=0;j<lines;j++){
        const shade=210+rand()*32;
        ctx.fillStyle='rgb('+shade+','+shade+','+shade+')';
        ctx.fillRect(i*unit,j*unit,unit,unit);
        ctx.strokeStyle='#00000028';ctx.lineWidth=.8;ctx.strokeRect(i*unit,j*unit,unit,unit);
      }
    }
    const data=ctx.getImageData(0,0,w,h);
    for(let i=0;i<data.data.length;i+=4){
      const d=(rand()-.6)*(grass?92:28);
      for(let j=0;j<3;j++)data.data[i+j]+=d;
    }
    ctx.putImageData(data,0,0);
    if(grass) for(let i=0;i<6000;i++){
      ctx.fillStyle=rand()<.5?'#3451321a':'#fcffc721';
      ctx.fillRect(rand()*512,rand()*512,2,7);
    }
  });
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  const mat=new T.MeshLambertMaterial({map:tex});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\n vMapUv = (instanceMatrix * vec4(position, 1.)).xz/'+size.toFixed(1)+';');
  };
  mat.customProgramCacheKey=()=>String(size);
  return mat;
}
export function campus(scene){
  const k=kit(scene),g=createGarden(scene),trees=courtyardTrees(k);
  const {box,cyl,orb,line,panel,slab,label,block,mark,shadow}=k;
  const pools=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0,
    map:canvasMap(128,128,c=>{
      const color=c.createRadialGradient(64,64,0,64,64,64);
      color.addColorStop(0,'#ffb64eaa');color.addColorStop(.45,'#ffb65342');color.addColorStop(1,'#ffb65300');
      c.fillStyle=color;c.fillRect(0,0,128,128);
    })});
  function lamp(x,z,rotation){
    g.lamp(x,z,rotation);block(x,z,.2,.2);
    slab(x+1.2*Math.sin(rotation),z,10,10,0xffffff,.18,0,pools);
  }
  const turf=groundMaterial(13,0,true),tile=groundMaterial(8,12),
    brick=groundMaterial(6,22),tar=groundMaterial(14);
  const walk=(x,z,w,d,color=0xe6c2af,y=.052)=>slab(x,z,w,d,color,y,0,brick);
  const grass=(x,z,w,d,y=.034)=>slab(x,z,w,d,0x779751,y,0,turf);
  function tree(x,z,h=9,kind='broad',solid=true){
    if(approachReserved(x,z,1.3))return;
    if(x===-51&&z< -133&&z> -192)return trees.plant(x,z,z,h*.73,false);
    g.tree(x,z,h,kind);
    if(solid)block(x,z,.47,.47);
    shadow(x,z,h*.99,h*.99);
    if(h>7)cyl(x,.62,z,.017*h,1.18,0xe4e1cf);
  }
  function avenue(x1,z1,x2,z2,n,height=10,kind='broad'){
    for(let j=0;j<n;j++){
      const s=(j+.5)/n;
      tree(x1+(x2-x1)*s,z1+(z2-z1)*s,height*(.8+rand()*.33),kind);
    }
  }
  const road=(x,z,w,d,y=.065)=>{
    slab(x,z,w,d,0x696e74,y,0,tar);
    mark(x,z,w,d,'road');
    const across=w>d;
    const axis=(u,v,l,b,c)=>slab(x+(across?u:v),z+(across?v:u),across?l:b,across?b:l,c,y+.007);
    const width=across?d:w,len=across?w:d;
    for(let i of [-1,1])axis(0,(width/2-.24)*i,len,.112,0xede7db);
    for(let j=3;j<len-1;j+=6)axis(j-len/2,0,2.5,.102,0xeed39c);
  };
  function zebra(x,z,north=true){
    for(let i=-4;i<=4;i++) slab(x+(north?i*.76:0),z+(north?0:i*.76),north?.36:3.15,north?3.15:.36,0xf2eee2,.097);
  }
  grass(0,0,3500,3500,-.12);
  grass(14,-218,580,448,.001);
  walk(12,-210,570,390,0xd8beaa,.016);
  for(const [x,z,w,d] of [[-220,-216,119,434],[7,-392,347,99],[0,-215,82,68],[-122,-22,130,40],[108,-20,116,40],[1,-59,84,51],[-95,-162,75,26],[108,-164,64,21],[110,-203,62,22],[110,-78,58,18],[-99,-303,55,20],[97,-303,55,20]])grass(x,z,w,d);
  // Sports markings match the actual scene: one oval and its northern hard courts.
  mark(-217.5,-98,94,178,'field');
  mark(-220,-226,102,59,'court');
  buildSports(scene,block,mark);
  // Red-brick courtyard paving and approach paths; not sports grounds.
  // Approach paths and bordering plantings at the west and east ends.
  grass(-155,-22,42,40);
  for(const [x,z,d] of [[-152,-32,22],[178,-26,34]]){
    for(const side of [-1,1]){
      const u=x+side*3;
      if(x<0){
        const end=z+d*.45,start=-33.2;
        if(end>start)g.hedge(u,(start+end)/2,2.8,end-start,1.04);
      }else g.hedge(u,z,2.8,d*.9,1.3);
    }
    for(let j=0;j<4;j++)tree(x,-38+6*j,7+j*.7);
  }
  for(let j=0;j<5;j++){
    const z=-8-j*4.5;
    walk(-110,z,59,3.8,[0x759747,0x70934d,0x61893f,0x8c9d5d][j%4],.061);
  }
  walk(-96,-78,86,33,0xeddac8);
  // Brick inset framed by a pale concrete apron and narrow planting strips.
  const courtyardInset=new T.MeshLambertMaterial({alphaTest:.5,map:canvasMap(768,256,(c,w,h)=>{
    c.beginPath();c.moveTo(36,18);c.lineTo(w-36,18);c.lineTo(w-12,48);
    c.lineTo(w-12,h-48);c.lineTo(w-36,h-18);c.lineTo(36,h-18);
    c.lineTo(12,h-48);c.lineTo(12,48);c.closePath();c.clip();
    c.fillStyle='#b78779';c.fillRect(0,0,w,h);
    const shades=['#c39c8c','#bc9385','#ab796b','#b88a7b','#c49886'];
    for(let j=0;j<32;j++)for(let i=-1;i<97;i++){
      c.fillStyle=shades[((i+1)*13+j*37+(i+1)*j*7)%5];c.fillRect(i*8+4*(j%2),j*8,7.2,7.25);
    }
  })});
  slab(-93,-79,49,17,0xffffff,.058,0,courtyardInset);
  for(const side of [-1,1])for(let i=0;i<8;i++){
    const x=-125+i*8.65,z=-79+side*12.65;
    slab(x,z,5.15,1.38,0x898578,.067);
    slab(x,z,4.84,1.11,0x655644,.073);
    if(i%2===0)g.hedge(x,z,3.9,.82,.42);
  }
  slab(0,-121,84,106,0xe9e7df,.081,0,tile);
  for(const side of [-1,1]){
    for(let j=0;j<37;j++){
      const z=-69.5-j*2.86;
      slab(side*42.08,z,.29,2.78,j%5===0?0xd1cdc0:0xbcc0ba,.096);
    }
  }
  slab(0,-52,16,39,0xeee8dd,.082,0,tile);
  mark(0,-121,84,106,'plaza');
  for(let i=-6;i<=6;i++) slab(i*7,-121,.32,106,Math.abs(i)===1?0xb5968e:0xa6adb0,.09);
  for(let i=0;i<16;i++){
    const z=-68-7*i;
    for(const s of [-1,1])slab(s*24.5,z,35,.25,0xa6adb0,.093);
    slab(0,z,14,.3,0xcf9991,.092);
  }
  for(let i=0;i<5;i++)slab(0,-38-i*7,16,.35,0xcb9890,.093);
  // The north cross street, school axis and the two side drives.
  for(const [x,z,w,d] of [[-150,-240,8,398],[150,-344,8,175],[-46,-144,8,230],[46,-144,8,230],[176,-228,9,424],[273,-220,7,434],[-48,-300,8,87],[47,-300,8,87]])road(x,z,w,d);
  for(const [i,[x,z,w,d]] of [[-108,-38,135,7],[109,-38,131,7],[0,-177.5,98,7],[0,-259,552,10],[75,-343,440,7],[-96,-121,104,7],[111,-121,128,7],[228,-164,94,8],[13,-27,332,16]].entries())if(w)road(x,z,w,d,.075+i*.00069);
  for(let s of [-1,1]){
    for(let z of [-121,-45,-169,-136,-108])zebra(s*46,z);
    zebra(s*54,-121,false);zebra(s*35,-177.5,false);
    if(s<0)zebra(-150,-189);
    // Paired tree grates along the blue-gray border of the square.
    for(let j=0;j<13;j++){
      const z=-76-j*7.45;
      for(let u=0;u<2;u++){
        const x=s*(35.1+u*5.28);
        box(x,.19,z,2.4,.26,2.4,0xadaea2);
        slab(x,z,2.09,2.09,0x674f37,.325);
        tree(x,z,5.1+rand()*1.4);
      }
      if(j%3===0){
        lamp(s*41.4,z-2.2,-s*PI/2);g.bench(s*34.5,z-3.65,-s*PI/2);block(s*34.5,z-3.65,.58,1.9);
      }
    }
    for(let j=0;j<16;j++){
      let x=s*(10.9+rand()*28),z=-37-rand()*29;
      tree(x,z,7+rand()*5);
    }
    for(let [x,z,w,d] of [[10,-52,2,27],[40,-52,1.6,29],[25,-37,29,2],[25,-66,30,1.6],[26,-43,18,2],[26,-57,15,2]]){
      g.hedge(s*x,z,w,d,1.12);
    }
    if(s<0)for(let z of [-253,-265]){
      avenue(-145,z,167,z,38,11);avenue(181,z,268,z,12,10);
    }
    for(let [x,z1,z2] of [[s*51,-41,-113],[s*51,-129,-247],[s*41,-186,-245]])avenue(x,z1,x,z2,Math.round((z1-z2)/8),9.3);
    for(let z of [-74,-103,-140,-169,-207,-235]){
      lamp(s*51,z,-s*PI/2);
      if(s<0)lamp(-155,z,PI/2);else lamp(170,z,PI/2);
    }
    // Paired glades at the front of the campus.
    for(let i=0;i<40;i++){
      const x=s*(58+rand()*77),z=-2-rand()*30;
      if(s<0&&x< -79&&z>-29&&z< -6)continue;
      if(s>0&&Math.abs(z+17)<6)continue;
      tree(x,z,6+rand()*6,i%4?'broad':'willow');
    }
    for(let i=0;i<12;i++){
      const z=-269-i*12;
      tree(s*52,z,9+rand()*3,'poplar');
    }
  }
  // Use the photographed road-edge treatment on the lane between the west
  // sports area and the academic wings, without placing unlocated monuments.
  for(const s of [-1,1]){
    const curb=-150+s*4.12;
    walk(-150+s*5.32,-146,2.05,194,0xc1a391,.061);
    let start=-243;
    for(const {z,width} of [...fieldAccess].sort((a,b)=>a.z-b.z)){
      const stop=Math.min(-49,z-width/2-.3);
      if(stop>start)box(curb,.079,(start+stop)/2,.15,.14,stop-start,0xb1aa97,0,false);
      start=z+width/2+.3;
      if(start>=-49)break;
    }
    if(start< -49)box(curb,.079,(start-49)/2,.15,.14,-49-start,0xb1aa97,0,false);
    for(let j=0;j<42;j++){
      const z=-51-4.55*j;
      if(fieldAccess.some(p=>Math.abs(p.z-z)<p.width/2+.3))continue;
      box(curb,.148,z,.155,.009,.026,0x888477,0,false);
    }
    for(const z of [-72,-119,-180,-230]){
      box(curb+s*.31,.08,z,.49,.041,.74,0x646969,0,false);
      for(let q=-3;q<=3;q++)box(curb+s*.31,.104,z+q*.087,.423,.008,.03,0x959994,0,false);
    }
  }
  // Carry the east-west routes through the planting strips and into the oval.
  for(const {z,west,east,width} of fieldAccess){
    const cx=(west+east)/2,len=east-west;
    slab(cx,z,len,width,0xc9c3ae,.123,0,tile);
    mark(cx,z,len,width,'road');
    for(const side of [-1,1]){
      const bz=z+side*(width/2+.95);
      walk(cx,bz,len,1.52,0xb79a87,.113);
      box(cx,.16,z+side*(width/2+.18),len,.11,.18,0xafae9e,0,false);
      for(let x=west+.6;x<east;x+=1.05)
        slab(x,z+side*(width/2+.18),.027,.18,0x898a7e,.218);
      for(const x of [-174.5,-158.9]){
        slab(x,z+side*(width/2-.31),.52,.42,0x535c59,.131);
        for(let q=-3;q<=3;q++)slab(x+q*.065,z+side*(width/2-.31),.026,.34,0x899491,.135);
      }
      for(const x of [-163,-158.5]){
        const pz=z+side*(width/2+2.12);
        box(x,.13,pz,1.86,.22,1.72,0x959589,0,false);
        slab(x,pz,1.62,1.49,0x695843,.25,0,brick);
        for(const s of [-1,1]){
          box(x+s*.854,.25,pz,.142,.089,1.72,0xb7b2a3,0,false);
          box(x,.25,pz+s*.793,1.57,.089,.127,0xb4b0a1,0,false);
          for(let i=0;i<5;i++)orb(x+s*(.19+i*.082),.29+(i%3)*.035,pz+.46*Math.cos(i*2.39+s),.16+(i%3)*.046,[0x486841,0x66834a,0x728750][i%3]);
        }
      }
    }
    for(let x=-151.7;x<-148.5;x+=.54)
      slab(x,z,.28,3.4,0xf6ecd5,.134);
    for(let q=-4;q<=4;q++)slab(-168.02,z+q*.64,.23,.318,0xd6c395,.135);
  }
  for(const z of [-253,-265])avenue(-145,z,-268,z,12,10);
  for(const x of [-156,-143,169,183,265]){
    for(const [z1,z2] of [[-38,-115],[-128,-249],[-269,-333],[-348,-435]])avenue(x,z1,x,z2,Math.round((z1-z2)/8),10.8,x===-143?'poplar':'broad');
  }
  for(let z of [-110,-132]){
    avenue(-140,z,-57,z,12,9.4);avenue(56,z,164,z,13,9);
  }
  for(let z of [-46,-70,-90])avenue(-125,z,-59,z,9,z===-46?6.8:4.6);
  avenue(60,-46,163,-46,14,9);
  for(const [x,z] of [[-98,-163],[109,-164],[110,-204],[100,-302],[-98,-302]]){
    for(let s of [-1,1])avenue(x-24,z+4.8*s,x+24,z+4.8*s,7,9.4);
  }
  for(let i=0;i<80;i++){
    const x=41+Math.sin(i*2.4)*rand()*99,z=-390+Math.cos(i*2.4)*rand()*37;
    tree(x,z,7+rand()*6);
  }
  const seatRooms=[],setNight=buildings(k,g,seatRooms,trees);
  // White stone flag platform and a flag cut from a single curved cloth surface.
  const pole=-162;
  block(-96,-218.4,12,1.37);block(0,-192.4,11,1.55);
  for(const s of [-1,1]){block(s*10,-189.34,.68,.72);block(s*11.6,-185.35,.55,8.6)}
  for(const x of [-31,-11,11,31]){
    block(x,-173.3,.42,.42);
    slab(x,-173.3,15,15,0xffeca8,.18,0,pools);
  }

  // Stone rostrum: square posts, carved panels and front/side access stairs.
  const stone=0xf2eee3, baseStone=0xd3d0c4, jointStone=0xc3c0b4;
  box(0,.14,pole,7.78,.28,5.94,baseStone);
  box(0,.61,pole,7.55,.76,5.70,stone);
  box(0,1.025,pole,7.86,.135,5.98,0xe5e1d4);
  box(0,1.118,pole,7.72,.092,5.86,stone);
  const relief=new T.MeshLambertMaterial({map:canvasMap(384,128,(c,w,h)=>{
    c.fillStyle='#e9e4d7';c.fillRect(0,0,w,h);
    c.strokeStyle='#c9c2b2';c.lineWidth=4;c.strokeRect(10,9,w-20,h-18);
    c.strokeStyle='#cfc8b8';c.lineWidth=3;
    for(let i=0;i<5;i++){
      const x=45+i*73;
      c.beginPath();c.moveTo(x-33,98);c.bezierCurveTo(x-18,26,x+7,26,x+17,62);
      c.bezierCurveTo(x+21,88,x-8,89,x-8,68);c.bezierCurveTo(x-8,54,x+7,51,x+10,61);c.stroke();
      c.beginPath();c.moveTo(x-28,105);c.bezierCurveTo(x-2,86,x+21,97,x+31,69);c.stroke();
    }
  })});
  function stonePost(x,z){
    box(x,1.23,z,.28,.17,.28,baseStone);
    box(x,1.54,z,.20,.55,.20,stone);
    for(let j=0;j<4;j++)box(x,1.56+j*.067,z,.235,.029,.235,j%2?stone:0xe6e2d5);
    box(x,1.84,z,.251,.067,.251,stone);
  }
  function rail(x,z,w,a){
    box(x,1.43,z,w,.47,.12,stone,a);
    box(x,1.7,z,w+.06,.078,.155,stone,a);
    box(x,1.213,z,w+.06,.055,.17,baseStone,a);
    for(const side of [-1,1])panel(x+side*.064*Math.sin(a),1.43,z+side*.064*Math.cos(a),w-.07,.377,a+(side<0?PI:0),relief);
  }
  function stoneStair(a,offset){
    const sin=Math.sin(a),cos=Math.cos(a);
    const pt=(u,d)=>[u*cos+d*sin,pole-u*sin+d*cos];
    for(let j=0;j<7;j++){
      const h=1.16-j*.157,d=offset+.15+j*.305,[x,z]=pt(0,d);
      box(x,h/2,z,1.76,h,.316,stone,a);
      box(x,h-.028,z,1.81,.027,.32,baseStone,a);
    }
    // The scroll-shaped side panels are cut from a curved stone profile.
    const p=new T.Shape();
    p.moveTo(0,1.13);p.lineTo(2.20,.035);p.lineTo(2.20,.27);
    p.bezierCurveTo(1.94,.31,1.94,.64,1.56,.56);
    p.bezierCurveTo(1.45,1.05,1.18,1.01,.97,.89);
    p.bezierCurveTo(.85,1.26,.57,1.20,.46,1.21);
    p.bezierCurveTo(.30,1.36,.26,1.67,0,1.68);p.closePath();
    const geom=new T.ExtrudeGeometry(p,{depth:.135,bevelEnabled:true,bevelThickness:.023,bevelSize:.022,bevelSegments:2,steps:1,curveSegments:9});
    const mat=new T.MeshLambertMaterial({color:stone});
    for(const side of [-1,1]){
      const [x,z]=pt(side*.97,offset);
      const mesh=new T.Mesh(geom,mat);mesh.rotation.y=a-PI/2;mesh.position.set(x,.011,z);scene.add(mesh);
      const [cx,cz]=pt(side*1.055,offset+1.23);
      const disc=new T.Mesh(new T.CylinderGeometry(.212,.212,.021,22),new T.MeshLambertMaterial({color:0xe0dbcb}));
      disc.rotation.z=PI/2;disc.rotateOnWorldAxis(v(0,1,0),a);disc.position.set(cx,.9,cz);scene.add(disc);
    }
  }
  for(const x of [-3.67,-1.11,1.11,3.67])stonePost(x,pole+2.77);
  for(const x of [-3.67,-1.18,1.18,3.67])stonePost(x,pole-2.77);
  for(const s of [-1,1]){
    rail(s*2.38,pole+2.77,2.34,0);rail(s*2.39,pole-2.77,2.36,0);
    for(const dz of [-1.88,1.88]){
      rail(s*3.67,pole+dz,1.45,PI/2);
      stonePost(s*3.67,pole+Math.sign(dz)*1.09);
    }
  }
  rail(0,pole-2.77,2.18,0);
  stoneStair(0,2.85);stoneStair(-PI/2,3.76);stoneStair(PI/2,3.76);
  for(const s of [-1,1])for(let i=0;i<7;i++){
    const x=s*(1.42+i*.40),z=pole+4.05+.31*Math.sin(i*.67);
    cyl(x,.15,z,.136,.26,i%3===0?0x925e43:0xb37350);
    orb(x,.39,z,.174,0x4d6640);orb(x-.045,.49,z+.017,.108,[0xa64661,0xbb5260,0x8d385b][i%3]);
  }
  cyl(0,11.80,pole,.105,20.95,0xc4ced5);
  cyl(0,1.51,pole,.49,.68,0xe3ded0);
  cyl(0,1.27,pole,.60,.23,0xcac5b9);
  orb(0,22.3,pole,.18,0xf1c661);
  block(0,pole,6.4,4.8);
  const flagMap=canvasMap(600,400,c=>{
    c.fillStyle='#e42318';c.fillRect(0,0,600,400);c.fillStyle='#ffde3c';
    for(let [x,y,r,a] of [[100,100,60,0],[200,40,20,-2.11],[240,80,20,-1.71],[240,140,20,-1.29],[200,180,20,-.89]]){
      c.beginPath();
      for(let i=0;i<10;i++){const ang=a+i*PI/5,d=i%2?r*.382:r;c.lineTo(x+d*Math.sin(ang),y-d*Math.cos(ang))}
      c.closePath();c.fill();
    }
  });
  const flag=new T.Mesh(new T.PlaneGeometry(4.5,3,24,3).translate(2.25,-1.5,0),new T.MeshLambertMaterial({map:flagMap,side:T.DoubleSide}));
  flag.position.set(.09,22.09,pole);scene.add(flag);
  const pos=flag.geometry.attributes.position;
  const rest=new Float32Array(pos.array);
  function wave(t){
    for(let i=0;i<pos.count;i++){
      const x=rest[i*3];
      pos.setZ(i,.1*x*Math.sin(x*2.05-t*3+rest[i*3+1]*.32));
      pos.setY(i,rest[i*3+1]-x*.17+x*.028*Math.cos(x*1.3-t*2));
    }
    pos.needsUpdate=true;flag.geometry.computeVertexNormals();
  }
  for(const x of [-31,-11,11,31]){
    const gold=0xb18a43,z=-173.3;
    cyl(x,3.52,z,.118,7.04,gold);cyl(x,.47,z,.26,.89,0x947038);
    for(const y of [.13,.79,1.32,6.03])cyl(x,y,z,.173,.075,0xc69a52);
    for(let i=0;i<6;i++){
      const a=i*PI/3,dx=Math.cos(a),dz=Math.sin(a);
      const elbow=v(x+dx*.38,6.38,z+dz*.38),cup=v(x+dx*.61,6.68,z+dz*.61);
      line(v(x,6.08,z),elbow,.066,gold);line(elbow,cup,.054,gold);
      cyl(cup.x,cup.y,cup.z,.112,.12,0xc69a52);
      orb(cup.x,cup.y+.2,cup.z,.18,0xfff5d9,true);
    }
    orb(x,7.24,z,.225,0xfff5d9,true);
  }
  courtyard(k,tree,walk,grass);
  teachingCourt(k,grass,trees);
  sage(k);
  entrance(k);
  walk(0,-5,110,31,0xe2d8c6,.055);
  road(0,16,980,17);
  road(-294,-130,28,1180);
  for(const s of [-1,1]){
    for(let i=0;i<(s<0?24:12);i++){
      const px=s*(34+i*3);
      slab(px,-22.24,.13,5.24,0xf5f4e2,.107);
      if(i%3===0)continue;
      const cc=[0xf4eee0,0x7693a3,0xebeadf,0x44566b,0xb8543e,0xdbdbd2][(i+(s+1))%6];
      box(px+1.5,.57,-22.14,1.85,.86,4.32,cc);
      box(px+1.5,1.16,-22.18,1.66,.67,2.46,0x41515b);
      box(px+1.5,1.52,-22.22,1.67,.1,2.24,cc);
      for(let sx of [-1,1])for(let sz of [-1,1]){
        box(px+1.5+.87*sx,.35,-22.10+1.38*sz,.24,.58,.63,0x34383c);
        box(px+1.5+.63*sx,.72,-22.14+2.15*sz,.41,.17,.08,sz===1?0x942a21:0xf7e1b6);
      }
      shadow(px+1.5,-22.14,4,7);
      block(px+1.5,-22.14,1.87,4.3);
    }
    for(let j=0;j<6;j++)slab(s*(10+j*1.1),1,.56,10,0xf7f5e7,.104);
    for(let i=0;i<9;i++)tree(s*(34+i*11),4,9.5);
    const width=s<0?247:276;
    box(s*(28+width*.5),1,1,width,2,.42,0xe2dbce);block(s*(28+width*.5),1,width,.5);
  }
  // Covered vine walk with alternating beams, seating and muted terracotta posts.
  walk(104,-17,68,4.7,0xd4c7b2,.071);
  for(let i=0;i<16;i++){
    const x=74+i*4;
    for(let s of [-1,1]){
      cyl(x,1.79,-17+1.8*s,.21,3.65,0xc78372);
      block(x,-17+1.8*s,.42,.42);
      if(i===0)continue;
      box(x-2,3.7,-17+1.8*s,4,.24,.34,0xe2d7c0);
      box(x-2,.6,-17+1.8*s,4,.148,.54,0xd7b6a6);
      if(rand()<.65)g.hedge(x-2,-17+s*2.4,3.5,.82,1.15);
      for(let j=0;j<6;j++){
        const xx=x-rand()*4;
        orb(xx,3.89+rand()*.3,-17+s*(.59+rand()*1.55),.42+rand()*.4,[0x548240,0x7c9e44,0x497642][j%3]);
      }
    }
    if(i!==0)for(let j=0;j<6;j++)box(x-j*4/6,3.91,-17,.21,.24,4.82,0xebdfcd);
  }
  // Faded neighbourhood beyond the campus edges.
  for(let z of [-443]) box(13,1.23,z,583,2.5,.49,0xd6d5c9);
  for(let x of [-278,305])box(x,1.21,-220,.5,2.43,443,0xd6d5c9);
  for(let x=-262;x<300;x+=8){
    tree(x,-439,9+rand()*5,'poplar',false);tree(x,29,8+rand()*3,'broad',false);
  }
  for(let z=-430;z<0;z+=8){
    tree(-275,z,8+rand()*4,'broad',false);tree(301,z,9+rand()*4,'poplar',false);
  }
  for(let j=0;j<12;j++){
    const z=-40-8.4*j;
    tree(-165.8,z,7.6+rand()*1.8);
    if(j%2===0&&!approachReserved(-163.7,z,2))g.bench(-163.7,z,PI/2);
  }
  // The green belt and the surrounding streets fade into the horizon.
  for(let i=0;i<850;i++){
    let x=-580+rand()*1120,z=rand()>.5?-453-rand()*56:42+rand()*34;
    if(i<240){x=i<120?338+rand()*38:-325-rand()*38;z=-465+rand()*540}
    const h=5+rand()*8;
    box(x,h*.24,z,.65,h*.5,.65,0x705b47,0,false);
    orb(x,h*.68,z,h*.45,[0x476749,0x547b4e,0x7b904b,0x739657][i%4]);
  }
  for(let i=0;i<17;i++){
    const x=-323+i*40;
    for(let z of [-484,55]){
      const h=4+rand()*6;
      box(x,h/2,z,34,h,23,0xbcc3c3,0,false);
      box(x,h+.2,z,35,.43,24,[0x699cb4,0xbabdb3,0x9ba8ab][i%3],0,false);
    }
  }
  for(const x of [-367,375])slab(x,-150,24,1280,0x6c7378,.002);
  for(const z of [-546,112])slab(0,z,1690,25,0x6c7378,.004);
  town(k);
  g.finish();k.finish();
  const grid=new Map();
  for(const rect of k.obstacles){
    const [x0,x1,z0,z1]=rect;
    for(let i=Math.floor((x0-1)/8);i<=Math.floor((x1+1)/8);i++)for(let j=Math.floor((z0-1)/8);j<=Math.floor((z1+1)/8);j++){
      const id=i+1000*j;
      if(!grid.has(id))grid.set(id,[]);
      grid.get(id).push(rect);
    }
  }
  function obstacleHeight(x,z){
    if(x< -277||x>303||z< -442||z>22)return Infinity;
    const list=grid.get(Math.floor(x/8)+1000*Math.floor(z/8));
    let top=0;
    if(list)for(const [x0,x1,z0,z1,h] of list){
      if(x>x0-.29&&x<x1+.29&&z>z0-.29&&z<z1+.29){
        if(h===undefined)return 17;
        top=Math.max(top,h);
      }
    }
    return top;
  }
  function walkHeight(x,z){
    let floor=0;
    for(const [px,pz,w,d,h] of k.walkSurfaces)if(Math.abs(px-x)<w/2&&Math.abs(pz-z)<d/2)floor=Math.max(floor,h);
    return floor;
  }
  return {wave,walkHeight,seatRooms,night:on=>{setNight(on);pools.opacity=on ? .62 : 0},clear:(x,z)=>obstacleHeight(x,z)===0,obstacleHeight,plans:k.plans};
}

function town({box,panel}){
  const palette=[0xb5b1a6,0xdfd6c4,0xc6ccd1,0xd6c9b9,0xbab5a9];
  const map=canvasMap(256,256,c=>{
    c.fillStyle='#faf9f4';c.fillRect(0,0,256,256);
    for(let i=0;i<5;i++)for(let j=0;j<6;j++){
      c.fillStyle=rand()>.56?'#737f88':'#87949e';c.fillRect(8+i*51,10+j*42,31,26);
      c.fillStyle='#bcbebc';c.fillRect(23+i*51,10+j*42,3,26);
    }
  });
  const face=new T.MeshLambertMaterial({map});
  for(let i=0;i<340;i++){
    const x=rand()*1690-845,z=rand()*1500-915;
    if(x> -341&&x<366&&z<81&&z>-507)continue;
    const tower=z>60&&z<230||z<-560&&z>-670;
    const h=tower?44+rand()*46:5+rand()*21,w=22+rand()*24,d=16+rand()*14;
    const color=palette[i%palette.length];
    box(x,h/2,z,w,h,d,color,0,false);box(x,h+1,z,w*.55,2,d*.7,0xaaa9a7,0,false);
    const n=Math.ceil(h/22);
    for(let side of [-1,1])for(let j=0;j<n;j++){
      panel(x,h/n*(j+.5),z+side*(d/2+.12),w*.95,h/n,side<0?PI:0,face,color);
      panel(x+side*(w/2+.11),h/n*(j+.5),z,d*.83,h/n,side*PI/2,face,color);
    }
  }
}
