import {canvasMap} from './kit.js';
import {getBakedTexture} from './baked.js';
import * as THREE from 'three';

const TAU = Math.PI * 2;
const Y = new THREE.Vector3(0, 1, 0);
const vec = (x, y, z) => new THREE.Vector3(x, y, z);

// Position-based seeds keep existing plants unchanged when the paths are edited.
function randomAt(x, z) {
  let seed = Math.imul(Math.round(x * 100), 73856093) ^ Math.imul(Math.round(z * 100), 19349663);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let a = Math.imul(seed ^ (seed >>> 15), seed | 1);
    a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  };
}

// Tileable dappled shade and pairs of light/dark leaf marks. Mipmaps keep the
// texture from shimmering when the camera climbs above the canopy.
function leafMap() {
  const baked = getBakedTexture('leaf-map', {colorSpace: THREE.NoColorSpace, repeat: true, anisotropy: 4, flipY: false, fallbackColor: '#d0d0c8'});
  if (baked) {
    baked.magFilter = THREE.LinearFilter;
    baked.minFilter = THREE.LinearMipmapLinearFilter;
    baked.generateMipmaps = true;
    return baked;
  }
  const rand = randomAt(7, 19), n = 128;
  const tone = new Float32Array(n * n).fill(0.82);
  for (let cells = 4; cells <= n; cells *= 2) {
    const values = Float32Array.from({length: cells * cells}, () => rand() - 0.5);
    const value = (i, j) => values[(j % cells) * cells + (i % cells)];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const u = i * cells / n, v = j * cells / n, a = Math.floor(u), b = Math.floor(v);
      const left = THREE.MathUtils.lerp(value(a, b), value(a, b + 1), v - b);
      const right = THREE.MathUtils.lerp(value(a + 1, b), value(a + 1, b + 1), v - b);
      tone[j * n + i] += THREE.MathUtils.lerp(left, right, u - a) * 0.20;
    }
  }
  for (let i = 0; i < 1600; i++) {
    const x = rand() * n | 0, y = rand() * n | 0, sign = rand() < 0.5 ? 1 : -1;
    const light = 0.08 + rand() * 0.18;
    for (let j = -1; j <= 1; j++) {
      const row = y + Math.round(j * sign * 0.75), col = (x + n + j) % n;
      tone[((row + n) % n) * n + col] += light;
      tone[((row + n + 1) % n) * n + col] -= 0.7 * light;
    }
  }
  const rgba = new Uint8ClampedArray(n * n * 4);
  tone.forEach((v, i) => {
    rgba[i * 4] = 255 * (v * 1.18 - 0.14);
    rgba[i * 4 + 1] = 255 * v;
    rgba[i * 4 + 2] = 255 * (v * 0.78 + 0.16);
    rgba[i * 4 + 3] = 255;
  });
  const map = new THREE.DataTexture(new Uint8Array(rgba.buffer), n, n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// Build an irregular, closed leaf mass from horizontal rings. The last
// coordinate in each profile allows a drooping willow frond to curve outward.
function foliage(n, profile, rough, seed, clipped = false) {
  const rand = randomAt(seed, n);
  const points = [], colors = [], uv = [];
  const rings = profile.map(([y, radius, bend = 0]) => {
    const twist = clipped ? 0 : rand() * 2 / n;
    return Array.from({length: n}, (_, i) => {
      const a = TAU * i / n + twist;
      const r = radius * (1 + rough * (rand() - 0.5));
      const xx = Math.cos(a), zz = Math.sin(a);
      const s = clipped ? 1 / Math.max(Math.abs(xx), Math.abs(zz)) : 1;
      const h = y + (rand() - 0.5) * rough * radius * 0.72;
      const k = (0.63 + h * 0.74 + rand() * 0.17) * 1.22;
      return {
        p: [bend + r * s * xx, h - 0.5, r * s * zz],
        c: [k * (0.87 + 0.17 * h), k, k * (1.13 - 0.19 * h)]
      };
    });
  });
  function add(j, i, cap = false) {
    const {p, c} = rings[j][i % n];
    points.push(...p);
    colors.push(...c);
    if (cap) uv.push(p[0] * 1.25, p[2] * 1.25);
    else uv.push((clipped ? 5 : 3) * i / n, (p[1] + 0.5) * 1.3);
  }
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) {
    if (profile[j][1]) {
      const cap = clipped && j === rings.length - 2;
      add(j, i, cap); add(j + 1, i, cap); add(j, i + 1, cap);
    }
    if (profile[j + 1][1]) { add(j, i + 1); add(j + 1, i); add(j + 1, i + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const normal = g.attributes.normal;
  // The tops of individual bunches catch more skylight than the underside.
  for (let i = 0; i < normal.count; i++) {
    const k = clipped ? 0.15 : 0.82;
    const v = vec(points[3 * i], points[3 * i + 1], points[3 * i + 2]);
    v.multiplyScalar(k).add(new THREE.Vector3().fromBufferAttribute(normal, i));
    v.y += 0.28;
    v.normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

// A shared cutout atlas per leaf shape. Each spray has its own twig and
// individual leaf silhouettes; transparent gaps are real, not green polygons.
function sprayMap(kind) {
  const r=randomAt(kind==='pine'?103:kind==='willow'?153:51,-121);
  return canvasMap(256,256,c=>{
    const point=(x,y,a,d)=>[x+Math.cos(a)*d,y+Math.sin(a)*d];
    const lines=(a,b,w,color)=>{
      c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
    };
    const leaf=(x,y,a,size,width)=>{
      const tint=Math.round(170+r()*85);
      const front=point(x,y,a,size),left=point(x,y,a-Math.PI/2,width),right=point(x,y,a+Math.PI/2,width);
      c.fillStyle='rgb('+tint+','+tint+','+Math.round(tint*.94)+')';
      c.beginPath();c.moveTo(...point(x,y,a+Math.PI,size));
      c.quadraticCurveTo(...left,...front);c.quadraticCurveTo(...right,...point(x,y,a+Math.PI,size));c.fill();
      if(kind!=='pine')lines([x,y],front,.60,'rgba(79,89,46,.34)');
    };
    const mid=kind==='willow'?113:133;
    lines([9,mid+8],[239,mid-7],1.8,'#8f8c6b');
    for(let i=0;i<13;i++){
      const t=i/12,x=29+197*t,y=mid+5-12*t;
      for(const side of [-1,1]){
        const a=kind==='willow' ? side*(.58+.32*r()) : side*(.66+.66*r());
        const reach=(25+72*Math.sin(Math.PI*(.13+.81*t)))*(.71+r()*.44);
        const tip=point(x,y,a,reach);
        lines([x,y],tip,1.05,'#908d68');
        const count=kind==='pine'?14:kind==='willow'?9:8;
        for(let j=0;j<count;j++){
          const frac=(j+.65)/(count+.2);
          const px=x+(tip[0]-x)*frac+(r()-.5)*8,py=y+(tip[1]-y)*frac+(r()-.5)*11;
          if(kind==='pine'){
            for(const n of [-1,1])leaf(px,py,a+n*(.44+r()*.39),8+12*r(),.85+r()*2.05);
          }else{
            const length=kind==='willow'?9+9*r():8+7*r();
            leaf(px,py,a+(j%2?-1:1)*(.6+r()*.4),length,
              kind==='willow'?2.8+r()*2:4.4+r()*5.6);
          }
        }
      }
    }
  });
}
const palette = {
  evergreen: [0x304f35,0x415d32,0x3a532d,0x4a6736],
  broad: [0x567d3d, 0x648340, 0x4e743e, 0x416c45, 0x768b43, 0x527a3a],
  poplar: [0x80a843, 0x6da04d, 0x94ae4a, 0x70a454],
  pine: [0x39785b, 0x3f7850, 0x4b875e, 0x397968],
  willow: [0x739443, 0x7ca24e, 0x85aa52],
  sapling: [0x64835b, 0x798e50, 0x57784e, 0x6c8b50]
};

export function createGarden(scene) {
  const green = new THREE.MeshLambertMaterial({map: leafMap(), vertexColors: true});
  const solid = new THREE.MeshLambertMaterial();
  const glass = new THREE.MeshLambertMaterial({emissive: 0x665b3d});
  const batches = new Map();
  function batch(name, geometry, material = solid) {
    batches.set(name, {geometry, material, matrices: [], colors: []});
  }
  batch('hedge', foliage(16, [[0,0],[.02,.43],[.19,.49],[.84,.49],[.96,.43],[1,0]], .065, 8, true), green);
  const card=new THREE.PlaneGeometry();
  for(const kind of ['broad','pine','willow'])batch('leaf-'+kind,card,
    new THREE.MeshLambertMaterial({map:sprayMap(kind),alphaTest:.27,side:THREE.DoubleSide}));
  const bark=new THREE.MeshLambertMaterial({map:canvasMap(192,384,(c,w,h)=>{
    const r=randomAt(543,297);
    c.fillStyle='#efede7';c.fillRect(0,0,w,h);
    for(let i=0;i<1200;i++){
      const x=r()*w,y=r()*h,t=2+r()*29;
      c.strokeStyle=i%3?'#6e655e48':'#ffffffe0';c.lineWidth=.27+r()*2;
      c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x-1.5,y+t*.65,x+r()*3,y+t);c.stroke();
    }
  })});
  batch('bark', new THREE.CylinderGeometry(.28,.5,1,8,1,true),bark);
  batch('slat', new THREE.BoxGeometry());
  batch('tube', new THREE.CylinderGeometry(.5, .5, 1, 8));
  batch('post', new THREE.CylinderGeometry(.27, .5, 1, 9));
  batch('light', new THREE.SphereGeometry(.5, 10, 5), glass);
  const dummy = new THREE.Object3D();
  function place(name, center, size, tint, rotation = 0) {
    dummy.position.copy(center);
    dummy.scale.copy(size);
    if (typeof rotation === 'number') dummy.quaternion.setFromAxisAngle(Y, rotation);
    else dummy.quaternion.copy(rotation);
    dummy.updateMatrix();
    const target = batches.get(name);
    target.matrices.push(dummy.matrix.clone());
    target.colors.push(new THREE.Color(tint));
  }
  function beam(name, p, q, diameter, tint) {
    const v = q.clone().sub(p);
    const len = v.length();
    if (len < .001) return;
    const middle = p.clone().lerp(q, .5);
    place(name, middle, vec(diameter, len + diameter * .24, diameter), tint,
      new THREE.Quaternion().setFromUnitVectors(Y, v.normalize()));
  }

  function tree(x,z,height=10,kind='broad'){
    const r=randomAt(x,z),h=Math.max(height,.5);
    const colors=palette[kind]||palette.broad, color=new THREE.Color(colors[Math.floor(r()*colors.length)]);
    const wood=new THREE.Color(kind==='poplar'?0x958372:kind==='pine'?0x775747:0x785943).multiplyScalar(.76+r()*.28);
    const phase=TAU*r(), leafStyle=kind==='pine'||kind==='willow'?kind:'broad';
    const point=(a,d,y)=>vec(x+Math.cos(a)*d*h,y*h,z+Math.sin(a)*d*h);
    const stem=(p,q,d,tint=wood)=>beam('bark',p,q,d*h,tint);
    const shift=phase+.47,lean=.021+r()*.038;
    const spine=y=>point(shift,lean*y*y,y);
    const base=vec(x,-.04,z);
    const crownBase=kind==='poplar'?.34:kind==='pine'?.28:kind==='sapling'?.38:.29;
    const trunkWidth=kind==='willow'?.075:kind==='poplar'?.047:kind==='sapling'?.037:.062;
    const fork=spine(crownBase);
    if(h>7&&kind!=='pine'){
      const painted=base.clone().lerp(fork,Math.min(.7,1.12/(fork.y-base.y)));
      stem(base,painted,trunkWidth,0xd8d1bc);
      stem(painted,fork,trunkWidth*.76);
    }else stem(base,fork,trunkWidth);
    stem(fork,spine(.53),trunkWidth*.62);
    stem(spine(.53),spine(.73),trunkWidth*.43);
    stem(spine(.73),spine(.9),trunkWidth*.29);
    stem(spine(.9),spine(.977),trunkWidth*.17);

    function packet(p,a,w,t,brightness,tilt=0,cards=3){
      const name='leaf-'+leafStyle;
      for(let n=0;n<cards;n++){
        const yaw=-a+(n-1)*.60+(r()-.5)*.30;
        const roll=tilt+(r()-.5)*.34;
        const pitch=[.11,1.02,-.81][n]+(r()-.5)*.48;
        const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,yaw,roll,'YXZ'));
        const center=p.clone().add(vec((r()-.5)*h*w*.15,(r()-.5)*h*t*.19,(r()-.5)*h*w*.15));
        place(name,center,vec(w*h*(.89+r()*.23),t*h*(.89+r()*.23),1),
          color.clone().multiplyScalar(brightness*(.88+r()*.26)),q);
      }
    }

    if(kind==='pine'){
      for(let i=0;i<6;i++){
        const y=.35+i*.102,reach=(.245-i*.033)*(.88+r()*.19),count=i<3?5:4;
        for(let j=0;j<count;j++){
          const a=phase+i*1.31+j*TAU/count+(r()-.5)*.28;
          const root=spine(y-.022),knee=point(a,reach*.58,y-.035+r()*.027);
          const end=point(a+.06,reach,y+.039+r()*.02);
          stem(root,knee,.019-i*.0019);stem(knee,end,.008-i*.0008);
          packet(end,a,reach*1.1+.028,.105,.89+i*.053,.12,2);
          if(i<4){
            const branch=point(a-.36,reach*.77,y+.069);
            stem(knee,branch,.0051);
            packet(branch,a-.40,reach*.91+.021,.091,1.0+i*.047,.22,2);
          }
        }
      }
      packet(spine(.946),phase,.12,.112,1.12,.29);
      return;
    }

    if(kind==='willow'){
      for(let i=0;i<7;i++){
        const a=phase+i*TAU/7+(r()-.5)*.37;
        const top=.66+r()*.10, reach=.24+r()*.075;
        const knot=point(a-.14,reach*.48,top-.18),arch=point(a,reach,top);
        const droop=point(a+.14,reach*1.12,top-.18-r()*.065);
        stem(spine(.32+i*.023),knot,.029);stem(knot,arch,.017);stem(arch,droop,.0085);
        packet(arch,a,.23,.17,1.10,.26);
        for(let j=-1;j<=1;j++){
          const u=a+j*.29, end=point(u,reach*(1.025+r()*.22),Math.max(.29,top-.30-r()*.14));
          const origin=point(u,reach*.94,top-.046);
          const bend=origin.clone().lerp(end,.56);
          stem(arch,origin,.005);stem(origin,bend,.004);stem(bend,end,.0029);
          packet(bend,u,.18,.111,1.0-r()*.16,-1.22,2);
          packet(end,u+.11,.166,.095,.96,-1.37,2);
        }
      }
      for(let i=0;i<4;i++)packet(point(phase+i*1.55,.12,.82+i*.022),phase+i*1.55,.25,.176,1.12,.30);
      return;
    }

    const narrow=kind==='poplar', sapling=kind==='sapling', boughs=narrow?9:sapling?6:8;
    for(let i=0;i<boughs;i++){
      const f=i/(boughs-1),a=phase+2.40*i+(r()-.5)*.24;
      const start=crownBase-.019+f*(narrow?.47:.37)+(r()-.5)*.043;
      const reach=(narrow?.116:sapling?.235:.265)*(1-.48*f)*(.85+.3*r());
      const rise=(narrow?.145:.14)+f*.035;
      const knee=point(a-.12,reach*.56,start+rise*.56);
      const tips=[];
      for(const dir of [-1,1]){
        const u=a+dir*(.23+.21*r());
        tips.push([point(u,reach*(.85+.21*r()),start+rise+r()*.07),u]);
      }
      stem(spine(start),knee,narrow?.012:.027*(1-f*.51));
      for(const [end,u] of tips){
        stem(knee,end,narrow?.0068:.010*(1-f*.42));
        const twig=point(u+.22,reach*(1.15+.10*r()),end.y/h+.038+r()*.043);
        stem(end,twig,narrow?.0038:.0055);
        const thick=(narrow?.155:sapling?.282:.293)*(.90+r()*.22)*(1-f*.20);
        packet(end,u,thick,thick*(narrow?1.31:.81),.86+f*.26,.22);
        if(i%2===0)packet(twig,u+.22,thick*.72,thick*.58,1.11,.34,2);
      }
    }
    for(let i=0;i<3;i++){
      const a=phase+i*2.4,top=point(a,narrow?.037:.084,.88+i*.025);
      stem(spine(.80),top,.008);
      packet(top,a,narrow?.127:.226,narrow?.154:.153,1.16,.25);
    }
    if(kind==='evergreen'){
      // Fill the crown around the leader and the shaded lower branches.
      for(let i=0;i<14;i++){
        const a=phase+i*2.4,f=i/14;
        packet(point(a,.164*(1-f*.75),.405+f*.54),a,.33,.285,.72+.43*f,.29);
      }
      packet(spine(.94),phase,.26,.21,1.16);
    }
  }

  function hedge(x, z, w, d, h = 1, tint=0x67923f) {
    const r = randomAt(x, z), nx = Math.ceil(w / 3.5), nz = Math.ceil(d / 3.5);
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      const p = vec(x - w / 2 + (a + .5) * w / nx, h / 2, z - d / 2 + (b + .5) * d / nz);
      const size = vec(w / nx * 1.04, h * (.97 + .06 * r()), d / nz * 1.04);
      place('hedge', p, size, new THREE.Color(tint).multiplyScalar(.89 + .19 * r()));
      if(tint!==0x67923f){
        for(let i=0;i<8;i++){
          const xx=p.x+size.x*((i+.5)/8-.5);
          for(const y of [.35,.86])place('leaf-broad',vec(xx,h*y,p.z+size.z*.48),
            vec(size.x*.32,h*.72,1),new THREE.Color(tint).multiplyScalar(.93+r()*.55),r()-.5);
        }
      }
    }
  }

  function localFrame(x, z, yaw) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return (u, y, v) => vec(x + u * c + v * s, y, z - u * s + v * c);
  }
  function lamp(x, z, rotation = 0) {
    const p = localFrame(x,z,rotation), metal=0xeff0e8;
    place('slat',p(0,.116,0),vec(.414,.23,.414),0x98968b,rotation);
    place('post',p(0,3.31,0),vec(.145,6.42,.145),metal);
    place('tube',p(0,.486,0),vec(.227,.72,.227),metal);
    for(const s of [-1,1]){
      beam('tube',p(0,5.816,0),p(0,6.36,s*.624),.077,metal);
      beam('tube',p(0,6.36,s*.624),p(0,6.681,s*1.341),.072,metal);
      beam('tube',p(0,5.57,0),p(0,6.432,s*.787),.042,metal);
      place('slat',p(0,6.695,s*1.512),vec(.27,.106,.614),0x6b7779,rotation);
      place('light',p(0,6.632,s*1.512),vec(.232,.04,.57),0xfff6dc,rotation);
    }
  }
  function bench(x, z, rotation = 0) {
    const p = localFrame(x, z, rotation), iron = 0x3e4846;
    const wood = [0xb97346, 0xc48755, 0xab663e];
    const box = (u, y, v, w, h, d, tint) =>
      place('slat', p(u, y, v), vec(w, h, d), tint, rotation);
    for (let i = 0; i < 5; i++) box(0, .50, .235 - i * .116, 1.94, .06, .098, wood[i % 3]);
    for (let i = 0; i < 3; i++) box(0, .70 + .136 * i, -.275 - .026 * i, 1.94, .115, .052, wood[i]);
    for (const side of [-.745, .745]) {
      box(side, .42, 0, .083, .10, .60, iron);
      for (const v of [-.205, .205]) box(side, .20, v, .082, .4, .09, iron);
      beam('tube', p(side, .41, -.27), p(side, 1.035, -.391), .063, iron);
      box(side, .19, 0, .063, .059, .45, iron);
    }
  }
  function finish() {
    for (const [name, {geometry, material, matrices, colors}] of batches) {
      if (!matrices.length) continue;
      const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
      mesh.name = 'garden/' + name;
      // The directional map is static. Let perforated sprays imprint
      // mottled shade on roads; omit distant cutouts on touch devices.
      mesh.castShadow = !name.startsWith('leaf-')||!window.matchMedia('(pointer: coarse)').matches;
      mesh.receiveShadow = true;
      matrices.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, colors[i]);
      });
      mesh.computeBoundingSphere();
      mesh.updateMatrix();
      mesh.matrixAutoUpdate = false;
      scene.add(mesh);
      matrices.length = colors.length = 0;
    }
  }
  return {tree, hedge, lamp, bench, finish};
}
