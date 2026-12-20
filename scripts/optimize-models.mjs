import {createHash} from 'node:crypto';
import {mkdir, readFile, stat, writeFile} from 'node:fs/promises';
import {dirname, join, resolve} from 'node:path';
import {brotliCompressSync, constants as zlibConstants, gzipSync} from 'node:zlib';
import {Logger, NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup, join as joinMeshes, meshopt, prune, quantize, textureCompress, weld} from '@gltf-transform/functions';
import {MeshoptEncoder} from 'meshoptimizer';
import sharp from 'sharp';
import {lightMesh} from '../blender/assembly/ambient.mjs';
import {athleticsShiftX} from '../src/field-access.js';

const PIPELINE_VERSION = 'v4-pretransform-meshopt-webp80';
const CACHE_DIR = resolve('.cache/build/models');

export const MODEL_SPECS = [
  {id: 'main-gate', src: 'src/assets/main-gate.glb', joinGate: true, weld: true, ao: false},
  {id: 'gate', src: 'blender/gate/gate.glb', weld: true, ao: true},
  {id: 'main', src: 'blender/main/main.glb', weld: true, ao: true},
  {id: 'teaching', src: 'blender/teaching/teaching.glb', weld: true, ao: true},
  {id: 'sport', src: 'blender/sport/sport.glb', weld: true, ao: true},
  {id: 'classroom', src: 'blender/classroom/classroom.glb', weld: true, ao: true},
  {id: 'chongli-plinth', src: 'blender/campus-ref-dec15/arcade/chongli-plinth.glb', weld: true, ao: false},
  {id: 'class-wings', src: 'blender/classroom-wings/classroom-wings.glb', weld: true, ao: false},
  {id: 'exterior-windows', src: 'blender/exterior-windows/exterior-windows.glb', weld: true, ao: false},
  {id: 'fictional-passage', src: 'blender/fictional-passage/fictional-court-passage.glb', weld: true, ao: false},
  {id: 'tanwei', src: 'blender/site-revisions/tanwei.glb', weld: true, ao: false},
  {id: 'plaza-ginkgo', src: 'blender/campus-exterior-native/plaza-ginkgo.glb', weld: true, ao: false},
  {id: 'tree-surround', src: 'blender/campus-exterior-native/tree-surround.glb', weld: true, ao: false},
  {id: 'landscape-bench', src: 'blender/exterior-polish/landscape-bench.glb', weld: true, ao: false},
  {id: 'landscape-drain', src: 'blender/exterior-polish/landscape-drain.glb', weld: true, ao: false},
  {id: 'red-wall-pa', src: 'blender/campus-radio/red-wall-pa.glb', weld: true, ao: false},
  {id: 'facade-study', src: 'blender/exterior-facade-study/facade-study-runtime.glb', weld: true, ao: false},
  {id: 'fp-right-arm', src: 'src/assets/first-person-right-arm.glb', weld: false, ao: false, keepLeaves: true},
  {id: 'campus-pa-horn', src: 'src/assets/campus-pa-horn.glb', weld: false, ao: false, keepLeaves: true},
  {id: 'skydive-display', src: 'output/Skydive/claw-display.glb', weld: false, ao: false, keepLeaves: true},
  {id: 'tafi-v7', src: 'src/assets/tafi/tafi-v7.glb', weld: false, ao: false, skinned: true},
];

export function shortHash(buf) {
  return createHash('sha256').update(buf).digest('hex').slice(0, 10);
}

export function compressBuffer(buf) {
  const gz = gzipSync(buf, {level: 9});
  const br = brotliCompressSync(buf, {
    params: {
      [zlibConstants.BROTLI_PARAM_QUALITY]: 9,
      [zlibConstants.BROTLI_PARAM_SIZE_HINT]: buf.length,
    },
  });
  return {gz, br};
}

