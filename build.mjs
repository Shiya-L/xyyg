import {build} from 'esbuild';
import {mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {basename, join, relative, resolve} from 'node:path';
import {buildModels, compressBuffer, shortHash} from './scripts/optimize-models.mjs';
import {buildTextures} from './scripts/bake-textures.mjs';

const DIST_DIR = resolve('dist');
const ASSETS_DIR = join(DIST_DIR, 'assets');

const t0 = performance.now();
await rm(DIST_DIR, {recursive: true, force: true});
await mkdir(ASSETS_DIR, {recursive: true});

const [{manifest: modelsManifest, stats: modelStats}, {manifest: texturesManifest, stats: textureStats}] =
  await Promise.all([buildModels(ASSETS_DIR), buildTextures(ASSETS_DIR)]);

const manifestPlugin = {
  name: 'asset-manifest',
  setup(builder) {
    builder.onResolve({filter: /asset-manifest\.js$/}, () => ({
      path: 'asset-manifest',
      namespace: 'xyyg-manifest',
    }));
    builder.onLoad({filter: /.*/, namespace: 'xyyg-manifest'}, () => ({
      contents: `export const MODELS=${JSON.stringify(modelsManifest)};export const TEXTURES=${JSON.stringify(texturesManifest)};`,
      loader: 'js',
    }));
  },
};

const [jsResult, cssResult] = await Promise.all([
  build({
    entryPoints: ['src/main.js'],
    plugins: [manifestPlugin],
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
let totalJsRaw = 0, totalJsGz = 0, totalJsBr = 0;
let firstJsBr = 0;
await Promise.all(jsFiles.map(async relOut => {
  const full = resolve(relOut);
  const relFromDist = relative(DIST_DIR, full).replace(/\\/g, '/');
  const outInfo = jsResult.metafile.outputs[relOut];
  if (outInfo.entryPoint && outInfo.entryPoint.endsWith('src/main.js')) entryJsRel = relFromDist;
  const buf = await readFile(full);
  const {gz, br} = compressBuffer(buf);
  await Promise.all([writeFile(`${full}.gz`, gz), writeFile(`${full}.br`, br)]);
  totalJsRaw += buf.length;
  totalJsGz += gz.length;
  totalJsBr += br.length;
  if (!basename(full).startsWith('tafi-player-')) firstJsBr += br.length;
}));

if (!entryJsRel) throw new Error('Failed to locate main entry JS output');

const license = '<!--\n' + (await readFile('node_modules/three/LICENSE', 'utf8')) + '\n-->';
const htmlText = (await readFile('src/shell.html', 'utf8'))
  .replace('/*css*/', () => `assets/${cssFile}`)
  .replace('/*app*/', () => entryJsRel)
  .replace('<!--license-->', () => license);
const htmlBuf = Buffer.from(htmlText, 'utf8');
const htmlComp = compressBuffer(htmlBuf);
await Promise.all([
  writeFile(join(DIST_DIR, 'index.html'), htmlBuf),
  writeFile(join(DIST_DIR, 'index.html.gz'), htmlComp.gz),
  writeFile(join(DIST_DIR, 'index.html.br'), htmlComp.br),
]);

const p0ModelBr = modelStats
  .filter(s => s.id !== 'classroom' && s.id !== 'tafi-v7')
  .reduce((sum, s) => sum + s.brKB, 0);
const allModelBr = modelStats.reduce((sum, s) => sum + s.brKB, 0);
const p0TexKB = textureStats
  .filter(s => s.key !== 'floor-class19-legacy')
  .reduce((sum, s) => sum + s.webpKB, 0);

const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
console.log(
  `Built dist/ in ${elapsed}s | index.html ${(htmlBuf.length / 1024).toFixed(1)} KiB` +
  ` | JS ${(totalJsBr / 1024).toFixed(0)} KiB br (${jsFiles.length} chunks)` +
  ` | Models P0 ${p0ModelBr} KiB / All ${allModelBr} KiB br` +
  ` | Baked textures ${p0TexKB} KiB webp` +
  ` | Est. P0 transfer ${(p0ModelBr + p0TexKB + (htmlComp.br.length + cssComp.br.length + firstJsBr) / 1024).toFixed(0)} KiB`,
);

if (process.argv.includes('--serve')) await import('./serve.mjs');
