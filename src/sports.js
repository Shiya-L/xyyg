import {wornConcrete} from './pavement.js';
import {canvasMap} from './kit.js';
import {courtGate} from './site-plan.js';
import * as THREE from 'three';
import {meshRuns,fenceHeight,eastFence,fieldAccess,athletics,athleticsShiftX} from './field-access.js';

const PI = Math.PI, TAU = PI * 2, surface = 0.10;
const sides = [-1, 1], white = 0xf7f2df;

// Paint lane markings in local metres. A single textured surface per sports
// area keeps fine lines on the ground without flicker at aerial distances.
function pavement(group, title, x, z, w, d, draw) {
  const canvas = document.createElement('canvas');
  const compact = window.matchMedia('(pointer: coarse)').matches;
  const ppm = Math.min(compact ? 14 : 20, (compact ? 2048 : 3456) / Math.max(w, d));
  canvas.width = Math.ceil(w * ppm);
  canvas.height = Math.ceil(d * ppm);
  const c = canvas.getContext('2d');
  c.translate(canvas.width / 2, canvas.height / 2);
  c.scale(canvas.width / w, canvas.height / d);
  draw(c);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 6;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
    new THREE.MeshLambertMaterial({map, alphaTest: 0.45}));
  mesh.name = title;
  mesh.position.set(x, surface, z);
  mesh.rotation.x = -PI / 2;
  mesh.receiveShadow = true;
  group.add(mesh);
  group.userData.surfaceSet?.set(mesh.material,title==='田径场'?'track':'court');
}

function line(c, x, z, xx, zz) {
  c.beginPath(); c.moveTo(x, z); c.lineTo(xx, zz); c.stroke();
}
function arc(c, x, z, r, from = 0, to = TAU) {
  c.beginPath(); c.arc(x, z, r, from, to); c.stroke();
}

