import {exteriorBrickMaterial} from './exterior-brick.js';
import {mountMarket} from './indoor-market.js';
import {finishPavements, asphalt, insetBrick, seed} from './pavement.js';
import {northWall,eastGate,courtGate,entryDisplay} from './site-plan.js';
import {northLane,northLaneEdges,northLaneSite} from './north-lane-site.js';
import {northLaneWall} from './north-lane-wall.js';
import {northLanePlanting} from './north-lane-planting.js';
import {streetDetails} from './street-details.js';
import {chongxinSite,chongxinCrossing} from './chongxin-site.js';
import {trackWalk,trackWalkCut,trackWalkPaving} from './track-walk.js';
import {trackWalkPlanting} from './track-walk-planting.js';
import {trackWalkBrick} from './track-walk-brick.js';
import {trackWalkHardware,trackContextTower} from './track-walk-hardware.js';
import {entranceDisplay,createLedDisplay} from './entrance-display.js';
import {entrance,sage,courtyard} from './landmarks.js';
import * as T from 'three';
import {v,rand,skipRand,canvasMap,PI,kit} from './kit.js';
import {getBakedTexture} from './baked.js';
import {createGarden} from './garden.js';
import {buildSports} from './sports.js';
import {buildings} from './buildings.js';
import {teachingCourt,courtyardTrees} from './teaching-court.js';
import {fieldAccess,approachReserved,athletics,eastFence,besideAthletics,northFence,southFence} from './field-access.js';
import guestPose from './classroom-guest-placement.json' with {type:'json'};

