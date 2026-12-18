import * as T from 'three';
import {canvasMap} from './kit.js';

// N06: looking west, the broad glossy canopy is on the campus / +Z side.
// This module does not locate the road, change the surface or build fixtures.
const TAU=2*Math.PI, up=new T.Vector3(0,1,0);
const V=(x,y,z)=>new T.Vector3(x,y,z);
const tint=(hex,f)=>new T.Color(hex).multiplyScalar(f);
const seed=n=>{let a=n|0;return ()=>(a=(Math.imul(a,1664525)+1013904223)|0,(a>>>0)/4294967296);};

function broadLeaves(){
  // Single procedural atlas of wide, heavy leaves, not photographic pixels.
  return canvasMap(256,256,c=>{
    const r=seed(61735);
    function stem(a,b,w,style){
      c.lineCap='round';c.strokeStyle=style;c.lineWidth=w;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
    }
    function leaf(x,y,a,l,w){
      c.save();c.translate(x,y);c.rotate(a);
      const k=155+(r()*77|0);
      c.beginPath();c.moveTo(0,0);
      c.bezierCurveTo(l*.18,-w*.41,l*.66,-w*.91,l,0);
      c.bezierCurveTo(l*.63,w*.88,l*.19,w*.52,0,0);
      c.fillStyle='rgb('+k+','+(k+2)+','+Math.max(0,k-7)+')';c.fill();
      stem([1,0],[l*.76,0],.58,'#e7e6c9');
      // Two soft veins, only at texture scale.
      for(const s of [-1,1])stem([l*.30,0],[l*.51,s*w*.34],.39,'#aeb39b76');
      c.restore();
    }
    for(let j=0;j<7;j++){
      const a=-(.13+.74*j/6)*Math.PI,reach=96+23*r();
      const dx=Math.cos(a)*reach,dz=Math.sin(a)*reach, bx=128+(r()-.5)*22,by=211+(r()-.5)*16;
      stem([bx,by],[bx+dx,by+dz],1.26,'#999a80');
      for(let i=1;i<=5;i++){
        const t=i*.169+.04*r(), x=bx+dx*t, y=by+dz*t;
        for(const s of [-1,1])leaf(x,y,a+s*(.62+.50*r()),(34+10*r())*(1-.28*t),(15+7*r())*(1-.24*t));
      }
      leaf(bx+dx*.86,by+dz*.86,a+(r()-.5)*.52,24+8*r(),13+5*r());
    }
  });
}

function shapeKit(){
  const card=new T.PlaneGeometry(), leaf=new T.MeshLambertMaterial({map:broadLeaves(),alphaTest:.42,side:T.DoubleSide});
  const log=new T.CylinderGeometry(.64,1,1,9), bark=new T.MeshLambertMaterial();
  const closed=new T.IcosahedronGeometry(1,2),p=closed.attributes.position;
  const normal=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.033*Math.sin(x*15+z*8)*Math.cos(y*17+z*4);
    p.setXYZ(i,x*k,y*k,z*k);
    V(x,y,z).normalize().toArray(normal,i*3);
  }
  closed.setAttribute('normal',new T.BufferAttribute(normal,3));
  const micro=canvasMap(128,128,c=>{
    const r=seed(51756);
    c.fillStyle='#d6d8ca';c.fillRect(0,0,128,128);
    for(let i=0;i<5700;i++){
      c.fillStyle=['#7379694a','#aeb49c5f','#f4efdb48'][i%3];
      c.fillRect(r()*128,r()*128,.8+2.35*r(),.7+2.2*r());
    }
  });
  const hedge=new T.MeshLambertMaterial({map:micro});
  leaf.name='北侧校道 · 常绿厚叶';bark.name='北侧校道 · 实枝干';hedge.name='北侧校道 · 密植修剪内冠';
  return {card,leaf,log,bark,closed,hedge};
}

function interval(o){
  if(typeof o==='number')return [o-4.5,o+4.5];
  if(Array.isArray(o)&&o.length===2)return [Math.min(...o),Math.max(...o)];
  if(Number.isFinite(o?.x)){
    const half=o.half??(o.width?o.width*.5:4.5);
    return [o.x-half,o.x+half];
  }
  throw Error('Unregistered north-lane exclusion');
}
const M=(a,b)=>(a+b)/2;