async function fileIfExists(path) {
  try {
    return await readFile(path);
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
}

// Build-time world-space geometry surgery (runs on raw Blender glTF BEFORE weld/quantize/meshopt
// so exact triangle counts and world coordinates match main's specs with zero runtime cost).
function retireBakedBinDoc(doc, id) {
  const specs = {
    teaching: {
      box: [-53.83, 0.45, -90.94, -53.13, 1.53, -90.24],
      materials: {'16 Plinth': 88, '08 Skirt': 236, '23 Safety': 56, '33 Waste': 147, '34 Waste': 52},
    },
    sport: {
      box: [-169.505, 0.026, -222.269, -168.815, 1.10, -221.611],
      materials: {'XY_Sport_Gym': 28, 'XY_Sport_GymEdge': 28, 'XY_Sport_GymShade': 116, 'XY_Sport_Night': 88, 'XY_Sport_Slate': 56},
    },
  };
  const spec = specs[id];
  if (!spec) return false;
  const [x0, y0, z0, x1, y1, z1] = spec.box;
  const tally = {};
  const pending = [];
  const p = [0, 0, 0];
  const inside = (pos, j) => {
    pos.getElement(j, p);
    return p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1 && p[2] >= z0 && p[2] <= z1;
  };
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const matName = prim.getMaterial()?.getName() || '';
      const key = id === 'sport'
        ? (Object.hasOwn(spec.materials, matName) ? matName : null)
        : Object.keys(spec.materials).find(k => matName.includes(k));
      const pos = prim.getAttribute('POSITION');
      const idx = prim.getIndices();
      if (!key || !pos || !idx) continue;
      const arr = idx.getArray();
      const keep = [];
      let retired = 0;
      for (let i = 0; i < arr.length; i += 3) {
        const a = arr[i], b = arr[i + 1], c = arr[i + 2];
        if (inside(pos, a) && inside(pos, b) && inside(pos, c)) retired++;
        else keep.push(a, b, c);
      }
      if (retired) {
        pending.push([idx, keep]);
        tally[key] = (tally[key] || 0) + retired;
      }
    }
  }
  if (Object.entries(spec.materials).some(([k, n]) => tally[k] !== n)) {
    throw new Error(`${id}.glb: baked bin triangle count mismatch: ${JSON.stringify(tally)}`);
  }
  for (const [idx, keep] of pending) {
    const Ctor = idx.getArray().constructor;
    idx.setArray(new Ctor(keep));
  }
  return true;
}

function removeOldChongxinPaintDoc(doc) {
  const expected = new Map([['04 Belt', 4], ['24 Accent', 86], ['30 Glass', 84], ['10 Steel', 8], ['25 Leaves', 16], ['26 Accent', 20]]);
  const cuts = [];
  const totals = new Map();
  let hasBody = false;
  const p = [0, 0, 0];
  const inOldPaint = (pos, j) => {
    pos.getElement(j, p);
    return -53.984 < p[0] && p[0] < -53.974 && 3.85 < p[1] && p[1] < 13.1 && -103.01 < p[2] && p[2] < -93.39;
  };
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const matName = prim.getMaterial()?.getName() || '';
      const pos = prim.getAttribute('POSITION');
      const idx = prim.getIndices();
      if (!pos || !idx) continue;
      if (matName.startsWith('01 Brick') && pos.getCount() > 6000) hasBody = true;
      const id = [...expected.keys()].find(k => matName.startsWith(k));
      if (!id) continue;
      const arr = idx.getArray();
      const keep = [];
      for (let t = 0; t < arr.length; t += 3) {
        const a = arr[t], b = arr[t + 1], c = arr[t + 2];
        if (!(inOldPaint(pos, a) && inOldPaint(pos, b) && inOldPaint(pos, c))) keep.push(a, b, c);
      }
      const removed = (arr.length - keep.length) / 3;
      if (removed) {
        cuts.push([idx, keep]);
        totals.set(id, (totals.get(id) || 0) + removed);
      }
    }
  }
  if (!hasBody || [...expected].some(([k, n]) => totals.get(k) !== n)) {
    throw new Error(`teaching.glb: Chongxin old paint triangle mismatch: ${JSON.stringify([...totals])}`);
  }
  for (const [idx, keep] of cuts) {
    const Ctor = idx.getArray().constructor;
    idx.setArray(new Ctor(keep));
  }
  return [...totals.values()].reduce((n, k) => n + k, 0);
}

