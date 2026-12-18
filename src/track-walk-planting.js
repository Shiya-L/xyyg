import * as T from 'three';
import {canvasMap} from './kit.js';
import {eastFence,fieldAccess} from './field-access.js';
import detailPlant from './assets/track-walk-detail-meshes.json' with {type:'json'};

// Two photo-confirmed planting rows, viewed toward the south (+Z).
// Preserve the original court gates and sports fence. All measures are model metres.
const TAU=2*Math.PI;
const defaults={x:-150,start:-117.9,end:-42.1,gates:fieldAccess,sideEdge:2.45};
const V=(x,y,z)=>new T.Vector3(x,y,z);
function rng(key) {
  let n=key|0;
  return ()=>(n=(Math.imul(n,1664525)+1013904223)|0,(n>>>0)/4294967296);
}
const mul=(hex,r)=>new T.Color(hex).multiplyScalar(r);

function leafAtlas(compound){
  const r=rng(compound?623581:131307);
  // Draw new botanical silhouettes with semi-separated leaflets and stems;
  // no screenshot pixels, photographed textures or people.
  return canvasMap(256,256,c=>{
    const stroke=(points,width,style)=>{
      c.lineCap='round';c.lineJoin='round';c.strokeStyle=style;c.lineWidth=width;
      c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.stroke();
    };
    function leaflet(x,y,a,l,w,shade){
      c.save();c.translate(x,y);c.rotate(a);
      c.beginPath();c.moveTo(0,0);
      c.bezierCurveTo(l*.23,-w*.69,l*.74,-w*.61,l,0);
      c.bezierCurveTo(l*.75,w*.58,l*.22,w*.63,0,0);
      c.fillStyle='rgb('+shade+','+shade+','+shade+')';c.fill();
      stroke([[1,0],[l*.76,0]],.42,'#e0e0d0');c.restore();
    }
    const count=compound?10:11;
    for(let j=0;j<count;j++){
      const base=[128+(r()-.5)*26,221+(r()-.5)*19], a=-Math.PI*(.12+.76*(j+.10*r())/(count-1));
      const len=94+38*r(), tip=[base[0]+Math.cos(a)*len,base[1]+Math.sin(a)*len];
      // Gradually curved branch rachis, thinner toward the endpoint.
      const fx=t=>base[0]+(tip[0]-base[0])*t+(j%2?1:-1)*18*t*t;
      const fy=t=>base[1]+(tip[1]-base[1])*t+26*t*t;
      for(let k=0;k<14;k++)stroke([[fx(k/14),fy(k/14)],[fx((k+1)/14),fy((k+1)/14)]],1.7-k*.08,'#939383');
      const pairs=compound?10:6;
      for(let i=0;i<pairs;i++){
        const t=.19+.76*i/(pairs-1), l=(compound?24:26)*(.50+(1-t)*.63)*(.78+.38*r());
        const w=(compound?8.0:13.4)*(1-.42*t)*(.82+.32*r());
        for(const s of [-1,1])leaflet(fx(t),fy(t),a+s*(.55+r()*.51),l,w,164+(r()*84|0));
      }
      leaflet(fx(.98),fy(.98),a,compound?14:13,compound?3.8:6.7,233);
    }
  });
}