function groundMaterial(size,lines=0,grass=false,bakedKey=''){
  const baked=bakedKey?getBakedTexture(bakedKey,{colorSpace:T.SRGBColorSpace,repeat:true,anisotropy:4}):null;
  let tex=baked;
  if(baked){
    // Preserve exact global kit.js PRNG state without running 262,144+ pixel noise steps.
    skipRand(lines*lines+512*512+(grass?6000*3:0));
  }else{
    tex=canvasMap(512,512,(ctx,w,h)=>{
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
    if(!lines&&!grass)asphalt(ctx,w,h);
    if(lines){
      // A worn edge, not a uniformly black grid. Real joint widths are
      // subpixel in the aerial view and filter away with the mipmaps.
      const step=w/lines,r=seed(lines+102);
      for(let i=0;i<lines;i++)for(let j=0;j<lines;j++){
        const u=i*step,p=j*step;
        ctx.strokeStyle='#fdfbf0a8';ctx.lineWidth=.74;
        ctx.beginPath();ctx.moveTo(u+step-1,p+.93);ctx.lineTo(u+.9,p+.93);
        ctx.lineTo(u+.9,p+step-1);ctx.stroke();
        ctx.fillStyle='#63564427';
        ctx.fillRect(u+step*.72*r(),p-.4,2.3*r(),1.1+r());
      }
    }
    if(grass) for(let i=0;i<6000;i++){
      ctx.fillStyle=rand()<.5?'#3451321a':'#fcffc721';
      ctx.fillRect(rand()*512,rand()*512,2,7);
    }
  });
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
  }
  const mat=new T.MeshLambertMaterial({map:tex});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\n vMapUv = (instanceMatrix * vec4(position, 1.)).xz/'+size.toFixed(1)+';');
  };
  mat.customProgramCacheKey=()=>String(size);
  return mat;
}
import {classDoorHeight} from './class-door-control.js';
export function campus(scene,gate=null,models={},redBrickMap=null){
  const pending=models.pending||{};
  const hasTeaching=!!(models.teaching||pending.teaching);
  const hasSport=!!(models.sport||pending.sport);
  const hasGate=!!(models.gate||pending.gate);
  // Local components are placed by the building; no duplicate at world zero.
  for(const [name,zone] of Object.entries(models))if(name!=='landscapeBench'&&name!=='landscapeDrain'&&name!=='plazaGinkgo'&&name!=='plazaTreeWell'&&name!=='chongliPlinth'&&name!=='classWings'&&name!=='fictionalPassage'&&zone?.isObject3D)scene.add(zone);
  const k=kit(scene),g=createGarden(scene,models.landscapeBench),trees=courtyardTrees(k,g);
  const {box,cyl,orb,line,panel,slab,label,block,mark,shadow}=k;
  if(models.classroomGuest){
    const [x,,z]=guestPose.position;
    block(x,z,...guestPose.footprint);
  }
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
  const turf=groundMaterial(13,0,true,'ground-turf'),tile=groundMaterial(8,12,false,'ground-tile'),
    brick=groundMaterial(6,22,false,'ground-brick'),tar=groundMaterial(14,0,false,'ground-tar');
  const surfaces=new Map([[turf,'grass'],[tile,'concrete'],[brick,'brick'],[tar,'asphalt']]);
  const brickDetail=redBrickMap?exteriorBrickMaterial(redBrickMap):null;
  if(brickDetail)surfaces.set(brickDetail,'brick');
  const authoredRed = new Set([0xcf9880,0xd5a990,0xc1a391,0xb79a87]);
  const walk=(x,z,w,d,color=0xe6c2af,y=.052)=>{
    const native=brickDetail&&authoredRed.has(color);
    return slab(x,z,w,d,native?0xffffff:color,y,0,native?brickDetail:brick);
  };
  const grass=(x,z,w,d,y=.034)=>slab(x,z,w,d,0x779751,y,0,turf);
  function tree(x,z,h=9,kind='broad',solid=true){
    if(approachReserved(x,z,1.3)||x>=-170&&x<=-154&&Math.abs(z-courtGate)<3)return;
    // Keep the photographed approach to the new ramp and mural clear.
    if(hasTeaching&&x===-51&&Math.abs(z+93)<.1)return;
    if(x===-51&&z< -133&&z> -192)return trees.plant(x,z,z,h*.73,false);
    g.tree(x,z,h,kind);
    if(z===-70||z===-88.95||z===-90){
      const tint=0x968f7e;
      slab(x,z,1.31,1.17,0x604e3a,.097);
      for(const side of [-1,1]){
        box(x+side*.67,.086,z,.09,.11,1.34,tint,0,false);
        box(x,.086,z+side*.626,1.24,.11,.091,tint,0,false);
      }
      shadow(x,z,1.96,1.66,.104);
    }
    if(solid)block(x,z,.47,.47);
    shadow(x,z,h*.99,h*.99);
    if(h>7&&kind==='poplar')cyl(x,.62,z,.019*h,1.18,0xe4e1cf);
  }
  const trackWalkHere=z=>z>trackWalk.start&&z<trackWalk.end;
  function avenue(x1,z1,x2,z2,n,height=10,kind='broad',replaceSegment=false){
    for(let j=0;j<n;j++){
      const s=(j+.5)/n, z=z1+(z2-z1)*s, h=height*(.8+rand()*.33);
      // Consume the same seeded draw to keep every non-target tree fixed.
      if(replaceSegment&&(trackWalkHere(z)||(x1===-156&&besideAthletics(z))))continue;
      tree(x1+(x2-x1)*s,z,h,kind);
    }
  }
  const road=(x,z,w,d,y=.065)=>{
    const formerTrack=x===trackWalk.x&&z===-145&&d===228;
    const trackSegments=formerTrack?trackWalkCut(z-d/2,z+d/2):null;
    if(trackSegments){
      for(const [l,r] of trackSegments){
        slab(x,(l+r)*.5,w,r-l,0x747475,y,0,tar);
        mark(x,(l+r)*.5,w,r-l,'road');
      }
    }else{
      slab(x,z,w,d,0x747475,y,0,tar);
      mark(x,z,w,d,'road');
    }
    const across=w>d;
    const axis=(u,v,l,b,c)=>slab(x+(across?u:v),z+(across?v:u),across?l:b,across?b:l,c,y+.007);
    const width=across?d:w,len=across?w:d;
    const forecourt=z===-27&&across;
    for(let i of [-1,1]){
      const crossing=i!==0&&!across&&x===chongxinSite.roadX&&z===-144;
      if(trackSegments){
        for(const [l,r] of trackSegments)axis((l+r)*.5-z,(width/2-.24)*i,r-l,.112,0xede7db);
      }else if(across&&z===northLane.roadZ&&x===61){
        for(const [l,r] of northLaneEdges(x-len/2,x+len/2))
          axis((l+r)/2-x,(width/2-.24)*i,r-l,.112,0xede7db);
      }else if(crossing){
        const lower=z-len/2,upper=z+len/2, c=chongxinSite.crossingZ, offset=(width/2-.24)*i;
        for(const [l,r] of [[lower,c-1.75],[c+1.75,upper]])axis((l+r)/2-z,offset,r-l,.112,0xede7db);
      }else if(forecourt&&i<0){
        // The plaza and the curved curb interrupt the northern paint stripe.
        for(const [l,r] of [[x-len/2,-41],[28,x+len/2]])
          axis((l+r)/2-x,-width/2+.24,r-l,.112,0xede7db);
      }else axis(0,(width/2-.24)*i,len,.112,0xede7db);
    }
    for(let j=3;j<len-1;j+=6){
      if(forecourt&&Math.abs(x+j-len/2)<34)continue;
      if(!across&&x===chongxinSite.roadX&&z===-144&&Math.abs(z+j-len/2-chongxinSite.crossingZ)<3.12)continue;
      if(formerTrack){
        const mid=z+j-len/2;
        for(const [l,r] of trackWalkCut(mid-1.25,mid+1.25))axis((l+r)*.5-z,0,r-l,.102,0xeed39c);
      }else axis(j-len/2,0,2.5,.102,0xeed39c);
    }
  };
  function zebra(x,z,north=true){
    for(let i=-4;i<=4;i++) slab(x+(north?i*.76:0),z+(north?0:i*.76),north?.36:3.15,north?3.15:.36,0xf2eee2,.097);
  }
  grass(0,0,3500,3500,-.12);
  grass(14,-133,580,270,.001);
  walk(12,-131,570,263,0xd8beaa,.016);
  for(const [x,z,w,d] of [[-220,-131,119,262],[0,-240,82,50],[0,-215,82,68],[-108.75,-22,103.5,40],[108,-20,116,40],[1,-59,84,51],[-95,-162,75,26],[108,-164,64,21],[110,-203,62,22],[110,-78,58,18],[225,-194,62,9],[225,-219,62,9],[225,-32,62,9],[225,-57,62,9]])grass(x,z,w,d);
  // Sports markings match the actual scene: one oval and its northern hard courts.
  mark(athletics.x,athletics.z,athletics.width,athletics.depth,'field');
  // Continuous green grade under the translated athletics footprint; the north
  // hard courts and the narrow road sit on their own, higher, unchanged grades.
  grass((eastFence-163)/2,(northFence+southFence)/2,eastFence+163,southFence-northFence,.035);
  mark(-220,-226,102,59,'court');
  buildSports(scene,block,mark,hasSport,surfaces);
  if(models.teaching&&!models.teaching.userData.interactiveBinRetired)block(-53.48,-90.59,.54,.54,1.59);
  if(models.sport&&!models.sport.userData.interactiveBinRetired)block(-169.16,-221.94,.62,.60,1.10);
  // The strip is identified on aerials and DS14, not a second sports ground.
  // Position-based variation avoids displacing the established east half.
  for(let i=0;i<17;i++)tree(-266.5+i*5.74,-193.1+.49*Math.sin(i*5.6),7.1+(Math.sin(i*3.6)+1)*1.3);
  // Red-brick courtyard paving and approach paths; not sports grounds.
  // Approach paths and bordering plantings at the west and east ends.

  g.hedge(eastFence+.54,-27.65,.65,9.8,.82);
  g.hedge(-149,-27.65,2.8,11.1,1.04);
  for(let j=0;j<3;j++)tree(-152,-26+6*j,7+j*.7);
  walk(-96,-78,86,33,0xeddac8);
  // Brick inset framed by a pale concrete apron and narrow planting strips.
  const courtyardInset=new T.MeshLambertMaterial({alphaTest:.5,map:getBakedTexture('courtyard-inset',{colorSpace:T.SRGBColorSpace,anisotropy:4,fallbackColor:'transparent'})??canvasMap(1536,512,insetBrick)});
  surfaces.set(courtyardInset,'brick');
  if(hasTeaching)slab(-87,-77.5,58,11.75,0xffffff,.058,0,courtyardInset);
  else slab(-93,-79,49,17,0xffffff,.058,0,courtyardInset);
  for(const side of [-1,1])for(let i=0;i<8;i++){
    const x=-125+i*8.65,z=hasTeaching?(side<0?-88.95:-66.35):-79+side*12.65;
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
  slab(0,-53.825,16,36.35,0xeee8dd,.082,0,tile);
  mark(0,-121,84,106,'plaza');
  for(let i=-6;i<=6;i++) slab(i*7,-121,.32,106,Math.abs(i)===1?0xb5968e:0xa6adb0,.09);
  for(let i=0;i<16;i++){
    const z=-68-7*i;
    for(const s of [-1,1])slab(s*24.5,z,35,.25,0xa6adb0,.093);
    slab(0,z,14,.3,0xcf9991,.092);
  }
  for(let i=0;i<5;i++)slab(0,-38-i*7,16,.35,0xcb9890,.093);
  // The north cross street, school axis and the two side drives.
  for(const [x,z,w,d] of [[-150,-145,8,228],[-46,-144,8,230],[46,-144,8,230],[176,-134,9,250],[eastGate,-124,8,261]])road(x,z,w,d);
  for(const [i,[x,z,w,d]] of [[-108,-38,135,7],[111,-38,131,7],[0,-177.5,98,7],[61,-249,424,7],[-96,-121,104,7],[111,-121,128,7],[224.5,-164,97,8],[224.5,-86,97,8],[-15,-27,270,16]].entries())road(x,z,w,d,.075+i*.00069);
  northLaneSite(k,northLane,surfaces);
  northLaneWall(k,{x0:northLane.wallX0,x1:northLane.wallX1,wallZ:northLane.wallZ,top:northLane.wallTop});
  northLanePlanting(k,g,{...northLane,leftHedgeZ:-244.70,leftTrunkZ:-241.9,rightTrunkZ:-254.09,
    exclusions:[{x:northLane.openingX,half:northLane.openingHalf,side:'left'}],
    rightTrunkExclusions:northLane.lampX.map(x=>({x,half:1}))});
  for(const z of [-86,-164]){zebra(184,z,false);zebra(265,z,false)}
  zebra(176,-125);zebra(146,-38,false);
  chongxinCrossing(k,walk,g);
  trackWalkPaving(k,surfaces);
  const walkingLanePockets=[];
  trackWalkPlanting(k,g,{...trackWalk,sideEdge:trackWalk.width*.5,westFenceX:eastFence,
    plantPocket:(x,z,w,d,kind)=>walkingLanePockets.push([x,z,w,d,kind])});
  trackWalkBrick(k,trackWalk,surfaces,walkingLanePockets);
  trackWalkHardware(k,trackWalk,models.landscapeDrain);
  walk(146,-32,46,6,0xcf9880,.058);
  walk(186,-125,11,60,0xd5a990,.058);
  if(!hasSport)walk(-161,courtGate,15,4.9,0xc09278,.088);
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
        const accent=u===0&&j%3===1;
        if(accent&&models.plazaTreeWell){
          const surround=models.plazaTreeWell.clone(true);
          surround.name='广场树池 · Blender 透水花岗岩';
          surround.position.set(x,.321,z);
          surround.rotation.y=s*j*Math.PI/2;
          scene.add(surround);
        }else slab(x,z,2.09,2.09,0x674f37,.325);
        const h=5.1+rand()*1.4;
        if(accent&&models.plazaGinkgo&&!approachReserved(x,z,1.3)){
          const specimen=models.plazaGinkgo.clone(true);
          specimen.name='广场黄叶树 · Blender';
          specimen.position.set(x,.35,z);
          const scale=h/7.07;
          const width=.94+.08*Math.sin(2.3*j+s);
          specimen.scale.set(scale*width,scale,scale*width);
          specimen.rotation.y=(1.29*j+.61*s);
          scene.add(specimen);
          block(x,z,.47,.47);
          shadow(x,z,h*.9,h*.9);
        }else tree(x,z,h);
      }
      if(j%3===0){
        lamp(s*41.4,z-2.2,-s*PI/2);g.bench(s*34.5,z-3.65,-s*PI/2);block(s*34.5,z-3.65,.58,1.9);
      }
    }
    for(let j=0;j<16;j++){
      let x=s*(10.9+rand()*28),z=-37-rand()*29;
      const h=7+rand()*5;
      if(s>0&&x<30&&z>-47||s<0&&x>-35&&z>-48)continue;
      tree(x,z,h);
    }
    for(let [x,z,w,d] of [[10,-52,2,27],[40,-52,1.6,29],[25,-37,29,2],[25,-66,30,1.6],[26,-43,18,2],[26,-57,15,2]]){
      // The entrance module owns both verges beside the crossing.
      if(s===1&&z===-37){g.hedge(33.8,z,11.4,d,1.12,0x34492b);continue}
      if(s===1&&x===10){g.entranceHedge(10,-55.7,2,19.6,1.12,0x476337,.012);continue}
      if(s<0&&x===10){g.hedge(-10,-56.2,2,18.6,1.06,0x334827);continue}
      if(s<0&&z===-37){g.hedge(s*x,z,w,d,1.06,0x334827);continue}
      if(s===1&&z===-43)continue;
      g.hedge(s*x,z,w,d,1.12);
    }
    for(let [x,z1,z2] of [[s*51,-41,-113],[s*51,-129,-247],[s*41,-186,-245]])avenue(x,z1,x,z2,Math.round((z1-z2)/8),9.3);
    for(let z of [-74,-103,-140,-169,-207,-235]){
      lamp(s*51,z,-s*PI/2);
      if(s<0){if(!trackWalkHere(z))lamp(besideAthletics(z)?eastFence+.65:-155,z,PI/2);}else lamp(170,z,PI/2);
    }
    for(let i=0;i<13;i++){
      const x=s*(55+rand()*(s<0?21:62)),z=-3-rand()*8;
      tree(x,z,6+rand()*5,i%4?'broad':'willow');
    }
  }
  // Use the photographed road-edge treatment on the lane between the west
  // sports area and the academic wings, without placing unlocated monuments.
  for(const s of [-1,1]){
    const curb=-150+s*4.12;
    for(const [l,r] of trackWalkCut(-243,-49)){
      if(s>0||r<=northFence){walk(-150+s*5.32,(l+r)*.5,2.05,r-l,0xc1a391,.061);continue;}
      if(l<northFence)walk(-155.32,(l+northFence)*.5,2.05,northFence-l,0xc1a391,.061);
      // Only a narrow maintenance verge between the full-width road ends and the
      // moved fence. The old 2.05 m strip would otherwise pass beneath the fence.
      const a=Math.max(l,northFence),x0=eastFence+.24,x1=athletics.roadWest-.18;
      walk((x0+x1)/2,(a+r)*.5,x1-x0,r-a,0xc1a391,.061);
    }
    const curbBetween=(l,r)=>{
      for(const [a,b] of trackWalkCut(l,r))box(curb,.079,(a+b)*.5,.15,.14,b-a,0xb1aa97,0,false);
    };
    let start=-243;
    for(const {z,width} of [...fieldAccess].sort((a,b)=>a.z-b.z)){
      const stop=Math.min(-49,z-width/2-.3);
      if(stop>start)curbBetween(start,stop);
      start=z+width/2+.3;
      if(start>=-49)break;
    }
    if(start< -49)curbBetween(start,-49);
    for(let j=0;j<42;j++){
      const z=-51-4.55*j;
      if(trackWalkHere(z)||fieldAccess.some(p=>Math.abs(p.z-z)<p.width/2+.3))continue;
      box(curb,.148,z,.155,.009,.026,0x888477,0,false);
    }
    for(const z of [-72,-119,-180,-230]){
      if(trackWalkHere(z))continue;
      box(curb+s*.31,.08,z,.49,.041,.74,0x646969,0,false);
      for(let q=-3;q<=3;q++)box(curb+s*.31,.104,z+q*.087,.423,.008,.03,0x959994,0,false);
    }
  }
  // Carry the east-west routes through the planting strips and into the oval.
  for(const {z,west,east,width} of fieldAccess){
    const cx=(west+east)/2,len=east-west;
    slab(cx,z,len,width,0xc9c3ae,.123,0,tile);
    const joint=athletics.roadWest;
    // Meet the asphalt at grade without adding a new floor to the established
    // lane. The raised paver height tapers down in its final 0.35 m.
    k.walkSurfaces.push([(west+joint)/2,z,joint-west,width,
      x=>.123*Math.min(1,Math.max(0,(joint-x)/.35))]);
    mark(cx,z,len,width,'road');
    for(const side of [-1,1]){
      const bz=z+side*(width/2+.95);
      walk(cx,bz,len,1.52,0xb79a87,.113);
      box(cx,.16,z+side*(width/2+.18),len,.11,.18,0xafae9e,0,false);
      for(let x=west+.6;x<east;x+=1.05)
        slab(x,z+side*(width/2+.18),.027,.18,0x898a7e,.218);
      for(const x of [west+.62,eastFence+1.06]){
        slab(x,z+side*(width/2-.31),.52,.42,0x535c59,.131);
        for(let q=-3;q<=3;q++)slab(x+q*.065,z+side*(width/2-.31),.026,.34,0x899491,.135);
      }
      // Fit the inherited planter pocket between fence and full-width road.
      // Entire footprint remains west of the roadway and outside both gate mouths.
      const x=eastFence+.57,pz=z+side*(width/2+2.12);
      box(x,.096,pz,.64,.18,1.38,0x959589,0,false);
      slab(x,pz,.53,1.26,0x695843,.194,0,brick);
      for(const s of [-1,1]){
        box(x+s*.282,.194,pz,.075,.068,1.38,0xb7b2a3,0,false);
        box(x,.194,pz+s*.653,.50,.068,.074,0xb4b0a1,0,false);
        for(let i=0;i<3;i++)orb(x+s*.085,.242+(i%3)*.029,pz+s*(i*.245+.02),.116+(i%3)*.016,[0x486841,0x66834a,0x728750][i%3]);
      }
    }
    for(let x=-151.7;x<-148.5;x+=.54)
      slab(x,z,.28,3.4,0xf6ecd5,.134);
    for(let q=-4;q<=4;q++)slab(eastFence-.02,z+q*.64,.23,.318,0xd6c395,.135);
  }
  for(const x of [-156,-143,169,183,265]){
    const sections=x>=169?[[-10,-32],[-44,-79],[-92,-115],[-135,-157],[-171,-242]]:[[-43,-115],[-128,-245]];
    for(const [a,b] of sections)avenue(x,a,x,b,Math.round((a-b)/8),10.8,x===-143?'poplar':'broad',x===-143||x===-156);
  }
  for(const s of [-1,1]){
    const z=courtGate+s*4.8;
    tree(-165.7,z,9.7);
    g.hedge(-166.4,z,2.1,3.7,1.04);
    for(let j=0;j<4;j++)orb(-166+j*.32,.7,z+s*(j-.9)*.77,.76,[0x4f713b,0x56713c,0x668049,0x617c3e][j]);
  }
  for(const z of [-219,-194,-57,-32])avenue(193,z,248,z,7,7.2);
  for(const z of [-219,-238])avenue(-40,z,-4,z,5,9);
  for(const x of [121,128,135,157,164])tree(x,-33,9);
  for(const z of [-153,-135,-115,-96,-66,-40,-16,-194,-224])lamp(182,z,-PI/2);
  for(let z of [-110,-131]){
    avenue(-140,z,-57,z,12,9.4);
    const eastZ=z===-110?-115.9:z;
    avenue(56,eastZ,164,eastZ,13,8.4);
  }
  for(let z of [-46,-70,hasTeaching?-88.95:-90])avenue(-125,z,-59,z,9,z===-46?6.8:4.6);
  avenue(63,-46,139,-46,11,9);avenue(152,-46,163,-46,2,9);
  for(const [x,z] of [[-98,-163],[109,-164],[110,-204]]){
    for(let s of [-1,1])avenue(x-24,z+4.8*s,x+24,z+4.8*s,7,9.4);
  }
  tree(61,-45.7,10.7);
  // DS01 has open sky above the road camera, no speculative tree across it.
  for(const x of [8,21])tree(x,-15.2,7.75);
  // Planted gaps in the western parking strip and the corner by the hall.
  for(const [x,z,h] of [[-32.5,-22,7.36],[-41.5,-22,8.05],[-50.5,-22,8.49],
    [-59.5,-22,9.7],[-76.8,-22.3,13.4],[-76.8,-27.4,11.4],[-77.1,-30.4,9.5]]){
    slab(x,z,2.36,2.48,0xb2ac9e,.115);
    slab(x,z,2.11,2.23,0x574d3c,.124);
    tree(x,z,h,'evergreen');
  }
  lamp(-59.5,-23.75,-PI/2);
  const ledDisplay=createLedDisplay();
  if(models.gate)ledDisplay.attachToGateModel(models.gate);
  entranceDisplay(k,g,tree,tar,hasGate,ledDisplay);
  // Same grass and grading as the surrounding campus. Exact cutout in
  // both the Blender apron and the fallback keeps faces from overlapping.
  const green=entryDisplay.greenInset;
  grass((green.left+green.right)/2,(green.front+green.back)/2,
    green.right-green.left,green.front-green.back,green.height);
  streetDetails(k,g,tree,surfaces);
  let updateClass19Clock=null;
  const seatRooms=[],classroomGroups=[],setNight=buildings(k,g,seatRooms,trees,models,classroomGroups,fn=>{updateClass19Clock=fn});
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
  courtyard(k,tree,walk,grass,hasTeaching);
  teachingCourt(k,grass,trees);
  sage(k);
  entrance(k,gate,!!pending.mainGate);
  walk(0,-5,110,31,0xe2d8c6,.055);
  road(0,16,980,17);
  road(-294,-130,28,1180);
  const tire=new T.CylinderGeometry(1,1,1,16).rotateZ(PI/2),rubber=new T.MeshLambertMaterial();
  const cabin=new T.BoxGeometry(),corners=cabin.attributes.position;
  for(let i=0;i<corners.count;i++)if(corners.getY(i)>0){
    corners.setX(i,corners.getX(i)*.89);corners.setZ(i,corners.getZ(i)*.64);
  }
  cabin.computeVertexNormals();
  for(const s of [-1,1]){
    for(let i=0;i<12;i++){
      const px=s*(34+i*3);
      slab(px,-22.24,.13,5.24,0xf5f4e2,.107);
      if(i%3===0)continue;
      const cc=[0xf4eee0,0x7693a3,0xebeadf,0x44566b,0xb8543e,0xdbdbd2][(i+(s+1))%6];
      const cx=px+1.5;
      box(cx,.72,-22.14,1.85,.72,4.32,cc);
      box(cx,.38,-22.14,1.84,.12,4.26,0x33393b,0,false);
      k.push(cabin,rubber,cx,1.34,-22.02,1.78,.57,2.97,0x374853);
      box(cx,1.63,-22.02,1.61,.068,1.96,cc);
      box(cx,1.35,-22.02,1.77,.57,.12,0x2d3437);
      box(cx,.64,-19.965,.44,.145,.04,0x436b94,0,false);
      for(let sx of [-1,1])for(let sz of [-1,1]){
        k.push(tire,rubber,cx+.87*sx,.416,-22.10+1.38*sz,.24,.335,.335,0x24272b);
        k.push(tire,rubber,cx+.996*sx,.416,-22.10+1.38*sz,.028,.215,.215,0x9da3a3);
        box(px+1.5+.63*sx,.72,-22.14+2.15*sz,.41,.17,.08,sz===1?0x942a21:0xf7e1b6);
      }
      shadow(px+1.5,-22.14,4,7);
      block(px+1.5,-22.14,1.87,4.3);
    }
    for(let j=0;j<6;j++)slab(s*(10+j*1.1),1,.56,10,0xf7f5e7,.104);
    for(let i=0;i<9;i++)tree(s*(34+i*11),4,9.5);
    const start=s<0?-278:28,end=s<0?-28:eastGate-6;
    box((start+end)/2,1,1,end-start,2,.42,0xe2dbce);
    block((start+end)/2,1,end-start,.5,2);
  }
  // Covered vine walk with alternating beams, seating and muted terracotta posts.
  walk(96,-17,48,4.7,0xd4c7b2,.071);
  for(let i=0;i<12;i++){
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
  const wallStart=eastGate+6;
  box((wallStart+305)/2,1,1,305-wallStart,2,.42,0xe2dbce);
  block((wallStart+305)/2,1,305-wallStart,.5,2);
  box(13,1.23,northWall,583,2.5,.49,0xd6d5c9);
  for(const x of [-278,305])box(x,1.21,northWall/2,.5,2.43,2-northWall,0xd6d5c9);
  for(let x=-262;x<300;x+=8){
    tree(x,northWall+4,9+rand()*5,'poplar',false);tree(x,29,8+rand()*3,'broad',false);
  }
  for(let z=northWall+8;z<0;z+=8){
    tree(-275,z,8+rand()*4,'broad',false);tree(301,z,9+rand()*4,'poplar',false);
  }
  // The former wide outer verge is now part of the playing field. Consume
  // its seeded tree heights so unrelated neighbourhood trees remain unchanged.
  for(let j=0;j<12;j++)rand();
  // The green belt and the surrounding streets fade into the horizon.
  k.setZone('outer');
  const distantCrown=new T.DodecahedronGeometry(1),distantMat=new T.MeshLambertMaterial();
  for(let i=0;i<850;i++){
    let x=-580+rand()*1120,z=rand()>.5?northWall-6-rand()*27:40+rand()*17;
    if(i<240){x=i<120?338+rand()*38:-325-rand()*38;z=-465+rand()*540}
    const h=5+rand()*8;
    box(x,h*.24,z,.65,h*.5,.65,0x705b47,0,false);
    // A porous, irregular skyline instead of a row of perfect billiard balls.
    const leaf=[0x456342,0x506d44,0x6e8247,0x66794b][i%4];
    for(let j=0;j<3;j++){
      const phi=i*4.745+j*2.26;
      k.push(distantCrown,distantMat,x+Math.cos(phi)*h*.205,h*(.62+.095*j),z+Math.sin(phi)*h*.19,
        h*.33,h*(.28+.12*Math.sin(phi)),h*.30,leaf,phi,false);
    }
  }
  for(let i=0;i<17;i++){
    const x=-323+i*40;
    for(let z of [northWall-50,74]){
      const h=4+rand()*6;
      box(x,h/2,z,34,h,23,0xbcc3c3,0,false);
      box(x,h+.2,z,35,.43,24,[0x699cb4,0xbabdb3,0x9ba8ab][i%3],0,false);
    }
  }
  for(const x of [-367,375])slab(x,-150,24,1280,0x6c7378,.002);
  for(const z of [northWall-70,112])slab(0,z,1690,25,0x6c7378,.004);
  town(k);
  k.setZone('');
  finishPavements(k,surfaces);
  mountMarket(k);
  g.finish();k.finish();
  // Lightweight silhouette placeholders while Blender GLBs stream in progressively.
  const placeholders=new Map();
  function addPlaceholder(id,buildGroup){
    const group=new T.Group();
    group.name='占位 · '+id;
    const matCache=new Map();
    const mOf=hex=>{let m=matCache.get(hex);if(!m){m=new T.MeshLambertMaterial({color:hex});matCache.set(hex,m)}return m};
    const pbox=(x,y,z,w,h,d,col,rotY=0)=>{
      const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mOf(col));
      mesh.position.set(x,y,z);mesh.rotation.y=rotY;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
    };
    const pdome=(x,y,z,r,col)=>{
      const mesh=new T.Mesh(new T.SphereGeometry(r,16,10,0,2*PI,0,PI/2),mOf(col));
      mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
    };
    buildGroup(pbox,pdome);
    group.updateMatrixWorld(true);
    group.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false});
    scene.add(group);
    placeholders.set(id,group);
  }
  if(!models.main&&pending.main)addPlaceholder('main',(b,dome)=>{
    b(0,11.2,-202,85,22.4,18,0xedeae2);
    b(0,23.5,-198.3,18,2.6,14,0xe5e0d5);
    dome(0,24.8,-198.3,5.6,0xd4cab8);
  });
  if(!models.teaching&&pending.teaching)addPlaceholder('teaching',b=>{
    b(-96,10.3,-99,84,20.6,11.5,0xc7644b);
    b(-109,10.3,-57.75,58,20.6,11.5,0xc7644b);
    b(-61,10.3,-57.75,14,20.6,11.5,0xc7644b);
    b(-74,12.1,-57.75,12,17,11.5,0xc7644b);
    b(-132.5,10.3,-78.4,10.6,20.6,29.8,0xc7644b);
  });
  if(!gate&&pending.mainGate)addPlaceholder('mainGate',b=>{
    b(0,1.85,0,17.8,3.7,1.3,0x9d3b2f);
    for(const s of [-1,1])b(s*23.2,2,0,9.2,4,7.8,0xeee5cc);
  });
  if(!models.gate&&pending.gate)addPlaceholder('gate',b=>{
    const {x,z,yaw,width,depth,top}=entryDisplay;
    b(x,(top+2.17)/2,z,width,top-2.17,depth,0x394347,yaw);
  });
  if(!models.sport&&pending.sport)addPlaceholder('sport',b=>{
    b(-269,4.2,-92.5,6.2,8.4,26.5,0x8ea0a4);
  });
  // Freeze static scene matrices once after initial world-matrix update.
  scene.updateMatrixWorld(true);
  for(const child of scene.children){
    if(child===flag)continue;
    child.traverse(o=>{if(o.matrixAutoUpdate){o.updateMatrix();o.matrixAutoUpdate=false}});
  }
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
    if(x< -277||x>303||z<northWall+1||z>22)return Infinity;
    const list=grid.get(Math.floor(x/8)+1000*Math.floor(z/8));
    let top=classDoorHeight(x,z);
    if(list)for(const [x0,x1,z0,z1,h] of list){
      if(x>x0-.29&&x<x1+.29&&z>z0-.29&&z<z1+.29){
        if(h===undefined)return 17;
        top=Math.max(top,h);
      }
    }
    return top;
  }
  // Hands and line of sight are not 58 cm-wide characters. Keep the collision
  // grid but use uninflated, height-aware masonry, not the target moving leaf.
  function hasClearRay(from,to){
    const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z,len=Math.hypot(dx,dy,dz);
    const n=Math.max(1,Math.ceil(len/.065));
    for(let i=1;i<n;i++){
      const t=i/n;if(len*(1-t)<.075)break;
      const x=from.x+dx*t,y=from.y+dy*t,z=from.z+dz*t;
      for(const [x0,x1,z0,z1,h] of grid.get(Math.floor(x/8)+1000*Math.floor(z/8))||[]){
        if(x>x0&&x<x1&&z>z0&&z<z1&&y<(h??17))return false;
      }
    }return true;
  }
  function walkHeight(x,z){
    let floor=0;
    for(const [px,pz,w,d,h] of k.walkSurfaces)if(Math.abs(px-x)<w/2&&Math.abs(pz-z)<d/2)floor=Math.max(floor,typeof h==='function'?h(x,z):h);
    return floor;
  }
  const litPanes=new Set();
  let nightOn=false;
  function registerLitPanes(wing){
    wing?.traverse(obj=>{
      const m=obj.material;
      if(m?.emissive&&/^(XY_Admin_(Curtain|GlassWarm)$|13 Glazing)/.test(m.name)){
        litPanes.add(m);
        if(nightOn){m.emissive.setHex(0xf6d293);m.emissiveIntensity=.43}
      }
    });
  }
  registerLitPanes(models.main);
  registerLitPanes(models.teaching);
  function night(on){
    nightOn=!!on;
    setNight(on);pools.opacity=on ? .62 : 0;
    for(const m of litPanes){
      m.emissive.setHex(on?0xf6d293:0);
      m.emissiveIntensity=.43;
    }
  }
  let classroomModel=models.classroom?.isObject3D?models.classroom:null;
  let lastCamX=NaN,lastCamY=NaN,lastCamZ=NaN;
  function disposePlaceholder(id){
    const ph=placeholders.get(id);
    if(!ph)return;
    ph.removeFromParent();
    const mats=new Set();
    ph.traverse(o=>{
      if(o.geometry)o.geometry.dispose();
      if(o.material)mats.add(o.material);
    });
    for(const m of mats)m.dispose();
    placeholders.delete(id);
  }
  function attachZoneModel(id,model){
    if(!model)return false;
    disposePlaceholder(id);
    model.updateMatrixWorld(true);
    model.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false});
    scene.add(model);
    if(id==='main'||id==='teaching')registerLitPanes(model);
    if(id==='gate')ledDisplay.attachToGateModel(model);
    if(id==='classroom'){
      classroomModel=model;
      if(Number.isFinite(lastCamX))setVisibility(lastCamX,lastCamY,lastCamZ);
    }
    return true;
  }
  function setVisibility(cx,cy,cz){
    lastCamX=cx;lastCamY=cy;lastCamZ=cz;
    for(const room of classroomGroups){
      const near=cy<24&&cx>room.x0&&cx<room.x1&&cz>room.z0&&cz<room.z1;
      room.group.visible=near;
      if(room.special&&classroomModel)classroomModel.visible=near;
    }
  }
  return {wave,walkHeight,seatRooms,setExteriorWeather(value){if(brickDetail){brickDetail.roughness=value==='rain'?.65:value==='snow'?.94:.86;brickDetail.color.setScalar(value==='rain'?.81:1);brickDetail.normalScale.setScalar(value==='snow'?0:value==='rain'?.13:.22);}},paWalls:k.paWalls,night,hasClearRay,clear:(x,z)=>obstacleHeight(x,z)===0,obstacleHeight,plans:k.plans,obstacles:k.obstacles,attachZoneModel,attachClassroomModel:m=>attachZoneModel('classroom',m),setVisibility,updateClock:nowMs=>updateClass19Clock?updateClass19Clock(nowMs):false,updateLed:status=>ledDisplay.update(status)};
}

