import {knotPavers} from './pavement.js';
import * as T from 'three';
import {canvasMap,PI,v} from './kit.js';
import {eastGate} from './site-plan.js';

function stone(k){
  const {box,block,cyl,label,shadow}=k;
  const x=59,z=-43.6,a=-.49;
  const path=new T.Shape();
  path.moveTo(-1.29,0);
  for(const [u,y] of [[-1.43,.66],[-1.52,1.53],[-.76,2.14],[-.28,2.53],[.12,2.71],[.86,2.48],[1.17,2.21],[1.34,1.12],[1.58,.27],[1.48,0]])path.lineTo(u,y);
  path.closePath();
  const geo=new T.ExtrudeGeometry(path,{depth:.97,bevelSize:.13,bevelThickness:.17,bevelSegments:2});
  geo.translate(0,0,-.485);
  const p=geo.attributes.position,uv=geo.attributes.uv;
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),y=p.getY(i);
    uv.setXY(i,(u+1.8)/3.6,y/3);
    // Keep the carved face nearly planar. The triangular faces interpolate
    // from the outline, including at the centre of the inscription.
    p.setZ(i,p.getZ(i)+.018*Math.abs(u)*Math.sin(9*u+2*y));
  }
  geo.computeVertexNormals();
  geo.computeVertexNormals();
  const rock=new T.MeshLambertMaterial({map:canvasMap(512,512,(c,w,h)=>{
    c.fillStyle='#b9aa96';c.fillRect(0,0,w,h);
    let seed=71;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    for(let i=0;i<165;i++){
      let x=rand()*w,y=rand()*h;
      c.strokeStyle=i%4?'#4d483d2a':'#eee9d948';c.lineWidth=rand()*4;
      c.beginPath();c.moveTo(x,y);
      for(let j=0;j<29;j++){x+=12*(rand()-.5);y+=rand()*6;c.lineTo(x,y)}
      c.stroke();
    }
    for(let j=0;j<28000;j++){
      c.fillStyle=j%2?'#47393632':'#eee9d93c';c.fillRect(rand()*w,rand()*h,2,2);
    }
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#37342dc4');g.addColorStop(.45,'#6f5c4600');g.addColorStop(1,'#4f423742');
    c.fillStyle=g;c.fillRect(0,0,w,h);
  })});
  k.push(geo,rock,x,.18,z,1,1,1,0xffffff,a);
  label(x+.70*Math.sin(a),1.46,z+.70*Math.cos(a),.54,1.96,a,'百年树人','#74332b','',true);
  block(x,z,3.39,2.25,3);shadow(x,z,6,4);
  k.push(new T.DodecahedronGeometry(.7,0),rock,x+2.1,.43,z+.3,1.1,.8,1,0xc6b6ad);
  block(x+2.1,z+.3,1.25,1.22,1.1);
  cyl(56.37,1.21,-43.27,.036,2.41,0x818c8d);block(56.37,-43.27,.11,.11,2.48);
  for(const y of [2.3,1.99]){
    box(56.37,y,-43.2,1.38,.28,.046,0xf7f5e3);
    label(56.37,y,-43.17,1.34,.245,0,y>2?'←　出入口':'←　通道','#f1f1e8','#286094');
  }
}
export function streetDetails(k,g,tree,surfaces){
  const {box,block,slab,orb,cyl,panel,shadow}=k;
  stone(k);
  const paving=new T.MeshLambertMaterial({map:canvasMap(768,768,knotPavers)});
  surfaces?.set(paving,'brick');
  for(let j=0;j<16;j++){
    const z=-48-j*4.4;
    slab(39.72,z,4.4,4.4,0xeee5da,.102,0,paving);
    if(j===7||j===8)continue;
    cyl(41.38,.18,z,.279,.16,0xb3b1a9);
    orb(41.38,.51,z,.304,0xcac9bc);
    block(41.38,z,.61,.61,.83);shadow(41.38,z,1.65,1.65);
  }
  for(const z of [-51,-60,-70]){
    g.bench(38.4,z,PI/2);block(38.4,z,.7,1.94,1.1);
  }
  // DS 06. A stepped portico at the plaza end, with the round number plate.
  const z=-142;
  for(let i=0;i<6;i++){
    const x=52.1+i*.32,h=.166+i*.105;
    box(x,h/2,z,.33,h,10.8,0xb4b3aa);
    box(x-.135,h,z,.084,.016,10.8,0xe1dfd1);
    k.walkSurfaces.push([x,z,.33,10.8,h]);
  }
  box(55.5,.34,z,3.06,.692,10.8,0xd1cfc2);
  k.walkSurfaces.push([55.5,z,3.06,10.8,.692]);
  box(55.42,4.12,z,3.36,.32,11.12,0xe8e6dd);
  for(const dz of [-4.9,0,4.9]){
    box(54.25,2.31,z+dz,.57,3.46,.62,0xeeece2);
    box(54.25,1.28,z+dz,.59,1.18,.64,0x969994);
    block(54.25,z+dz,.59,.64,4.3);
  }
  box(56.92,1.23,z,.15,1.18,10.5,0x96b3a7);
  for(const dz of [-2.55,2.55]){
    box(56.86,1.99,z+dz,.16,2.6,1.44,0x623f32);
    box(56.76,2.16,z+dz,.04,.81,1.14,0x3a4747);
  }
  const badge=new T.MeshLambertMaterial({alphaTest:.5,map:canvasMap(256,256,c=>{
    c.beginPath();c.arc(128,128,123,0,PI*2);c.fillStyle='#a52c26';c.fill();
    c.strokeStyle='#fff';c.lineWidth=7;c.stroke();c.fillStyle='#fff';
    c.font='bold 165px serif';c.fillText('3',49,182);
    c.font='bold 55px serif';c.fillText('#',144,97);c.fillText('楼',141,166);
  })});
  panel(53.947,3.29,z+4.9,.61,.61,-PI/2,badge);
  for(const s of [-1,1]){
    const x=eastGate+s*5.84;
    box(x,1.68,1,1.22,3.36,1.43,0xe3d8c1);
    box(x,3.39,1,1.39,.16,1.58,0xa69885);
    block(x,1,1.22,1.43,3.52);
    for(let i=0;i<7;i++)box(x-s*(.72+i*.19),.94,1,.05,1.76,.35,0x71807c);
    for(const y of [.27,1.71])box(x-1.29*s,y,1,1.29,.083,.12,0x838b89);
    block(x-1.29*s,1,1.29,.36,1.85);
    for(let i=0;i<6;i++)tree(eastGate+s*5.7,-7-i*8,8.6);
  }
}
