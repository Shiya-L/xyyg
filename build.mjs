import {build} from 'esbuild';
import {readFile, writeFile, mkdir} from 'node:fs/promises';

const result = await build({entryPoints:['src/main.js'],bundle:true,minify:true,write:false,format:'iife',target:['es2020'],legalComments:'inline'});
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
if(process.argv.includes('--serve')){
 const {createCampusServer}=await import('./server.mjs');
 const {server}=createCampusServer();
 const port=Number(process.env.PORT??52150),lan=process.argv.includes('--lan');
 if(!Number.isInteger(port)||port<1||port>65535)throw new Error('PORT must be 1–65535');
 server.listen(port,lan?'0.0.0.0':'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+(lan?' (LAN enabled)':'')));
}