function town(k){
  const {box,panel}=k;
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
    if(x> -341&&x<366&&z<81&&z>northWall-71)continue;
    const tower=z>60&&z<230||z<northWall-86&&z>northWall-206;
    const h=tower?24+rand()*27:5+rand()*21,w=22+rand()*24,d=16+rand()*14;
    // The exact existing off-campus placeholder on the photographed axis;
    // keep its plot, scale and every other generic skyline parcel unchanged.
    if(tower&&Math.abs(x+146.107)<.006&&Math.abs(z-121.802)<.006&&Math.abs(h-39.474)<.006){
      trackContextTower(k,x,z,w,d,h);continue;
    }
    const color=palette[i%palette.length];
    box(x,h/2,z,w,h,d,color,0,false);box(x,h+1,z,w*.55,2,d*.7,0xaaa9a7,0,false);
    box(x,h-.25,z,w+.5,.6,d+.5,0xa8a69e,0,false);
    box(x+w*.16,h+2.6,z,w*.15,1.55,d*.32,0xadaba5,0,false);
    if(tower)for(const side of [-1,1]){
      box(x+w*.235*side,h*.51,z,w*.062,h*1.02,d+.8,0xa7a9a8,0,false);
      box(x,h*.065,z,w+.85,h*.13,d+1.23,0x888b89,0,false);
    }
    const n=Math.ceil(h/22);
    for(let side of [-1,1])for(let j=0;j<n;j++){
      panel(x,h/n*(j+.5),z+side*(d/2+.12),w*.95,h/n,side<0?PI:0,face,color);
      panel(x+side*(w/2+.11),h/n*(j+.5),z,d*.83,h/n,side*PI/2,face,color);
    }
  }
}