export function northLanePlanting(k,g,cfg){
  const {x0,x1,roadZ,width}=cfg??{};
  if(![x0,x1,roadZ,width].every(Number.isFinite)||x1-x0<7||width<4)
    throw Error('northLanePlanting needs verified x0/x1 and road centre/width');
  const grade=cfg.grade??.062, wall=cfg.wallZ??-Infinity,wallH=cfg.wallHeight??2.49;
  const edge=width*.5, leftRoad=roadZ+edge,rightRoad=roadZ-edge;
  const hedgeZ=cfg.leftHedgeZ??leftRoad+.67,leftZ=cfg.leftTrunkZ??leftRoad+2.30;
  const rightZ=cfg.rightTrunkZ??Math.max(rightRoad-1.26,wall+.71);
  if(hedgeZ<leftRoad+.51||leftZ<leftRoad+.93||rightZ>rightRoad-.60||rightZ-wall<.50)
    throw Error('North-lane vegetation coordinates would spill into the road or wall');
  const ex=(cfg.exclusions??[]).map(o=>({span:interval(o),side:o?.side==='left'?1:o?.side==='right'?-1:0}))
    .sort((a,b)=>a.span[0]-b.span[0]);
  const clear=(x,r=0,side=1)=>x-r>=x0&&x+r<=x1&&!ex.some(({span:[a,b],side:s})=>(s===0||s===side)&&x+r>=a&&x-r<=b);
  const runsFor=side=>{
    const runs=[];let at=x0;
    for(const {span:[a,b],side:s} of ex){
      if(s!==0&&s!==side)continue;
      if(a>at)runs.push([at,Math.min(a,x1)]);
      at=Math.max(at,b);
      if(at>=x1)break;
    }
    if(at<x1)runs.push([at,x1]);
    return runs.filter(([a,b])=>b-a>=2.8);
  };
  const leftRuns=runsFor(1),rightRuns=runsFor(-1);
  const rootEx=(cfg.rightTrunkExclusions??[]).map(interval);
  const clearRightRoot=x=>!rootEx.some(([a,b])=>x>=a&&x<=b);
  const m=shapeKit();let packets=0,leftTrees=0,rightTrees=0,hedgeMounds=0;
  function stem(a,b,r,shade){
    const v=b.clone().sub(a),d=v.length();
    if(d<.014)return;
    const p=a.clone().lerp(b,.50), q=new T.Quaternion().setFromUnitVectors(up,v.normalize());
    k.push(m.log,m.bark,p.x,p.y,p.z,r,d,r,shade,q);
  }
  function face(p,a,w,h,shade,r,side,stretch=0){
    const roll=(r()-.50)*.83, pitch=(r()>.50?1:-1)*(.17+.80*r());
    const q=new T.Quaternion().setFromEuler(new T.Euler(pitch,-a,roll,'YXZ'));
    const u=V(1,0,0).applyQuaternion(q),v=V(0,1,0).applyQuaternion(q);
    const rx=(Math.abs(u.x)*w+Math.abs(v.x)*h)*.5,rz=(Math.abs(u.z)*w+Math.abs(v.z)*h)*.5;
    const ry=(Math.abs(u.y)*w+Math.abs(v.y)*h)*.5;
    if(!clear(p.x,rx,side))return;
    if(!stretch&&((side>0&&p.z-rz<leftRoad+.04)||(side<0&&p.z+rz>rightRoad-.04))){
      if(p.y-ry<grade+2.70)p.y=grade+2.70+ry;
    }
    if(side<0&&p.y-ry<wallH+.15)p.z=Math.max(p.z,wall+.08+rz);
    if(stretch&&(side>0?p.z-rz<leftRoad+.11:p.z+rz>rightRoad-.11))return;
    k.push(m.card,m.leaf,p.x,p.y,p.z,w,h,1,shade,q,!stretch);
    packets++;
  }
  const leftTint=[0x3e4e37,0x485a3d,0x4e603e,0x536544,0x596649,0x425942];
  const rightTint=[0x516444,0x576a3e,0x5d7049,0x67784a,0x768153,0x57694a];
  function broadTree(x,z,h,side,key){
    const r=seed(key), phi=r()*TAU, slope=(r()-.5)*h*.12, skew=(r()-.45)*h*.085;
    const spine=t=>V(x+slope*t*t,grade+h*t,z+skew*t*t);
    const wood=tint(side>0?0x655746:0x716857,.77+.35*r()), thick=h*(side>0?.027:.022);
    const fork=side>0?.265:.32;
    stem(spine(.001),spine(.125),thick,h>8.75&&r()>.31?tint(0xc2bdab,.77):wood);
    stem(spine(.125),spine(fork),thick*.81,wood);
    stem(spine(fork),spine(.55),thick*.61,wood);
    stem(spine(.55),spine(.74),thick*.43,wood);
    stem(spine(.74),spine(.956),thick*.234,wood);
    const palette=side>0?leftTint:rightTint;
    const leafTint=()=>tint(palette[Math.floor(r()*palette.length)],.88+.38*r());
    const boughs=side>0?11:9;
    for(let i=0;i<boughs;i++){
      const t=i/(boughs-1),a=phi+2.399*i+(r()-.5)*.44;
      const root=spine(fork+t*(.56-fork)+(r()-.5)*.048);
      const reach=h*(side>0?.364:.311)*(1-.57*t)*(.82+.32*r()), rise=h*(.28-.094*t)*(.76+.36*r());
      function P(ang,d,y){
        const p=root.clone().add(V(Math.cos(ang)*d,y,Math.sin(ang)*d*(side>0?.94:.72)));
        if(side>0&&p.z<leftRoad+.04||side<0&&p.z>rightRoad-.04)p.y=Math.max(p.y,grade+2.78);
        if(side<0&&p.y<wallH+.16)p.z=Math.max(p.z,wall+.18);
        return p;
      }
      const bow=P(a-.18,reach*.48,rise*.62),mid=P(a,reach*.80,rise*.9);
      if(clear(bow.x,.11,side))stem(root,bow,thick*(.43-.21*t),wood);
      if(clear(bow.x,.10,side)&&clear(mid.x,.10,side))stem(bow,mid,thick*(.25-.09*t),wood);
      for(let j=-1;j<=1;j++){
        const ang=a+j*(.28+.17*r()),end=P(ang,reach*(.87+.27*r()),rise*(.92+.19*r()));
        if(clear(mid.x,.08,side)&&clear(end.x,.08,side))stem(mid,end,thick*.104,wood);
        const w=h*(.233-.085*t)*(.86+.27*r()),len=h*(.171-.036*t);
        face(end.clone(),ang,w,len,leafTint(),r,side);
        face(end.clone().add(V(.18,.19,-.09)),ang+.92,w*.84,len*.90,leafTint(),r,side);
        if(j%2===0)face(mid.clone().lerp(end,.48).add(V(-.17,.34,.075)),ang-.60,w*.92,len*.87,leafTint(),r,side);
      }
      if(side>0||i%2===0)face(bow.clone().lerp(mid,.5).add(V(.13,.26,.19)),a+1.23,h*.254,h*.180,leafTint(),r,side);
    }
    k.block(x,z,thick*1.94,thick*1.94,grade+h*.35);
    k.shadow(x,z,Math.min(h*.77,6.8),Math.min(h*.78,7.1),grade+.021);
    if(side>0)leftTrees++;else rightTrees++;
  }
  for(const [a,b] of leftRuns){
    const R=seed(Math.round(a*917-b*107));
    // Road-side left hedge is continuous within each garden bay, with
    // subtly rounded ends and irregular crowns (no impossible box wall).
    const rough=(cfg.hedgeWidth??.91),scale=cfg.hedgeHeight??.69;
    for(let x=a+.66;x<b-.64;x+=.87+R()*.15){
      const r=seed(Math.round(x*723)),d=.99+.21*r(),h=scale*(.87+.15*r()),z=hedgeZ+(r()-.5)*.095;
      if(!clear(x,Math.max(d*.52,d*.445+.30))||z-rough*.5<leftRoad+.10)continue;
      const colors=[0x415739,0x47603e,0x526446,0x4e6241,0x435b3c], c=colors[Math.floor(r()*colors.length)];
      k.push(m.closed,m.hedge,x,grade+h*.438,z,d*.51,h*.508,rough*.44,tint(c,.87+.11*r()),0,false);
      for(let j=0;j<3;j++){
        const xx=x+(j-1)*d*.27,y=grade+h*(.68+.10*r());
        k.push(m.closed,m.hedge,xx,y,z,d*.236,h*.245,rough*.418,tint(c,.94+.24*r()),r()*.14-.07,false);
        face(V(xx,y-.13,z-rough*.36),0,.39+.077*r(),h*.68,tint(c,1.04+.23*r()),r,1,true);
        face(V(xx-.085,y+.11,z+.006),r()*TAU,.50,h*.55,tint(c,1.07+.17*r()),r,1,true);
      }
      k.block(x,z,d*.89,rough*.74,grade+h*.97);hedgeMounds++;
    }
  }
  function trees(runs,side,step,base,shadowRow=false){
    for(const [a,b] of runs){
      const r=seed(Math.round(a*1123+(side<0?8239:3478)+(shadowRow?9873:0)));
      if(shadowRow&&b-a<15)continue;
      for(let x=a+(shadowRow?4.7:1.8)+1.1*r();x<b-1.6;x+=step*(.84+.28*r())){
        const z=base+(r()-.5)*(side===1?.62:.44), h=(side===1?(shadowRow?9.70:9.27):7.00)*(1+r()*.27);
        let cx=x;
        if(side<0&&!clearRightRoot(cx)){
          const pos=[x-1.06,x+1.06,x-1.54,x+1.54].find(xx=>clearRightRoot(xx)&&clear(xx,.98,-1));
          if(pos===undefined)continue;
          cx=pos;
        }
        if(clear(cx,.98,side))broadTree(cx,Math.max(shadowRow?base-.31:side===1?leftRoad+1.16:wall+.59,
          Math.min(side===1?Infinity:rightRoad-.76,z)),h,side,Math.round(cx*917.7+side*903));
      }
    }
  }
  trees(leftRuns,1,cfg.leftPitch??6.8,leftZ);
  trees(rightRuns,-1,cfg.rightPitch??7.7,rightZ);
  if(cfg.leftSecondLayer!==false)trees(leftRuns,1,14.6,Math.max(leftZ+1.90,cfg.leftInnerZ??(leftRoad+5.72)),true);
  return {leftTrees,rightTrees,hedgeMounds,packets,leftRuns,rightRuns};
}