function fromBlender(key){
  const mesh=detailPlant.meshes[key];
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(mesh.position,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(mesh.color,3));
  geo.setIndex(mesh.index);geo.computeVertexNormals();
  return geo;
}
function materials(){
  const leaflet=new T.MeshLambertMaterial({map:leafAtlas(true),alphaTest:.38,side:T.DoubleSide});
  const shrubLeaf=new T.MeshLambertMaterial({map:leafAtlas(false),alphaTest:.38,side:T.DoubleSide});
  leaflet.name='Sports lane · loose compound leaf silhouette';
  shrubLeaf.name='Sports lane · clipped shrub foliage';
  const woody=new T.CylinderGeometry(.62,1,1,8,1);
  const bark=new T.MeshLambertMaterial();bark.name='Sports lane · warm exposed branch and bark';
  const foliage=new T.IcosahedronGeometry(1,2);
  const p=foliage.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const k=1+.035*Math.sin(x*13+z*19)*Math.cos(y*20+1);
    p.setXYZ(i,x*k,y*k,z*k);
  }
  // Radial normals stay continuous across duplicated geodesic vertices.
  const smoothed=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++)V(p.getX(i),p.getY(i),p.getZ(i)).normalize().toArray(smoothed,i*3);
  foliage.setAttribute('normal',new T.BufferAttribute(smoothed,3));
  const grain=canvasMap(128,128,c=>{
    const r=rng(25736);c.fillStyle='#d4d7c2';c.fillRect(0,0,128,128);
    for(let i=0;i<5200;i++){
      c.fillStyle=['#53584f36','#edf1d34a','#8d937e49','#b2bca653'][i&3];
      c.fillRect(r()*128,r()*128,.6+2.5*r(),.7+2*r());
    }
  });
  const mass=new T.MeshLambertMaterial({map:grain});mass.name='Sports lane · continuous shaded shrub volumes';
  const modeledLeaf=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  modeledLeaf.name='Sports lane · Blender-authored 3D compound crown';
  const modeledTwig=new T.MeshLambertMaterial({vertexColors:true});
  modeledTwig.name='Sports lane · Blender-authored lower twig';
  return {leaflet,shrubLeaf,woody,bark,foliage,mass,card:new T.PlaneGeometry(1,1),
    crown:fromBlender('crown'),twig:fromBlender('twig'),fallen:fromBlender('fallenLeaf'),modeledLeaf,modeledTwig};
}

