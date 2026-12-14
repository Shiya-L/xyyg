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

const palette = {
  broad: [0x659744, 0x84a347, 0x699f53, 0x50915a, 0x8da949, 0x5f9144],
  poplar: [0x80a843, 0x6da04d, 0x94ae4a, 0x70a454],
  pine: [0x39785b, 0x3f7850, 0x4b875e, 0x397968],
  willow: [0x91b64c, 0x83ac57, 0x9abc59]
};

export function createGarden(scene) {
  const green = new THREE.MeshLambertMaterial({map: leafMap(), vertexColors: true});
  const solid = new THREE.MeshLambertMaterial();
  const glass = new THREE.MeshLambertMaterial({emissive: 0x665b3d});
  const batches = new Map();
  function batch(name, geometry, material = solid) {
    batches.set(name, {geometry, material, matrices: [], colors: []});
  }
  batch('crown', foliage(7, [[0,0],[.21,.38],[.49,.5],[.82,.39],[1,0]], .47, 3), green);
  batch('bud', foliage(5, [[0,0],[.34,.48],[.73,.4],[1,0]], .53, 5), green);
  batch('pine', foliage(12, [[0,0],[.16,.49],[.43,.36],[1,0]], .51, 11), green);
  batch('frond', foliage(3, [[0,0,.11],[.36,.26,.08],[.77,.5,0],[1,0,-.54]], .35, 9), green);
  batch('hedge', foliage(16, [[0,0],[.02,.43],[.19,.49],[.84,.49],[.96,.43],[1,0]], .065, 8, true), green);
  batch('bark', new THREE.CylinderGeometry(.29, .5, 1, 5, 1, true));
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

  function tree(x, z, height = 10, kind = 'broad') {
    const r = randomAt(x, z), h = Math.max(height, .5);
    const colors = palette[kind] || palette.broad;
    const color = new THREE.Color(colors[Math.floor(r() * colors.length)]);
    const shade = (k) => color.clone().multiplyScalar(k * (.86 + r() * .28));
    const wood = new THREE.Color(kind === 'poplar' ? 0x907e62 : 0x75523d).multiplyScalar(.69 + r() * .41);
    const base = vec(x, -.04, z), phase = TAU * r();
    const floor = Math.min(h * .55, Math.max(2.45, h * .29));
    const span = h - floor;
    const point = (a, d, y) => vec(x + Math.cos(a) * d, y, z + Math.sin(a) * d);
    const node = point(phase, h * .022, floor * .83);
    const stem = (p, q, d) => beam('bark', p, q, d * h, wood);
    const clump = (p, width, tall, k, name = 'crown') =>
      place(name, p, vec(width, tall, width * (.75 + .31 * r())), shade(k), TAU * r());
    if (kind === 'pine') {
      stem(base, point(phase, 0, h * .94), .038);
      for (let i = 0; i < 7; i++) {
        const y = floor + span * i * .128;
        const depth = Math.min(span * .43, h - y);
        const width = h * (.445 - i * .05) * (.93 + .14 * r());
        clump(vec(x, y + depth / 2, z), width, depth, .77 + i * .068, 'pine');
      }
      return;
    }
    if (kind === 'poplar') {
      stem(base, point(phase, h * .012, h * .89), .037);
      for (let i = 0; i < 7; i++) {
        const a = phase + 2.4 * i, t = i / 6;
        const p = point(a, h * (.083 - .047 * t), floor + span * (.24 + t * .48));
        stem(point(phase, .006 * h, p.y - span * .27), p, .012);
        clump(p, h * (.16 + r() * .065), span * (.38 + .12 * r()), .79 + .32 * t);
      }
      clump(point(phase, h * .018, h - span * .155), h * .155, span * .31, 1.18);
      return;
    }
    stem(base, node, kind === 'willow' ? .064 : .053);
    const fork = point(phase + 1.3, h * .041, floor + span * .25);
    stem(node, fork, .036);
    if (kind === 'willow') {
      clump(point(phase, h * .034, h - span * .24), h * .48, span * .48, 1.12);
      for (let i = 0; i < 6; i++) {
        const a = phase + TAU * i / 6;
        const p = point(a, h * (.18 + .055 * r()), floor + span * (.53 + .17 * r()));
        stem(i % 2 ? node : fork, p, .022);
        clump(p, h * .33, span * .45, .88);
        for (let j = -1; j <= 1; j++) {
          const angle = a + j * .335;
          const y0 = floor + span * r() * .31;
          const y1 = p.y + .04 * h;
          const mid = point(angle, (.27 + r() * .065) * h, (y0 + y1) * .5);
          place('frond', mid, vec(h * .155, y1 - y0, h * .18), shade(.88 + r() * .3), -angle);
        }
      }
      return;
    }
    const spread = h * (.86 + .22 * r());
    clump(point(phase, .034 * h, h - span * .285), spread * .5, span * .57, 1.15);
    for (let i = 0; i < 6; i++) {
      const a = phase + i * TAU / 6 + .36 * r();
      const y = floor + span * (.31 + i * .062 + r() * .095);
      const p = point(a, spread * (.165 + r() * .083), y);
      const root = i < 3 ? node : fork;
      stem(root, p, .019 + r() * .009);
      clump(p, spread * (.315 + .12 * r()), span * (.41 + .19 * r()), .79 + i * .055);
      const j = a + .41;
      const end = point(j, spread * (.245 + r() * .054), y + span * (r() - .45) * .28);
      if (i % 2 === 0) stem(p.clone().lerp(root, .41), end, .013);
      clump(end, spread * .22, span * (.235 + r() * .18), .84 + i * .065, 'bud');
    }
  }

  function hedge(x, z, w, d, h = 1) {
    const r = randomAt(x, z), nx = Math.ceil(w / 3.5), nz = Math.ceil(d / 3.5);
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      const p = vec(x - w / 2 + (a + .5) * w / nx, h / 2, z - d / 2 + (b + .5) * d / nz);
      const size = vec(w / nx * 1.04, h * (.97 + .06 * r()), d / nz * 1.04);
      place('hedge', p, size, new THREE.Color(0x67923f).multiplyScalar(.89 + .19 * r()));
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
      mesh.castShadow = mesh.receiveShadow = true;
      matrices.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, colors[i]);
      });
      scene.add(mesh);
      matrices.length = colors.length = 0;
    }
  }
  return {tree, hedge, lamp, bench, finish};
}