function retireStaticLeafDetailsDoc(doc) {
  const pA = [0, 0, 0], pB = [0, 0, 0], pC = [0, 0, 0];
  let removedTotal = 0;
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    const name = node.getName() || mesh?.getName() || '';
    if (!mesh || !/^Class19_(07|14|18|19|32|33)/.test(name)) continue;
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      const idx = prim.getIndices();
      if (!pos || !idx) continue;
      const arr = idx.getArray();
      const kept = [];
      for (let i = 0; i < arr.length; i += 3) {
        const a = arr[i], b = arr[i + 1], c = arr[i + 2];
        pos.getElement(a, pA); pos.getElement(b, pB); pos.getElement(c, pC);
        const x = (pA[0] + pB[0] + pC[0]) / 3;
        const y = (pA[1] + pB[1] + pC[1]) / 3;
        const z = (pA[2] + pB[2] + pC[2]) / 3;
        if (z > -93.035 && z < -92.15 && y > 0.15 && y < 2.53 && [72.59, 74.31, 81.69, 83.41].some(v => Math.abs(v - x) < 0.22)) {
          removedTotal++;
          continue;
        }
        kept.push(a, b, c);
      }
      if (kept.length !== arr.length) {
        const Ctor = arr.constructor;
        idx.setArray(new Ctor(kept));
      }
    }
  }
  return removedTotal;
}

