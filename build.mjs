import {build} from 'esbuild';
import {mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {basename, join, relative, resolve} from 'node:path';
import {buildModels, compressBuffer, shortHash} from './scripts/optimize-models.mjs';
import {buildTextures} from './scripts/bake-textures.mjs';

const DIST_DIR = resolve('dist');
const ASSETS_DIR = join(DIST_DIR, 'assets');
// Optional CDN/OSS prefix for static assets (e.g. ASSET_BASE_URL=https://cdn.xyyg.online/)
const ASSET_BASE = (process.env.ASSET_BASE_URL || '').trim().replace(/\/+$/, '');
const withBase = rel => (ASSET_BASE ? `${ASSET_BASE}/${rel}` : rel);

const t0 = performance.now();
await rm(DIST_DIR, {recursive: true, force: true});
await mkdir(ASSETS_DIR, {recursive: true});

const [
  {manifest: modelsManifest, sizes: modelSizes, stats: modelStats},
  {manifest: texturesManifest, stats: textureStats},
] = await Promise.all([buildModels(ASSETS_DIR), buildTextures(ASSETS_DIR)]);

const prefixedModels = Object.fromEntries(Object.entries(modelsManifest).map(([k, v]) => [k, withBase(v)]));
const prefixedTextures = Object.fromEntries(Object.entries(texturesManifest).map(([k, v]) => [k, withBase(v)]));

const manifestPlugin = {
  name: 'asset-manifest',
  setup(builder) {
    builder.onResolve({filter: /asset-manifest\.js$/}, () => ({
      path: 'asset-manifest',
      namespace: 'xyyg-manifest',
    }));
    builder.onLoad({filter: /.*/, namespace: 'xyyg-manifest'}, () => ({
      contents:
        `export const MODELS=${JSON.stringify(prefixedModels)};` +
        `export const MODEL_SIZES=${JSON.stringify(modelSizes)};` +
        `export const TEXTURES=${JSON.stringify(prefixedTextures)};`,
      loader: 'js',
    }));
  },
};

// Public web builds never embed local-only private avatars or classroom NPCs.
const virtualStubsPlugin = {
  name: 'virtual-local-stubs',
  setup(builder) {
    builder.onResolve({filter: /^virtual:(naiwa-local-avatar|class19-private-npc)$/}, args => ({
      path: args.path,
      namespace: 'xyyg-virtual-stub',
    }));
    builder.onLoad({filter: /.*/, namespace: 'xyyg-virtual-stub'}, () => ({
      contents: 'export default null;',
      loader: 'js',
    }));
  },
};

const [jsResult, cssResult] = await Promise.all([
  build({
    entryPoints: ['src/main.js'],
    plugins: [manifestPlugin, virtualStubsPlugin],
    bundle: true,
    minify: true,
    splitting: true,
    format: 'esm',
    target: ['es2020'],
    outdir: ASSETS_DIR,
    entryNames: '[name]-[hash]',
    chunkNames: 'chunks/[name]-[hash]',
    metafile: true,
    legalComments: 'none',
  }),
  build({
    entryPoints: ['src/style.css'],
    bundle: true,
    minify: true,
    write: false,
    target: ['es2020'],
  }),
]);

const cssBytes = Buffer.from(cssResult.outputFiles[0].contents);
const cssFile = `style-${shortHash(cssBytes)}.css`;
const cssPath = join(ASSETS_DIR, cssFile);
const cssComp = compressBuffer(cssBytes);
await Promise.all([
  writeFile(cssPath, cssBytes),
  writeFile(`${cssPath}.gz`, cssComp.gz),
  writeFile(`${cssPath}.br`, cssComp.br),
]);

// Pre-compress emitted JS entry & chunks (.gz and .br)
const jsFiles = Object.keys(jsResult.metafile.outputs).filter(p => p.endsWith('.js'));
let entryJsRel = '';
let firstJsGz = 0, firstJsBr = 0;
await Promise.all(jsFiles.map(async relOut => {
  const full = resolve(relOut);
  const relFromDist = relative(DIST_DIR, full).replace(/\\/g, '/');
  const outInfo = jsResult.metafile.outputs[relOut];
  if (outInfo.entryPoint && outInfo.entryPoint.endsWith('src/main.js')) entryJsRel = relFromDist;
  const buf = await readFile(full);
  const {gz, br} = compressBuffer(buf);
  await Promise.all([writeFile(`${full}.gz`, gz), writeFile(`${full}.br`, br)]);
  if (!basename(full).startsWith('tafi-player-')) {
    firstJsGz += gz.length;
    firstJsBr += br.length;
  }
}));

if (!entryJsRel) throw new Error('Failed to locate main entry JS output');

const license = '<!--\n' + (await readFile('node_modules/three/LICENSE', 'utf8')) + '\n-->';
const htmlText = (await readFile('src/shell.html', 'utf8'))
  .replace('/*css*/', () => withBase(`assets/${cssFile}`))
  .replace('/*app*/', () => withBase(entryJsRel))
  .replace('<!--license-->', () => license);
const htmlBuf = Buffer.from(htmlText, 'utf8');
const htmlComp = compressBuffer(htmlBuf);
await Promise.all([
  writeFile(join(DIST_DIR, 'index.html'), htmlBuf),
  writeFile(join(DIST_DIR, 'index.html.gz'), htmlComp.gz),
  writeFile(join(DIST_DIR, 'index.html.br'), htmlComp.br),
]);

const blockingIds = new Set(['chongli-plinth', 'fictional-passage', 'class-wings', 'plaza-ginkgo', 'tree-surround', 'landscape-bench', 'landscape-drain', 'fp-right-arm', 'campus-pa-horn', 'red-wall-pa']);
const blockingModelGz = modelStats
  .filter(s => blockingIds.has(s.id))
  .reduce((sum, s) => sum + s.gzKB, 0);
const smallMapKB = textureStats.find(s => s.key === 'map-small')?.webpKB ?? 0;
const outdoorModelGz = modelStats
  .filter(s => !blockingIds.has(s.id) && s.id !== 'classroom' && s.id !== 'tafi-v7' && s.id !== 'facade-study')
  .reduce((sum, s) => sum + s.gzKB, 0);
const outdoorTexKB = textureStats
  .filter(s => !s.key.startsWith('floor-') && s.key !== 'map-large' && s.key !== 'map-small')
  .reduce((sum, s) => sum + s.webpKB, 0);
const firstFrameGz = Math.round((htmlComp.gz.length + cssComp.gz.length + firstJsGz) / 1024) + blockingModelGz + smallMapKB;
const firstFrameBr = Math.round((htmlComp.br.length + cssComp.br.length + firstJsBr) / 1024) + blockingModelGz + smallMapKB;

const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
console.log(
  `Built dist/ in ${elapsed}s | First-frame blocking: ${firstFrameGz} KiB gz (${firstFrameBr} KiB br)` +
  ` | Background stream: ${outdoorModelGz} KiB models (gz) + ${outdoorTexKB} KiB textures (webp)`,
);
console.table(modelStats);
console.table(textureStats);

if (process.argv.includes('--serve')) await import('./serve.mjs');