function track(c, small) {
  // The model running line sits about 30 cm from the inner curb.
  const radius = small ? 31 : 36.5, curveZ = small ? 1 : .78;
  // Local Amap crop confirms longer straights and less-rounded N/S arcs.
  const straight = (small ? 33 : 52.3)/curveZ;
  c.save();c.scale(1,curveZ);
  const lanes = small ? 6 : 8, lane = 1.22, outer = radius + lanes * lane;
  function oval(r) {
    c.beginPath();
    c.arc(0, -straight, r, PI, TAU);
    c.arc(0, straight, r, 0, PI);
    c.closePath();
  }
  oval(outer + 0.5);
  c.fillStyle = small ? '#b76558' : '#b06158'; c.fill();
  oval(radius);
  c.fillStyle = small ? '#c37c66' : '#bf7868'; c.fill();

  // Grass cutouts at the south end are visible in the aerial footage.
  for (const sign of sides) {
    c.save(); c.scale(sign, 1); c.translate(0, straight);
    c.fillStyle = '#88834c';
    c.beginPath();
    c.arc(0, 0, radius - 1.2, 0.52, 1.27);
    c.lineTo(2, 16); c.closePath(); c.fill();
    c.restore();
  }
  for (let i = 0; i <= lanes; i++) {
    oval(radius + lane * i);
    c.lineWidth = i === 0 ? 0.155 : 0.085;
    c.strokeStyle = i === 0 ? '#fce8d9' : 'rgba(255,245,222,.79)';
    c.stroke();
  }
  c.lineWidth = 0.14;
  c.fillStyle = '#fff2dc'; c.strokeStyle = '#fff2dc';
  c.font = 'bold 1.25px Arial'; c.textBaseline = 'middle'; c.textAlign = 'center';
  line(c, -radius, straight, -outer, straight);
  for (let i = 0; i < lanes; i++) {
    const r = radius + i * lane;
    c.fillText(String(i + 1), -r - lane / 2, straight - 1, lane - 0.19);
    // Staggered starts at the far bend.
    const angle = (i * lane - (i ? 0.1 : 0)) * TAU / (r + 0.2);
    line(c, r * Math.cos(angle), -straight - r * Math.sin(angle),
      (r + lane) * Math.cos(angle), -straight - (r + lane) * Math.sin(angle));
    for (const s of sides) for (let j = -2; j <= 2; j++) {
      c.fillStyle = j % 2 ? '#f2d873' : '#fef1d9';
      c.fillRect(s * (r + 0.4), 15 * j, s * 0.42, 0.13);
    }
    c.fillStyle = '#fff2dc';
  }

  c.restore();c.save();
  if (small) c.scale(0.755, 0.71);
  else {c.translate(-2.1,4);c.scale(67/70,114/107);}
  c.fillStyle = '#376d41'; c.fillRect(-35, -53.5, 70, 107);
  for (let i = 0; i < 20; i++) {
    c.fillStyle = i % 2 ? (small ? '#548039' : '#476f47') : (small ? '#689b46' : '#67864f');
    c.fillRect(-35, -53.5 + i * 5.35, 70, 5.38);
  }
  c.lineWidth = 0.155; c.strokeStyle = '#fbf8e9';
  c.strokeRect(-34, -52.5, 68, 105);
  line(c, -34, 0, 34, 0);
  arc(c, 0, 0, 9.15); arc(c, 0, 0, 0.12);
  for (let i = 0; i < 2; i++) {
    c.strokeRect(-20.16, -52.5, 40.32, 16.5);
    c.strokeRect(-9.16, -52.5, 18.32, 5.5);
    const a = Math.asin(5.5 / 9.15);
    arc(c, 0, -41.5, 9.15, a, PI - a);
    arc(c, 0, -41.5, 0.12);
    arc(c, -34, -52.5, 1, 0, PI / 2);
    arc(c, 34, -52.5, 1, PI / 2, PI);
    c.rotate(PI);
  }
  c.restore();

  // Pore speckle is painted into the same texture: stable from eye level and aerial.
  c.save();c.scale(1,curveZ);oval(outer+.49);c.clip();c.scale(1,1/curveZ);
  let seed=27017;
  const seeded=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<20000;i++){
    const u=(seeded()-.5)*(outer*2+1),v=(seeded()-.5)*(2*straight+outer*2+1)*curveZ;
    const grassPt=Math.abs(u+(small?0:2.1))<(small?26.4:33.5)&&Math.abs(v-(small?0:4))<(small?38:57);
    c.fillStyle=grassPt?(i%2?'#e2e9a629':'#213c2d25'):(i%2?'#fff2d52c':'#7a3b3b30');
    c.fillRect(u,v,.038+seeded()*.1,grassPt?.12+(i%3)*.04:.039+seeded()*.073);
  }
  c.restore();
}

function court(c, colored, muted=false) {
  c.fillStyle = colored ? '#347676' : muted?'#a4bbaf':'#c1bba9';
  c.fillRect(-7.65, -14.15, 15.3, 28.3);
  c.lineWidth = 0.09;
  c.strokeStyle = colored ? '#fff3d2' : '#fffbef';
  c.strokeRect(-7.5, -14, 15, 28);
  line(c, -7.5, 0, 7.5, 0); arc(c, 0, 0, 1.8);
  for (let i = 0; i < 2; i++) {
    c.fillStyle = colored ? '#cd6452' : muted?'#ba9588':'#aaa89c';
    c.fillRect(-2.45, -14, 4.9, 5.8);
    c.strokeRect(-2.45, -14, 4.9, 5.8);
    arc(c, 0, -8.2, 1.8, 0, PI);
    c.setLineDash([0.25, 0.26]); arc(c, 0, -8.2, 1.8, PI, TAU); c.setLineDash([]);
    const a = Math.acos(6.6 / 6.75);
    arc(c, 0, -12.425, 6.75, a, PI - a);
    arc(c, 0, -12.425, 1.25, 0, PI);
    for (const s of sides) line(c, 6.6*s, -14, 6.6*s, -12.425 + 6.75*Math.sin(a));
    c.rotate(PI);
  }
}