function shiftAthleticsDoc(doc, dx) {
  const ATHLETICS_DIVIDE = -192;
  const limit = -154 - 0.04;
  const localLimit = limit - dx;
  const sum = {athletics: 0, fixed: 0, cut: 0, clipped: 0};
  const p = [0, 0, 0];

  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      const idx = prim.getIndices();
      if (!pos || !idx) throw new Error('sport.glb: missing position or index');
      const arr = idx.getArray();
      const px = i => { pos.getElement(i, p); return p[0]; };
      const pz = i => { pos.getElement(i, p); return p[2]; };
      const indices = [];
      const splits = [];
      const clippedEdges = new Map();
      const changes = {athletics: 0, fixed: 0, cut: 0, clipped: 0};
      const append = (a, b) => {
        const key = a < b ? `${a}:${b}` : `${b}:${a}`;
        if (clippedEdges.has(key)) return clippedEdges.get(key);
        const t = (localLimit - px(a)) / (px(b) - px(a));
        if (t <= 1e-6) return a;
        if (t >= 1 - 1e-6) return b;
        const ni = pos.getCount() + splits.length;
        splits.push([a, b, t]);
        clippedEdges.set(key, ni);
        return ni;
      };
      for (let i = 0; i < arr.length; i += 3) {
        const a = arr[i], b = arr[i + 1], c = arr[i + 2];
        const A = pz(a) > ATHLETICS_DIVIDE, B = pz(b) > ATHLETICS_DIVIDE, C = pz(c) > ATHLETICS_DIVIDE;
        if (!A && !B && !C) { indices.push(a, b, c); changes.fixed++; continue; }
        if (!(A && B && C)) throw new Error('sport.glb: geometry crosses unverified venue split');
        changes.athletics++;
        if (px(a) <= localLimit && px(b) <= localLimit && px(c) <= localLimit) {
          indices.push(a, b, c);
          continue;
        }
        const cz = (pz(a) + pz(b) + pz(c)) / 3;
        if (Math.abs(cz + 121) > 6.5 && Math.abs(cz + 38) > 6.5) {
          throw new Error('sport.glb: clipping outside the two verified access aprons');
        }
        if (px(a) > localLimit && px(b) > localLimit && px(c) > localLimit) {
          changes.cut++;
          continue;
        }
        changes.clipped++;
        const v = [a, b, c], out = [];
        for (let j = 0; j < 3; j++) {
          const va = v[(j + 2) % 3], vb = v[j];
          const ain = px(va) <= localLimit, bin = px(vb) <= localLimit;
          if (ain !== bin) out.push(append(va, vb));
          if (bin) out.push(vb);
        }
        for (let j = 1; j < out.length - 1; j++) {
          const ia = out[0], ib = out[j], ic = out[j + 1];
          if (ia !== ib && ib !== ic && ic !== ia) indices.push(ia, ib, ic);
        }
      }
      for (const k of Object.keys(sum)) sum[k] += changes[k];
      if (!changes.athletics) continue;

      if (!changes.cut && !changes.clipped) {
        const newPos = pos.clone();
        for (let i = 0; i < newPos.getCount(); i++) {
          newPos.getElement(i, p);
          if (p[2] > ATHLETICS_DIVIDE) { p[0] += dx; newPos.setElement(i, p); }
        }
        prim.setAttribute('POSITION', newPos);
        continue;
      }

      // Rebuild attributes with interpolated split vertices and shifted X
      for (const semantic of prim.listSemantics()) {
        const attr = prim.getAttribute(semantic);
        const itemSize = attr.getElementSize();
        const oldCount = attr.getCount();
        const newCount = oldCount + splits.length;
        const srcArr = attr.getArray();
        const newArr = new srcArr.constructor(newCount * itemSize);
        newArr.set(srcArr);
        const nextAttr = attr.clone();
        nextAttr.setArray(newArr);
        const va = new Array(itemSize), vb = new Array(itemSize), vr = new Array(itemSize);
        for (let j = 0; j < splits.length; j++) {
          const [a, b, t] = splits[j];
          attr.getElement(a, va);
          attr.getElement(b, vb);
          for (let c = 0; c < itemSize; c++) vr[c] = va[c] + (vb[c] - va[c]) * t;
          nextAttr.setElement(oldCount + j, vr);
        }
        if (semantic === 'POSITION') {
          for (let i = 0; i < newCount; i++) {
            nextAttr.getElement(i, p);
            if (p[2] > ATHLETICS_DIVIDE) {
              p[0] = Math.min(p[0], localLimit) + dx;
              nextAttr.setElement(i, p);
            }
          }
        }
        prim.setAttribute(semantic, nextAttr);
      }
      const nextIdx = idx.clone();
      const IdxCtor = (pos.getCount() + splits.length > 65535) ? Uint32Array : Uint16Array;
      nextIdx.setArray(new IdxCtor(indices));
      prim.setIndices(nextIdx);
    }
  }
  if (!sum.athletics || !sum.fixed || !sum.cut || !sum.clipped) {
    throw new Error(`sport.glb: verified athletics/court/apron cohorts missing: ${JSON.stringify(sum)}`);
  }
  return sum;
}

