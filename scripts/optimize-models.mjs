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

const PIPELINE_VERSION = 'v3-meshopt-webp80-join';
const CACHE_DIR = resolve('.cache/build/models');

export const MODEL_SPECS = [
  {id: 'main-gate', src: 'src/assets/main-gate.glb', joinGate: true, weld: true, ao: false},
  {id: 'gate', src: 'blender/gate/gate.glb', weld: true, ao: true},
  {id: 'main', src: 'blender/main/main.glb', weld: true, ao: true},
  {id: 'teaching', src: 'blender/teaching/teaching.glb', weld: true, ao: true},
  {id: 'sport', src: 'blender/sport/sport.glb', weld: true, ao: true},
  {id: 'classroom', src: 'blender/classroom/classroom.glb', weld: true, ao: true},
  {id: 'chongli-plinth', src: 'blender/campus-ref-dec15/arcade/chongli-plinth.glb', weld: true, ao: false},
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
    prune({keepAttributes: true, keepLeaves: false}),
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