export function buildSports(scene, block, mark, modeled=false, surfaces=null) {
  const group = new THREE.Group();
  group.name = '运动区';
  group.userData.surfaceSet=surfaces;
  scene.add(group);
  const cube = new THREE.BoxGeometry(), ring = new THREE.TorusGeometry(0.23, 0.015, 6, 24);
  const batches = new Map(), object = new THREE.Object3D();
  function part(geometry, x, y, z, w, h, d, color, q) {
    object.position.set(x, y + surface, z);
    object.scale.set(w, h, d);
    if (q) object.quaternion.copy(q);
    else object.quaternion.identity();
    object.updateMatrix();
    if (!batches.has(geometry)) batches.set(geometry, []);
    batches.get(geometry).push([object.matrix.clone(), color]);
  }
  const box = (...args) => part(cube, ...args);
  const up = new THREE.Vector3(0, 1, 0);
  function beam(x, y, z, x2, y2, z2, r, color) {
    const v = new THREE.Vector3(x2 - x, y2 - y, z2 - z);
    const h = v.length();
    const q = new THREE.Quaternion().setFromUnitVectors(up, v.normalize());
    box((x+x2)/2, (y+y2)/2, (z+z2)/2, r, h, r, color, q);
  }
  function goal(x, z, sign, small) {
    const a = small ? 2.5 : 3.66, h = small ? 2 : 2.44;
    const back = z + 1.9*sign, top = z + 0.82*sign;
    for (const s of sides) {
      const post = x + s*a;
      block(post, z+sign*.84, .14, 1.84);
      box(post, h/2, z, 0.115, h, 0.115, white);
      beam(post, h, z, post, h, top, 0.07, white);
      beam(post, h, top, post, 0, back, 0.06, white);
      for (let i = 1; i < 10; i++) {
        const y = h*i/10;
        beam(post, y, z, post, y, back + (top-back)*i/10, 0.014, white);
      }
      for (let i = 1; i < 8; i++) {
        const zz = z + sign * i * 0.23;
        beam(post, 0, zz, post, h*Math.min(1, (back-zz)/(back-top)), zz, 0.014, white);
      }
    }
    block(x,back-sign*.42,2*a+.12,.85);
    box(x, h, z, 2*a+0.1, 0.115, 0.115, white);
    for (let i = 0; i <= 10; i++) {
      box(x, h*i/10, back+(top-back)*i/10, 2*a, 0.014, 0.014, white);
    }
    for (let i = 0; i <= 30; i++) {
      const px = x-a + 2*a*i/30;
      beam(px, 0, back, px, h, top, 0.014, white);
      beam(px, h, top, px, h, z, 0.014, white);
    }
  }
  const courtGlass=new THREE.MeshLambertMaterial({color:0xdce8de,transparent:true,opacity:.25,depthWrite:false,side:THREE.DoubleSide});
  function hoop(x, z, s, colored) {
    const blue = colored?0x215e75:0x3c7b5c, outline = 0xb03926, pole = z+s*1.85;
    if(modeled){
      block(x,pole-s*.12,.87,1.8,4.2);
      const glass=new THREE.Mesh(new THREE.PlaneGeometry(1.73,.99),courtGlass);
      glass.position.set(x,3.475+surface,z);group.add(glass);
      return;
    }
    block(x, pole, .55, .68);
    box(x, 0.13, pole, 0.58, 0.26, 0.75, 0x89867b);
    box(x, 1.32, pole, 0.17, 2.64, 0.19, blue);
    beam(x, 2.48, pole, x, 3.35, z, 0.15, blue);
    for (const side of sides) {
      beam(x, 2.1, pole, x+0.61*side, 3.1, z, 0.057, blue);
      box(x+side*0.30, 3.27, z-s*0.05, 0.048, 0.48, 0.018, outline);
      box(x, 3.27+side*0.215, z-s*0.05, 0.64, 0.05, 0.018, outline);
    }
    if(colored)box(x, 3.475, z, 1.8, 1.05, 0.08, 0xe1eadf);
    else {
      const glass=new THREE.Mesh(new THREE.PlaneGeometry(1.73,.99),courtGlass);
      glass.position.set(x,3.475+surface,z);group.add(glass);
      for(const dir of sides){
        box(x+dir*.887,3.475,z,.041,1.06,.061,blue);
        box(x,3.475+dir*.513,z,1.80,.043,.061,blue);
      }
    }
    box(x, 3.05, z-s*0.135, 0.12, 0.06, 0.20, outline);
    const rim = z-s*0.38;
    part(ring, x, 3.05, rim, 1, 1, 1, 0xe84c1f, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), PI/2));
    for (let j = 0; j < 10; j++) {
      const a = j*TAU/10;
      beam(x+0.22*Math.cos(a), 3.05, rim+0.22*Math.sin(a),
        x+0.145*Math.cos(a+0.45), 2.65, rim+0.145*Math.sin(a+0.45), 0.012, white);
    }
  }
  function courts(x, z, dx, dz, cols, colored) {
    pavement(group, colored ? '北篮球场' : '篮球场', x, z, dx, dz, c => {
      c.fillStyle = colored ? '#cc6754' : '#b2ab9c';
      c.fillRect(-dx/2, -dz/2, dx, dz);
      const lengthScale = colored ? 1 : 0.938;
      for (let i = 0; i < cols; i++) for (let j = 0; j < 2; j++) {
        const cx = ((i+0.5)/cols-0.5)*dx, cz = (j-0.5)*dz/2;
        c.save(); c.translate(cx, cz); c.scale(1, lengthScale);
        court(c,colored,!colored&&i===3); c.restore();
        for (const s of sides) hoop(x+cx, z+cz+12.8*lengthScale*s, s, colored);
      }
      if(!colored){
        wornConcrete(c,dx,dz);
        c.strokeStyle='#57564d7a';c.lineWidth=.035;
        for(let q=-dx/2+4;q<dx/2;q+=4)line(c,q,-dz/2+1,q,dz/2-1);
        for(let q=-dz/2+3;q<dz/2;q+=3.85)line(c,-dx/2+.65,q,dx/2-.65,q);
        for(let i=0;i<230;i++){
          const u=((i*1493)%12011)/12011*dx-dx/2,v=((i*2363)%10459)/10459*dz-dz/2;
          c.fillStyle=i%2?'#625c4911':'#f3eee421';c.fillRect(u,v,.21+(i%5)*.14,.035+(i%4)*.047);
        }
      }
    });
  }
  function stand(x, z, small, tablesZ=z) {
    const red = 0xb95846, plaster = 0xe8aa99, steel = 0x59646b, gray = 0xb9b4a9;
    const b = (u, y, v, w, h, d, col) => box(x+u, y, z+v, w, h, d, col);
    block(modeled?x-1.24:x,z,modeled?6.6:6.25,26.5,modeled?12.9:17);
    for(const sign of sides){
      for (let i = 0; i < 7; i++) {
        const pz = (15.95+i*4.38)*sign;
        block(x+1.55,tablesZ+pz,2.74,1.52,1.15);
        const t=(u,y,v,w,h,d,col)=>b(u,y,v+tablesZ-z,w,h,d,col);
        t(1.55, 0.73, pz, 2.74, 0.08, 1.525, 0x27539c);
        t(1.55, 0.85, pz, 0.035, 0.16, 1.65, 0x4e505e);
        t(1.55, 0.932, pz, 0.038, 0.018, 1.65, white);
        t(1.55, 0.775, pz, 2.74, 0.012, 0.025, white);
        for (const s of sides) {
          t(1.55, 0.775, pz+0.75*s, 2.74, 0.012, 0.025, white);
          for (const u of sides) t(1.55+u, 0.355, pz+s*0.57, 0.075, 0.71, 0.075, steel);
        }
      }
    }
    if(modeled)return;
    b(0, 1.48, 0, 6.25, 2.96, 23, red);
    b(0, 3, 0, 6.5, 0.16, 23.3, gray);
    b(-3, 4.97, 0, 0.26, 3.9, 23, plaster);
    // Pale buttresses on the pink back wall and its concrete lower band.
    for(const v of [-10.8,-3.7,3.7,10.8]){
      b(-2.78,5.18,v,.41,4.24,.39,0xddb1a2);
      b(-2.78,3.25,v,.47,.42,.48,0xb3a39a);
    }
    b(-2.83,3.54,0,.21,.49,22.7,0xc8bcb0);
    b(3.17,.2,0,.12,.32,22.95,0xb8a594);
    b(3.14, 1.28, 0, 0.08, 2.55, 1.4, 0x72322a);
    for (const sign of sides) {
      b(3.14, 1.33, sign*5, 0.065, 2.66, 6.8, 0x88443a);
      b(3.18, 1.63, sign*9.88, 0.08, 1.5, 1.95, white);
      b(3.24, 1.63, sign*9.88, 0.06, 1.34, 1.8, 0x345363);
      for (let i = -3; i <= 3; i++) b(3.29, 1.63, sign*9.88+0.23*i, 0.04, 1.34, 0.03, gray);
      for (let i = 0; i < 18; i++) {
        const h = (i+1)*3.08/18;
        b(3.44-0.29*i, h/2, sign*12.45, 0.29, h, 1.8, gray);
      }
      beam(x+3.44, 1, z+sign*13.3, x-1.49, 3.92, z+sign*13.3, 0.058, steel);
      for (let i = 0; i <= 17; i++) b(3.44-0.29*i, 0.58+i*3.08/18, sign*13.3, 0.033, 0.94, 0.033, steel);
      for (let i = 0; i < 3; i++) b(-2.84, 5.18+i*0.62, sign*9.6, 0.1, 0.16, 2.9, 0x559bc1);

    }
    for (let i = 0; i < 6; i++) {
      b(1.35-i*0.742, 3.08+0.15*(i+1), 0, 0.742, 0.30*(i+1), 17, gray);
    }
    for(let i=0;i<6;i++){
      const u=1.72-i*.742, y=3.08+.30*(i+1);
      b(u,y+.009,0,.037,.018,17,0xd6cec0);
    }
    b(3.17, 4.05, 0, 0.07, 0.07, 23, steel);
    b(3.17,3.57,0,.047,.042,23,0x777e80);
    for (let i = -46; i <= 46; i++) b(3.17, 3.57, i*0.25, 0.035, 0.98, 0.035, steel);
    const roof = small ? 0x6e99b4 : 0xbdced7;
    b(0, 8.55, 0, 7.2, 0.18, 24, roof);
    for (let i = -36; i <= 36; i++) b(0, 8.657, i/3, 7.2, 0.045, 0.065, 0xa4b9c2);
    for (let i = -2; i <= 2; i++) {
      const v = 5.56*i;
      b(-2.8, 6.89, v, 0.47, 7.62, 0.61, white);
      b(0, 8.3, v, 7, 0.21, 0.15, steel);
      beam(x-2.8, 10.57, z+v, x+3.3, 8.62, z+v, 0.052, steel);
    }
    b(3.49, 7.31, 0, 0.095, 0.095, 24, steel);
    b(3.49,8.46,0,.095,.095,24,0x687980);
    b(3.57,8.55,0,.12,.16,24.05,0x647982);
    for(const v of [-11.8,11.8]){
      beam(x-3.48,8.44,z+v,x+3.48,8.44,z+v,.068,0x60727a);
      beam(x-3.48,8.44,z+v,x+3.48,7.34,z+v,.046,0x68787d);
    }
    for (let i = 0; i < 32; i++) {
      beam(x+3.49, i%2 ? 7.31 : 8.46, z-12+0.75*i,
        x+3.49, i%2 ? 8.46 : 7.31, z-11.25+0.75*i, 0.061, steel);
    }
  }
  // Amap imagery: the only oval inside the listed campus boundary.
  const {x:trackX,z:trackZ,width:trackW,depth:trackD,standX}=athletics;
  pavement(group, '田径场', trackX, trackZ, trackW, trackD, c => track(c, false));
  for (const side of sides) goal(trackX-2.1,trackZ+4+side*56, side, false);
  stand(standX,trackZ+5.5,false,trackZ);
  // Hard courts immediately north of the track. Individual lines are schematic.
  courts(-220,-226,102,59,6,false);
  delete group.userData.surfaceSet;
  // Grated drains flush to the old concrete; training equipment is not permanent.
  for(let i=0;i<9;i++){
    const x=-264+i*10.4,z=-197.8;
    box(x,.007,z,.62,.014,.42,0x9d9c90);
    box(x,.016,z,.538,.012,.34,0x404746);
    for(let u=-3;u<=3;u++)box(x+u*.069,.026,z,.023,.012,.351,0x7c807b);
    box(x,.027,z,.541,.012,.022,0x85847a);
  }

  // Powder-coated green posts and knotted diamond mesh. Shared instanced panels
  // preserve the gaps in the actual mesh and avoid thousands of individual wires.
  const netCanvas=document.createElement('canvas');
  netCanvas.width=512;netCanvas.height=512;
  const netPen=netCanvas.getContext('2d');
  netPen.strokeStyle='#285f3f';netPen.lineWidth=2.7;
  netPen.beginPath();
  for(let i=-512;i<=1024;i+=23){
    netPen.moveTo(i,0);netPen.lineTo(i+512,512);
    netPen.moveTo(i,0);netPen.lineTo(i-512,512);
  }
  netPen.stroke();
  netPen.strokeStyle='#558361';netPen.lineWidth=.95;
  netPen.beginPath();
  for(let i=-512;i<=1024;i+=23){netPen.moveTo(i-.48,0);netPen.lineTo(i+511.52,512);}
  netPen.stroke();
  const netTex=new THREE.CanvasTexture(netCanvas);netTex.colorSpace=THREE.SRGBColorSpace;netTex.anisotropy=8;
  const netMats=new THREE.MeshLambertMaterial({map:netTex,side:THREE.DoubleSide,alphaTest:.26,alphaToCoverage:true});
  const netGeo=new THREE.PlaneGeometry();
  const fenceBatch=[];
  function fence(x,z,u,v,base=true){
    const dx=u-x,dz=v-z,l=Math.hypot(dx,dz),n=Math.ceil(l/2.8),a=-Math.atan2(dz,dx);
    const yaw=new THREE.Quaternion().setFromAxisAngle(up,a),w=l/n;
    const top=fenceHeight-surface, post=0x356d4d, rail=0x487e59;
    for(let i=0;i<=n;i++){
      const p=x+dx*i/n,t=z+dz*i/n;
      if(!modeled){
        box(p,.15,t,.27,.30,.27,0x9b9f93);
        box(p,top/2,t,.084,top,.084,post,yaw);
        box(p,top-.006,t,.103,.045,.103,0x5d8b67,yaw);
        for(const h of [.28,1.44,top-.12])box(p,h,t,.11,.039,.11,0x376849,yaw);
      }
      if(i===n)continue;
      const cx=p+dx/(n*2),cz=t+dz/(n*2);
      if(!modeled){
        for(const h of [.28,1.44,top-.12])box(cx,h,cz,w,.041,.046,rail,yaw);
        if(base)box(cx,.072,cz,w,.144,.19,0x9c9f91,yaw);
      }
      const height=modeled?(base?2.73:2.84):2.55;
      object.position.set(cx,modeled?(base?1.58:1.55):1.54+surface,cz);
      object.scale.set(w-.052,height,1);
      object.quaternion.copy(yaw);object.updateMatrix();
      fenceBatch.push(object.matrix.clone());
    }
    const mx=(x+u)/2,mz=(z+v)/2,bw=Math.max(Math.abs(dx),.19),bd=Math.max(Math.abs(dz),.19);
    block(mx,mz,bw,bd,fenceHeight+.25);
    if(base)mark(mx,mz,bw,bd,'fence');
  }
  for(const run of meshRuns)fence(...run);
  fence(-269,-255.7,-168,-255.7,false);
  // DS 03: inward opening leaves keep the walk from the library unobstructed.
  for(const s of sides){
    const z=courtGate+2.36*s;
    fence(-168,courtGate+29.55*s,-168,z);
    fence(-168,z,-170.15,z-s*.43,false);
    if(modeled)continue;
    box(-168,1.59,z,.15,3.18,.15,0x2e5342);
    box(-169.07,2.81,z-s*.215,2.24,.084,.073,0x294d3c,new THREE.Quaternion().setFromAxisAngle(up,-s*.197));
  }
  // A low wall with painted runners and cyclists on the far side of the courts.
  const mural=new THREE.MeshLambertMaterial({map:canvasMap(1536,192,c=>{
    c.fillStyle='#c8bda9';c.fillRect(0,0,1536,192);
    c.lineCap='round';c.strokeStyle=c.fillStyle='#414842';
    for(let i=0;i<8;i++){
      const x=95+i*192;
      c.save();c.translate(x,8);c.scale(i%2?-1:1,1);
      const stroke=(width,...pts)=>{
        c.lineWidth=width;c.beginPath();for(const [u,y] of pts)c.lineTo(u,y);c.stroke();
      };
      const circle=(u,y,r,solid=true)=>{
        c.beginPath();c.arc(u,y,r,0,TAU);if(solid)c.fill();else c.stroke();
      };
      if(i%3===0){
        stroke(4,[-47,131],[-11,91],[7,132],[-47,131],[7,132],[40,89],[-11,91]);
        stroke(4,[52,131],[38,79],[29,78]);circle(-47,131,29,false);circle(52,131,29,false);
        circle(24,39,11);stroke(20,[-14,87],[-3,64],[13,54]);
        stroke(9,[10,54],[24,76],[38,81]);stroke(12,[-12,86],[17,99],[3,137]);
      }else{
        const lift=i%3===1;
        circle(14,33,12);stroke(22,[7,54],[-6,89]);
        stroke(11,[7,56],[30,lift?38:75],[51,lift?22:49]);stroke(11,[4,54],[-26,62],[-39,89]);
        stroke(15,[-6,89],[27,103],[45,145],[56,146]);stroke(14,[-6,89],[-31,127],[-69,112]);
        if(lift)circle(65,15,14);
      }
      c.restore();
    }
  })});
  box(-271.4,1.28,-226,.29,2.56,56,0xc8bda9);
  block(-271.4,-226,.29,56,2.7);
  const panelGeo=new THREE.PlaneGeometry(18.4,2.35);
  for(const dz of [-18.5,0,18.5]){
    const panel=new THREE.Mesh(panelGeo,mural);
    panel.position.set(-271.24,1.45,-226+dz);panel.rotation.y=PI/2;
    panel.receiveShadow=true;group.add(panel);
  }
  const net=new THREE.InstancedMesh(netGeo,netMats,fenceBatch.length);
  net.name='绿色菱形围网';
  for(let i=0;i<fenceBatch.length;i++)net.setMatrixAt(i,fenceBatch[i]);
  net.computeBoundingSphere();
  group.add(net);

  // The school-lane side has a narrow, grated drain and a red track apron.
  // Taller jambs mark the two openings; nothing spans the footpath.
  if(!modeled)for(const {z,width} of fieldAccess){
    for(const side of sides){
      const end=z+side*(width/2);
      box(eastFence,1.56,end,.17,3.14,.17,0x346447);
      box(eastFence,3.14,end,.206,.075,.206,0x64896a);
      box(eastFence,.13,end,.38,.26,.38,0x9ca294);
      box(eastFence+.052,1.21,end+side*.13,.055,.123,.14,0xa9a998);
    }
  }
  for(let i=0;i<25;i++){
    const z=-16-i*6.76,x=-170.2+athleticsShiftX;
    if(fieldAccess.some(g=>Math.abs(z-g.z)<g.width/2+.3))continue;
    box(x,.013,z,.24,.026,1.01,0xa2a89a);
    box(x,.031,z,.17,.012,.9,0x404c46);
    for(let q=-5;q<=5;q++)box(x,.038,z+q*.075,.173,.014,.024,0x818d81);
  }


  const material = new THREE.MeshLambertMaterial(), color = new THREE.Color();
  for (const [geometry, list] of batches) {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach(([matrix, tint], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.set(tint));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