async function optimizeSingle(spec, io) {
  const srcPath = resolve(spec.src);
  const raw = spec.ao ? await lightMesh(srcPath) : await readFile(srcPath);
  const inputHash = createHash('sha256')
    .update(PIPELINE_VERSION)
    .update(JSON.stringify(spec))
    .update(raw)
    .digest('hex')
    .slice(0, 16);

  const cacheGlb = join(CACHE_DIR, `${spec.id}-${inputHash}.glb`);
  const cacheGz = `${cacheGlb}.gz`;
  const cacheBr = `${cacheGlb}.br`;

  const cached = await fileIfExists(cacheGlb);
  if (cached) {
    const gz = (await fileIfExists(cacheGz)) ?? compressBuffer(cached).gz;
    const br = (await fileIfExists(cacheBr)) ?? compressBuffer(cached).br;
    return {id: spec.id, glb: cached, gz, br, rawBytes: raw.length, cached: true};
  }

  const doc = await io.readBinary(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength));
  const sceneNode = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  const extras = {...(sceneNode?.getExtras() || {})};
  if (spec.id === 'teaching') {
    if (retireBakedBinDoc(doc, 'teaching')) extras.interactiveBinRetired = true;
    extras.chongxinOldPaintRemoved = removeOldChongxinPaintDoc(doc);
    extras.preTransformed = true;
  } else if (spec.id === 'sport') {
    if (retireBakedBinDoc(doc, 'sport')) extras.interactiveBinRetired = true;
    extras.athleticsShifted = shiftAthleticsDoc(doc, athleticsShiftX);
    extras.preTransformed = true;
  } else if (spec.id === 'classroom') {
    extras.staticLeafRetired = retireStaticLeafDetailsDoc(doc);
    extras.preTransformed = true;
  }
  if (sceneNode && Object.keys(extras).length) sceneNode.setExtras(extras);

  const transforms = [];
  if (spec.joinGate) {
    // Merge 25 meshes / 95 primitives down by shared material while preserving
    // the AR_MainGate_NameFront_LOD0 anchor node checked at runtime.
    transforms.push(
      dedup(),
      joinMeshes({
        keepNamed: false,
        keepMeshes: false,
        keepSolid: false,
      }),
    );
  } else {
    transforms.push(dedup());
  }

  if (spec.weld) {
    transforms.push(weld({tolerance: 1e-4}));
  }

  // Convert embedded PNG/JPEG textures to compact WebP (EXT_texture_webp),
  // capping oversized textures at 1024px to stay fast on 1 Mbps links.
  if (doc.getRoot().listTextures().length > 0) {
    transforms.push(
      textureCompress({
        encoder: sharp,
        targetFormat: 'webp',
        resize: [1024, 1024],
        quality: 80,
      }),
    );
  }

  // Quantize + Meshopt compress geometry while preserving skinning, morphs & vertex colors.
  transforms.push(
    prune({keepAttributes: true, keepLeaves: Boolean(spec.keepLeaves)}),
    quantize({
      quantizePosition: 14,
      quantizeNormal: 10,
      quantizeTexcoord: 12,
      quantizeColor: 8,
      quantizeWeight: 8,
      quantizeGeneric: 12,
    }),
    meshopt({encoder: MeshoptEncoder, level: 'medium'}),
  );

  await doc.transform(...transforms);

  // Restore required marker node name on main-gate if join collapsed it.
  if (spec.joinGate) {
    const hasMarker = doc.getRoot().listNodes().some(n => n.getName() === 'AR_MainGate_NameFront_LOD0');
    if (!hasMarker) {
      const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
      const marker = doc.createNode('AR_MainGate_NameFront_LOD0');
      scene.addChild(marker);
    }
  }

  const outBytes = Buffer.from(await io.writeBinary(doc));
  const {gz, br} = compressBuffer(outBytes);

  await mkdir(CACHE_DIR, {recursive: true});
  await Promise.all([
    writeFile(cacheGlb, outBytes),
    writeFile(cacheGz, gz),
    writeFile(cacheBr, br),
  ]);

  return {id: spec.id, glb: outBytes, gz, br, rawBytes: raw.length, cached: false};
}

export async function buildModels(distAssetsDir) {
  await MeshoptEncoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({'meshopt.encoder': MeshoptEncoder})
    .setLogger(new Logger(Logger.Verbosity.ERROR));
  const modelsDir = join(distAssetsDir, 'models');
  await mkdir(modelsDir, {recursive: true});

  const manifest = {};
  const sizes = {};
  const stats = [];
  for (const spec of MODEL_SPECS) {
    const res = await optimizeSingle(spec, io);
    const hash = shortHash(res.glb);
    const fileName = `${spec.id}-${hash}.glb`;
    const outPath = join(modelsDir, fileName);
    await Promise.all([
      writeFile(outPath, res.glb),
      writeFile(`${outPath}.gz`, res.gz),
      writeFile(`${outPath}.br`, res.br),
    ]);
    manifest[spec.id] = `assets/models/${fileName}`;
    sizes[spec.id] = res.glb.length;
    stats.push({
      id: spec.id,
      rawKB: Math.round(res.rawBytes / 1024),
      glbKB: Math.round(res.glb.length / 1024),
      gzKB: Math.round(res.gz.length / 1024),
      brKB: Math.round(res.br.length / 1024),
      cached: res.cached,
    });
  }
  return {manifest, sizes, stats};
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/')}`) {
  const {stats} = await buildModels(resolve('dist/assets'));
  console.table(stats);
}
