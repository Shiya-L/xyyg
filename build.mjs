import {build} from 'esbuild';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {lightMesh} from './blender/assembly/ambient.mjs';

// Embed compressed GLB data. The file:// build never fetches sidecar assets.
const embeddedModels={name:'embedded-models',setup(builder){
  builder.onLoad({filter:/\.glb$/},async({path})=>({
    contents:gzipSync(await lightMesh(path),{level:9}),loader:'binary'
  }));
}};
const result = await build({entryPoints:['src/main.js'],plugins:[embeddedModels],bundle:true,minify:true,write:false,format:'iife',target:['es2020'],legalComments:'inline'});
const css=await readFile('src/style.css','utf8');
const license='<!--\n'+(await readFile('node_modules/three/LICENSE','utf8'))+'\n-->';
const html = (await readFile('src/shell.html','utf8'))
 .replace('/*css*/',()=>css)
 .replace('/*app*/',()=>result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
 .replace('<!--license-->',()=>license);

await mkdir('成品',{recursive:true});
await writeFile('index.html',html);
await writeFile('成品/新野一高·校园漫游.html',html);
console.log('index.html', (Buffer.byteLength(html)/1024).toFixed(), 'KiB');
if(process.argv.includes('--serve')) await import('./serve.mjs');