export function trackWalkPlanting(k,g,cfg={}){
  const p={...defaults,...cfg};
  const {x,start,end,gates}=p, mat=materials(), n=[Math.min(start,end),Math.max(start,end)];
  const existingPockets=[];
  const details={eastTrees:0,westTrees:0,shrubs:0,hedgeRuns:0,leafCards:0};
  const pads=gates.map(({z,width})=>[z-width/2-1.04,z+width/2+1.04]);
  const usable=(z,r=.2)=>z-r>n[0]&&z+r<n[1]&&!pads.some(([a,b])=>z+r>=a&&z-r<=b);
  const taper=cfg.ease??3.35, bed=[n[0]+taper+.04,n[1]-taper-.04];
  const inBed=(z,r)=>usable(z,r)&&z-r>=bed[0]&&z+r<=bed[1];
  const edge=(z)=>{
    const blend=T.MathUtils.clamp(Math.min(z-n[0],n[1]-z)/taper,0,1);
    return x-T.MathUtils.lerp((cfg.formerWidth??8)/2,(cfg.width??p.sideEdge*2)/2,blend);
  };
  const fence=cfg.westFenceX??eastFence, tightWest=edge((n[0]+n[1])/2)-fence<4.6;
  const westEdge=fence+.12, clearance=2.72;
  const lampZ=cfg.lampZs??[(cfg.viewZ??-100.6)+17.5,(cfg.viewZ??-100.6)+42];
  const ground=cfg.plantGrade??.075;
  const pocket=(x,z,w,d,kind)=>{
    existingPockets.push({x,z,w,d});
    cfg.plantPocket?.(x,z,w,d,kind);
  };
  const normal=V(0,1,0);
  function stem(a,b,r,col,native=false){
    const vec=b.clone().sub(a), len=vec.length();
    if(len<.015)return;
    const o=a.clone().lerp(b,.50), q=new T.Quaternion().setFromUnitVectors(normal,vec.normalize());
    k.push(native?mat.twig:mat.woody,native?mat.modeledTwig:mat.bark,o.x,o.y,o.z,r,len,r,col,q,!native);
  }
  function spray(o,a,w,h,c,r,shrub=false,flip=1,band=null,native=false){
    const q=new T.Quaternion().setFromEuler(new T.Euler(flip*(.21+r()*.70),-a,.07+(r()-.5)*.86,'YXZ'));
    if(band){
      const aa=V(1,0,0).applyQuaternion(q),bb=V(0,1,0).applyQuaternion(q);
      const depth=native?.105:0, cc=V(0,0,1).applyQuaternion(q);
      const ex=(Math.abs(aa.x)*w+Math.abs(bb.x)*h)/2+Math.abs(cc.x)*depth,
        ez=(Math.abs(aa.z)*w+Math.abs(bb.z)*h)/2+Math.abs(cc.z)*depth;
      const hi=shrub?Math.min(edge(o.z-ez),edge(o.z+ez))-.06:x-.42;
      o.x=T.MathUtils.clamp(o.x,westEdge+ex,hi-ex);
      if(!shrub&&o.x+ex>Math.min(edge(o.z-ez),edge(o.z+ez))-.04){
        const ey=(Math.abs(aa.y)*w+Math.abs(bb.y)*h)/2+Math.abs(cc.y)*depth;
        o.y=Math.max(o.y,clearance+ey);
      }
    }
    k.push(native?mat.crown:mat.card,native?mat.modeledLeaf:shrub?mat.shrubLeaf:mat.leaflet,
      o.x,o.y,o.z,w,h,1,c,q,!shrub&&!native);
    if(!native)details.leafCards++;
  }
  const olive=[0x536035,0x687549,0x3c512e,0x536541,0x788044,0x67723a];
  const warm=[0x766c42,0x875c37,0x834a34,0x987041,0x6d673d,0x845f3f];
  const shadeCanopy=new T.Color(0x365036),litCanopy=new T.Color(0x819351);
  // Photos show cool, irregular overlapping undersides and yellow-green
  // edges where sky breaks through. Variation is tonal, not a second season.
  const tintLeaf=(color,branch,offset=0)=>color.lerp(shadeCanopy,
    T.MathUtils.clamp(.29-.39*branch-offset,0,.33)).lerp(litCanopy,
    T.MathUtils.clamp(.15*branch+offset*.63,0,.23));
  function autumnTree(tx,z,h,key,warmBias){
    const r=rng(key);let phi=r()*TAU;
    const b=V(tx,.022,z), f=V(tx+(r()-.45)*.64,h*.29,z+(r()-.5)*.8);
    const spine=y=>b.clone().lerp(f,y/.29).setY(h*y);
    const wood=mul(0x7d5d46,.82+r()*.21);
    stem(b,spine(.17),h*.033,wood);
    stem(spine(.17),f,h*.026,wood);
    stem(f,spine(.52),h*.020,wood);
    stem(spine(.52),spine(.74),h*.010,wood);
    stem(spine(.74),spine(.92),h*.0048,wood);
    for(let i=0;i<11;i++){
      const t=i/10, a=phi+i*2.399+(r()-.5)*.38;
      const root=spine(.28+.47*t+(r()-.5)*.058);
      const reach=h*(.44-.27*t)*(.83+.30*r()), rise=h*(.20-.078*t)*(.67+.55*r());
      const limb=(aa,d,y)=>root.clone().add(V(Math.cos(aa)*d,y,Math.sin(aa)*d));
      const elbow=limb(a-.15,reach*.51,rise*.58), fork=limb(a,reach*.82,rise*.92);
      stem(root,elbow,h*(.0125-.0076*t),wood);stem(elbow,fork,h*(.0065-.0039*t),wood);
      const leafColor=ph=>{
        const pool=r()<ph?warm:olive,hex=pool[Math.floor(r()*pool.length)];
        return tintLeaf(mul(hex,.83+.44*r()),t);
      };
      for(let j=0;j<3;j++){
        const aa=a+(j-1)*(.34+.16*r()), d=reach*(.88+.27*r());
        const y=rise*(.97+.22*r());const tip=limb(aa,d,y);const middle=fork.clone().lerp(tip,.58);
        stem(j%2?fork:elbow,middle,h*.0039,wood);stem(middle,tip,h*.002,wood);
        const w=h*(.244-.087*t)*(.92+.20*r()), dy=h*(.150-.047*t);
        const hot=(j!==1?warmBias:warmBias*.43)*(t>.35?1.13:.93);
        spray(tip.clone().add(V(0,.14,0)),aa,w,dy,leafColor(hot),r,false,1);
        spray(tip.clone().add(V(.10,.24,-.13)),aa+.93,w*.91,dy*.88,leafColor(hot*.90),r,false,-1);
        // Mottled right-size colors appear in localized outer shoots, not red crowns.
        if(j%2===0)spray(middle.clone().add(V(0,.22,0)),aa-.55,w*.78,dy*.88,leafColor(hot*.87),r,false,-1);
      }
      // Shoulder leaves above the fork break the repeated exposed ladder of long branches.
      const shoulder=elbow.clone().lerp(fork,.48).add(V(-.10,.27,(r()-.50)*.64));
      spray(shoulder,a-.33,h*(.23-.073*t),h*(.15-.045*t),leafColor(warmBias*.38),r,false,-1);
      if(i%2===0)spray(shoulder.clone().add(V(.10,.14,.17)),a+1.20,h*(.212-.06*t),h*.138,leafColor(warmBias*.42),r,false,1);
    }
    // Stagger short low shoots below the principal crowns; not every tree
    // gets the same knot. Geometry starts above curb/player-height clearance.
    const lower=rng(key^574118), count=2+(lower()>.55?1:0);
    for(let i=0;i<count;i++){
      const a=phi+i*2.31+(lower()-.5)*.66, base=spine(.32+.055*lower());
      const d=h*(.145+.054*lower()), rise=h*(.036+.026*lower());
      const tip=base.clone().add(V(d*Math.cos(a),rise,d*Math.sin(a)));
      const e=base.clone().lerp(tip,.58).add(V(0,.08,0));
      stem(base,e,h*.0049,wood,true);stem(e,tip,h*.0027,wood,true);
      const c=tintLeaf(new T.Color(olive[Math.floor(lower()*olive.length)]),.09,-.12);
      spray(tip,a-.19,h*.161,h*.126,c,lower,false,i%2?1:-1,null,true);
      spray(e.clone().lerp(tip,.70).add(V(.06,.10,.02)),a+.79,h*.128,h*.099,
        c.clone().lerp(litCanopy,.19),lower,false,i%2?-1:1,null,true);
    }
    k.block(tx,z,h*.054,h*.054,h*.36);
    pocket(tx,z,.88+(h-8)*.085,1.18+(h-8)*.10,'tree');
    k.shadow(tx,z,Math.min(h*.72,6.9),Math.min(h*.92,8.3),.083);
    details.eastTrees++;
  }
  function shrub(tx,z,wx,wz,h,key,hex,band=false,style=0){
    const r=rng(key);
    const modes=[
      // Softly clipped wide bun, upright old shrub, split irregular cushion.
      {spread:.106, rise:.41, lobes:7, tone:.98, cv:.26,zScale:1.03},
      {spread:.091, rise:.48, lobes:8, tone:1.03,cv:.22,zScale:.93},
      {spread:.138, rise:.42, lobes:8,tone:.96,cv:.26,zScale:1.07},
    ];
    const form=modes[style],phase=r()*TAU;
    const scaleZ=wz*form.zScale;
    const mass=(xx,y,zz,sx,sy,sz,color,a)=>{
      if(band){
        const ca=Math.cos(a),sa=Math.sin(a);
        const ex=1.041*Math.hypot(ca*sx,sa*sz),ez=1.041*Math.hypot(sa*sx,ca*sz);
        xx=T.MathUtils.clamp(xx,westEdge+ex,Math.min(edge(zz-ez),edge(zz+ez))-.07-ex);
      }
      k.push(mat.foliage,mat.mass,xx,y,zz,sx,sy,sz,color,a,false);
    };
    const pigment=(shade)=>mul(hex,shade*form.tone);
    const neck=V(tx,ground-.016,z);
    // Constrain roots to one small dirt pocket even when the crown spreads.
    pocket(tx,z,T.MathUtils.clamp(wx*.51,.56,.91),T.MathUtils.clamp(wz*.63,.80,1.25),'shrub');
    for(let i=0;i<3;i++){
      const a=phase+i*2.34;
      stem(neck,V(tx+Math.cos(a)*wx*.142,ground+h*(.38+i*.058),z+Math.sin(a)*scaleZ*.177),
          .009+.002*i,mul(0x5e5943,.88+i*.05));
    }
    mass(tx,ground+h*form.rise,z,wx*.417,h*(style===1?.451:.425),scaleZ*.414,pigment(.77),phase);
    for(let i=0;i<form.lobes;i++){
      const a=phase+(i+r()*.42)*TAU/form.lobes;
      const bias=style===2?1+.38*Math.cos(a-phase):1;
      const xx=tx+Math.cos(a)*wx*(form.spread+.135*r())*bias;
      const zz=z+Math.sin(a)*scaleZ*(form.spread+.166*r())*bias;
      const y=ground+h*(.49+.23*r()), color=pigment(.87+r()*.34);
      mass(xx,y,zz,wx*(.190+.076*r()),h*(form.cv+.065*r()),scaleZ*(.196+.087*r()),color,a);
      spray(V(xx,y+.094,zz),a,.46+.235*r(),.48*h,color.clone().multiplyScalar(1.14),r,true,1,band);
      if(i%3===0)spray(V(xx+.035,y+h*.14,zz+.035),a+1.40,.47+.14*r(),.39*h,pigment(1.03+.20*r()),r,true,-1,band);
    }
    const count=style===0?7:9;
    for(let i=0;i<count;i++){
      const a=phase+i*2.399, s=(i%3+.8)*.090;
      spray(V(tx+Math.cos(a)*wx*s,ground+h*(.76+.17*r()),z+Math.sin(a)*scaleZ*s),a,
        .46+.17*r(),.46*h,pigment(1.01+.22*r()),r,true,1,band);
    }
    k.block(tx,z,wx*.66,wz*.64,ground+h*.96);
    details.shrubs++;
  }

  // East / image left: staggered, longer overhead compound boughs, with a few
  // deliberately sparse scarlet tips to match the actual photographic side.
  const east=[
    [-114.1,4.66,9.6,.30],[-106.7,4.08,9.3,.40],[-98.4,4.79,10.2,.41],[-90.45,4.36,8.85,.31],
    [-82.1,4.76,9.95,.36],[-75.1,4.11,8.8,.43],[-67.6,4.55,9.1,.42],[-58.7,4.49,8.4,.37],[-49.1,4.65,9.15,.31],
  ];
  east.forEach(([z,dx,h,hue],i)=>{if(usable(z,.6))autumnTree(x+dx,z,h,i*61287+419,hue)});

  // West / sport side. If the field moves near the pavement, crowns follow the
  // longer Z axis and can lean over the road only above the player envelope.
  // Nothing on this side crosses, clips or sits inside the moved fence.
  function narrowWestTree(z,h,kind,index){
    const r=rng(3827+5137*index), evergreen=kind==='evergreen';
    const cx=westEdge+(edge(z)-westEdge)*(.418+.079*r()), lean=.45+.29*r();
    const phase=TAU*r(), pitch=(r()-.5)*.9;
    const spine=t=>V(cx+lean*t*t,h*t,z+pitch*t*t);
    const wood=mul(0x6d5a49,.83+.25*r());
    const foot=spine(.13);
    stem(spine(.003),foot,.172,h>8.4?mul(0xc7c1a9,.94):wood);
    stem(foot,spine(.34),.144,wood);
    stem(spine(.34),spine(.58),.104,wood);
    stem(spine(.58),spine(.78),.061,wood);
    stem(spine(.78),spine(.95),.026,wood);
    const tones=evergreen?[0x344a32,0x435b38,0x486641,0x52684a]:[0x435836,0x587142,0x687d4a,0x526943];
    const color=(branch)=>tintLeaf(mul(tones[Math.floor(r()*tones.length)],.82+.44*r()),branch);
    for(let i=0;i<10;i++){
      const t=i/9, root=spine(.365+.46*t), a=phase+i*2.399+(r()-.5)*.43;
      const reach=(1.02-.57*t)*(.80+.29*r()), rise=(1.76-.95*t)*(.73+.4*r());
      const pt=(a,m,y)=>V(Math.max(westEdge+.10,root.x+Math.cos(a)*reach*m*(Math.cos(a)>0?1.68:.73)),
        root.y+y,root.z+Math.sin(a)*reach*m*2.1);
      const mid=pt(a-.09,.50,rise*.47);
      stem(root,mid,.067-.041*t,wood);
      for(let j=-1;j<=1;j++){
        const aa=a+j*(.35+.14*r()), tip=pt(aa,.81+.27*r(),rise*(.86+.26*r()));
        stem(mid,tip,.030-.017*t,wood);
        const w=(evergreen?1.66:1.48)-.32*t, h=(evergreen?1.19:1.12)-.23*t;
        spray(tip.clone(),aa,w,h,color(t),r,false,1,true);
        spray(tip.clone().add(V(.15,.12,(r()-.5)*.30)),aa+1.07,w*.89,h*.92,color(t),r,false,-1,true);
        if(j===0)spray(mid.clone().lerp(tip,.44).add(V(.13,.20,-.10)),aa-.54,w*.78,h*.84,color(t),r,false,-1,true);
      }
      if(i%2===0)spray(spine(.48+.45*t).add(V(.24,.30,.15)),a+1.32,1.21,.94,color(t),r,false,1,true);
    }
    if(index%3!==1){
      // Smaller, sparser west-side understory rather than mirroring east.
      const r2=rng(91049+13103*index),a=phase+1.1+(r2()-.5)*.82;
      const base=spine(.38), tip=base.clone().add(V(Math.cos(a)*.53,.17,Math.sin(a)*1.11));
      tip.x=Math.max(westEdge+.18,tip.x);
      stem(base,tip,.019,wood,true);
      const tone=tintLeaf(new T.Color(evergreen?0x4c633a:0x65794b),.16,-.17);
      spray(tip.clone().add(V(.04,.12,0)),a,1.07,.68,tone,r2,false,-1,true,true);
      spray(tip.clone().add(V(-.02,.19,-.13)),a+.92,.87,.58,
        tone.clone().lerp(litCanopy,.16),r2,false,1,true,true);
    }
    // Scalar colliders cover trunks at walking height, not the overhead canopy.
    k.block(cx,z,.37,.37,2.75);
    pocket(cx,z,.75+(h-7.5)*.048,.99+(h-7.5)*.087,'tree');
    k.shadow(cx+.34,z,Math.min(2.7,edge(z)-westEdge+.02),4.66,.083);
  }
  const west=[[-111.4,5.09,10.1,'evergreen'],[-101.0,4.93,8.45,'broad'],[-92.8,5.62,10.7,'evergreen'],
    [-82.85,4.40,7.7,'broad'],[-74,5.57,9.9,'evergreen'],[-64.2,4.88,8.4,'broad'],
    [-54.7,4.45,9.6,'evergreen'],[-46.6,5.01,7.8,'broad']];
  west.forEach(([z,dx,h,kind],i)=>{
    if(!usable(z,.57))return;
    if(tightWest)narrowWestTree(z,h,kind,i);
    else{
      g.tree(x-dx,z,h,kind);k.block(x-dx,z,.40,.43,3.2);
      pocket(x-dx,z,.80+(h-7.5)*.036,1.05+(h-7.5)*.073,'tree');
      k.shadow(x-dx,z,5.6,h*.73,.083);
    }
    details.westTrees++;
  });
  // Softly clipped little hedge groups take the place of five continuous heavy
  // green blocks. Recess the roots from the curb so a useful red brick apron reads
  // in front, with breathing gaps down the row; the large east crowns stay intact.
  const edgeX=x+p.sideEdge+.91;
  function hedgeGroup(tx,z,w,d,h,r,tint){
    pocket(tx,z,w*.73,Math.min(.96,d*.70),'shrub');
    const groupPt=V(tx,ground+h*.35,z);
    k.push(mat.foliage,mat.mass,groupPt.x,groupPt.y,groupPt.z,w*.445,h*.413,d*.47,mul(tint,.77),0,false);
    const phi=r()*.35-.19;
    for(let j=0;j<3;j++){
      const zz=z+(j-1)*d*.24,xx=tx+.10*(r()-.48),y=ground+h*(.54+.09*r());
      k.push(mat.foliage,mat.mass,xx,y,zz,w*(.384+.066*r()),h*(.37+.045*r()),d*(.237+.047*r()),mul(tint,.87+.29*r()),phi,false);
      spray(V(tx-w*.315,y+.048,zz),Math.PI/2,.36+.17*r(),h*(.41+.17*r()),mul(tint,1.03+.21*r()),r,true);
      spray(V(tx+(r()-.5)*.21,y+h*.25,zz-.08),r()*TAU,.38+.15*r(),h*.42,mul(tint,1.07+.17*r()),r,true,-1);
      if(j!==1)spray(V(tx+w*.26,y+.021,zz+.04),-Math.PI/2,.40,h*.45,mul(tint,.92+.24*r()),r,true);
    }
    k.block(tx,z,w*.68,d*.74,ground+h*.95);
  }
  for(const [lo,hi,grade] of [[-116.15,-103.9,.50],[-103.15,-86.78,.53],[-86.23,-70.3,.50],[-69.67,-54.91,.52],[-54.3,-43.15,.49]]){
    const l=Math.max(lo,bed[0]), r=Math.min(hi,bed[1]);
    if(r-l<.8||!usable((l+r)/2,(r-l)/2))continue;
    const rand=rng(Math.round(-l*713));
    for(let z=l+.53,i=0;z<r-.49;z+=1.04+.31*rand(),i++){
      // 1–2 wider gaps in each group break the strip and expose more pavers.
      if((i+3)%7===0)continue;
      const w=.73+.14*rand(),d=.89+.33*rand(),h=grade*(.84+.26*rand());
      const palette=[0x526345,0x626e43,0x576741,0x52694a,0x6b744a];
      hedgeGroup(edgeX+(rand()-.48)*.14,z,w,d,h,rand,palette[Math.floor(rand()*palette.length)]);
    }
    details.hedgeRuns++;
  }
  const ev=[-113.4,-108.8,-102.1,-97.3,-91.9,-87.9,-83.4,-77.3,-72.3,-66.8,-61.9,-56.2,-50.6,-45.6];
  ev.forEach((z,i)=>{
    if(!inBed(z,1.02))return;
    const cx=x+3.77+.21*Math.sin(i*1.71), c=[0x576b46,0x63724c,0x66754a,0x4d6341,0x6a764d][i%5];
    const ws=[1.14,1.38,1.25,1.46,1.18,1.35,1.46,1.23,1.31,1.42,1.19,1.37,1.29];
    const heights=[.69,.87,.73,.97,.72,.80,.86,.70,.84,.91,.69,.93,.77];
    shrub(cx,z,ws[i],1.28+i%4*.15,heights[i],1005+13*i,c,false,[1,0,2,1,0,2,0,1,2,1,2,0,1][i]);
  });
  const wv=[-114.2,-109.2,-105.6,-100.2,-95.7,-93.5,-90.0,-85.3,-80.35,-75.0,-72.5,-67.5,-63.2,-59.0,-53.1,-48.4,-45.7];
  wv.forEach((z,i)=>{
    if(!inBed(z,1.04))return;
    const c=[0x4b6041,0x606e42,0x526a47,0x566743,0x606f4b,0x4b6346][i%6];
    if(tightWest){
      if(lampZ.some(v=>Math.abs(v-z)<.70))return;
      const width=[1.08,1.23,1.13,1.15,1.24,1.01,1.09,1.20,1.12,1.19,1.01,1.21,1.08,1.13,1.20,1.05,1.12][i];
      const depth=1.07+[.20,.32,.02,.39,.11,.37,.21,.18,.38,.13,.22,.36,.06,.20,.28,.12,.24][i];
      const east=edge(z)-.10, cx=east-(east-westEdge)*(.453+.076*Math.sin(i*1.63));
      const h=[.66,.76,.69,.79,.73,.61,.68,.75,.62,.80,.67,.71,.66,.77,.82,.64,.71][i];
      shrub(cx,z,width,depth,h,4709+53*i,c,true,[1,0,1,2,1,0,2,1,0,2,0,2,1,1,2,0,1][i]);
    }else{
      shrub(x-3.45-.20*Math.sin(i*1.57),z,1.15+i%2*.26,1.46+i%4*.14,.63+i%5*.078,4709+53*i,c);
    }
  });
  // A few clustered leaf fragments in the brick verges and never on the walk
  // surface. Pieces are 2–11 cm, opaque, flat and all in one instanced batch.
  const leafFloor=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  leafFloor.name='Sports lane · sparse dry leaf litter';
  const brickY=cfg.vergeTop??.064;
  for(const sign of [-1,1]){
    const bySide=existingPockets.filter(v=>Math.sign(v.x-x)===sign);
    const lowerBound=sign<0?fence+.21:x+p.sideEdge+.22;
    const upperBound=sign<0?x-p.sideEdge-.22:x+p.sideEdge+3.50;
    const rand=rng(sign<0?589124:822043);
    let count=0;
    bySide.forEach((pl,j)=>{
      // Cluster mostly on the warmer/east side, with irregular open patches.
      if(upperBound-lowerBound<.24||j%5===4||sign<0&&j%3===1)return;
      for(let i=0;i<(sign<0?7:10)&&count<(sign<0?67:119);i++){
        const qx=pl.x+(rand()-.5)*(pl.w+.92),qz=pl.z+(rand()-.5)*(pl.d+1.13);
        if(qx<lowerBound||qx>upperBound||!inBed(qz,.10)||
          bySide.some(v=>Math.abs(qx-v.x)<v.w*.5+.24&&Math.abs(qz-v.z)<v.d*.5+.07))continue;
        const tint=sign<0?[0x6f6548,0x746047,0x766845]:[0x8a6944,0x846247,0x795a3d,0x9b8053];
        const w=.036+.066*rand(),d=.023+.055*rand();
        k.push(mat.fallen,leafFloor,qx,brickY+.0016+(i%3)*.0009,qz,w,.012,d,
          mul(tint[Math.floor(rand()*tint.length)],.87+.24*rand()),rand()*TAU,false);
        count++;
      }
    });
  }
  return details;
}
