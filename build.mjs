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
// Local-only option: default builds contain no classroom person data and
// do not copy any assets from the private build's separate output.
const privateNpc=process.argv.includes('--private-npc');
const publicPreview=process.argv.includes('--check-public');
const localNaiwa=process.argv.includes('--local-naiwa');
const localSkydive=process.argv.includes('--local-skydive-prop');
if(localSkydive&&(privateNpc||publicPreview||process.argv.includes('--serve')))throw Error('Skydive 展示道具只用于本机离线版。');
const localSkydiveModule={name:'local-skydive-display',setup(builder){
  builder.onResolve({filter:/^virtual:skydive-icon$/},()=>({path:'icon',namespace:'skydive-icon'}));
  builder.onLoad({filter:/.*/,namespace:'skydive-icon'},async()=>{
    if(!localSkydive)return {contents:'export default null',loader:'js'};
    return {contents:await readFile(new URL('./output/Skydive/claw-icon.png',import.meta.url)),loader:'dataurl'};
  });
  builder.onResolve({filter:/^virtual:skydive-display$/},()=>({path:'skydive',namespace:'skydive-display'}));
  builder.onLoad({filter:/.*/,namespace:'skydive-display'},async()=>{
    if(!localSkydive)return {contents:'export default null',loader:'js'};
    const mesh=await readFile(new URL('./output/Skydive/claw-display.glb',import.meta.url));
    return {contents:gzipSync(mesh,{level:9}),loader:'binary'};
  });
}};
if(localNaiwa&&(privateNpc||publicPreview||process.argv.includes('--serve')))throw Error('奶娃角色版仅供本机离线使用，请单独构建。');
const localNaiwaModule={name:'local-player-naiwa',setup(builder){
  builder.onResolve({filter:/^virtual:naiwa-local-avatar$/},()=>({path:'naiwa',namespace:'local-naiwa'}));
  builder.onLoad({filter:/.*/,namespace:'local-naiwa'},async()=>{
    if(!localNaiwa)return {contents:'export default null',loader:'js'};
    const rig=await readFile(new URL('./blender/naiwa-player/naiwa-rig.glb',import.meta.url));
    return {contents:gzipSync(rig,{level:9}),loader:'binary'};
  });
}};
if(privateNpc&&process.argv.includes('--serve'))throw Error('本机人物版请以 file:// 打开，不通过服务提供。');
if(privateNpc&&publicPreview)throw Error('私有和公开校验选项不能同时开启。');
const privatePersonModule={name:'local-class19-person',setup(builder){
  builder.onResolve({filter:/^virtual:class19-private-npc$/},()=>({path:'class19',namespace:'local-class19-person'}));
  builder.onLoad({filter:/.*/,namespace:'local-class19-person'},async()=>{
    if(!privateNpc)return {contents:'export default null',loader:'js'};
    const portrait=await readFile(new URL('./blender/classroom19-white-standing/classroom-local.glb',import.meta.url));
    return {contents:gzipSync(portrait,{level:9}),loader:'binary'};
  });
}};
const result = await build({entryPoints:['src/main.js'],plugins:[embeddedModels,privatePersonModule,localNaiwaModule,localSkydiveModule],loader:{'.png':'dataurl'},bundle:true,minify:true,write:false,format:'iife',target:['es2020'],legalComments:'inline'});
const css=await readFile('src/style.css','utf8');
const license='<!--\n'+(await readFile('node_modules/three/LICENSE','utf8'))+'\n-->';
const html = (await readFile('src/shell.html','utf8'))
 .replace('/*css*/',()=>css)
 .replace('/*app*/',()=>result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
 .replace('<!--license-->',()=>license);

await mkdir('成品',{recursive:true});
const size=(Buffer.byteLength(html)/1024).toFixed()+' KiB';
if(privateNpc){
  await writeFile('成品/19班白衣人物本机预览.html',html);
  console.log('19班白衣人物本机预览.html',size);
}else if(localSkydive){
  await writeFile('成品/新野一高·校园漫游.html',html);
  console.log('新野一高·校园漫游.html（本机展示道具）',size);
}else if(localNaiwa){
  await writeFile('成品/新野一高·奶娃可玩版.html',html);
  console.log('新野一高·奶娃可玩版.html',size);
}else if(publicPreview){
  await mkdir('output/classroom19-private-check',{recursive:true});
  await writeFile('output/classroom19-private-check/public-clean-preview.html',html);
  console.log('public-clean-preview.html',size);
}else{
  await writeFile('index.html',html);
  await writeFile('成品/新野一高·校园漫游.html',html);
  console.log('index.html',size);
}
if(process.argv.includes('--serve')) await import('./serve.mjs');
