import {createServer} from 'node:http';
import {mkdir, readFile, rename, stat, writeFile} from 'node:fs/promises';
import {createHash, randomInt, randomUUID} from 'node:crypto';
import {dirname, extname, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {WebSocket, WebSocketServer} from 'ws';
import {HIDE_DEFAULTS, normalizeHideOptions, zoneAt} from './src/hide-seek-zones.js';
import {
  TERR_GRID, TERR_DEFAULTS, TERR_FACTIONS, normalizeTerritoryOptions,
  worldToCell, cellToWorld, cellIndex, indexToColRow, rasterizeStep,
  spawnAnchors, stampBase, resolveEnclosure, pickGoldenNodes, computeScores,
  encodeGrid,
} from './src/territory-rules.js';
import {buildSystemPrompt, extractGoto, matchLocalFaq} from './src/assistant-knowledge.js';

// Shared public protocol constants. The server owns requests, proximity and consent.
const HUG_CAP='hug-v1',HUG_REACH=1.55,HUG_TTL=8000,HUG_DURATION=1850;
const grounded=s=>!!s&&s[8]===1&&!s[9]&&!s[7]&&s[6]<0;
const separation=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const closeEnough=(a,b)=>grounded(a)&&grounded(b)&&Math.abs(a[1]-b[1])<=.70&&separation(a,b)<=HUG_REACH;

const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const skinNames=new Set(['classic','summer','winter']);
const codePattern=/^[2-9A-HJ-NP-Z]{6}$/;
const MIME={
  '.html':'text/html; charset=utf-8',
  '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8',
  '.glb':'model/gltf-binary',
  '.webp':'image/webp',
  '.png':'image/png',
  '.jpg':'image/jpeg',
  '.svg':'image/svg+xml',
  '.json':'application/json; charset=utf-8',
  '.wasm':'application/wasm',
};
const PRECOMPRESSED_EXT=new Set(['.html','.js','.css','.glb','.json','.svg','.wasm']);

function safeName(value){
  if(typeof value!=='string')return '';
  return [...value.replace(/[\p{C}\p{Zl}\p{Zp}]/gu,'').trim()].slice(0,16).join('');
}
function chatText(value,max=160){
  if(typeof value!=='string')return '';
  return value.replace(/[\p{Cc}\p{Zl}\p{Zp}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu,' ').trim().slice(0,max).replace(/[\uD800-\uDBFF]$/u,'');
}
function safeYear(value){
  if(typeof value!=='string')return '';
  const raw=chatText(value,12);
  if(['在校生','教职工','校友','访客'].includes(raw))return raw;
  const m=/^(19\d{2}|20\d{2})届?$/.exec(raw);
  if(m){
    const y=Number(m[1]);
    if(y>=1950&&y<=2035)return y+'届';
  }
  return '';
}
function safeClass(value){
  if(typeof value!=='string')return '';
  return chatText(value,16);
}
function pose(value){
  if(!Array.isArray(value)||value.length<9||value.length>13||!value.every(Number.isFinite))return null;
  const [x,y,z,yaw,phase,motion,jump,fly,visible,sitting=0,crouch=0,pitch=0,flashOn=0]=value;
  if(x<-280||x>305||y<-.1||y>92||z<-445||z>25||Math.abs(yaw)>Math.PI+.001||
     phase<0||phase>2*Math.PI+.001||motion<0||motion>1||jump< -1||jump>1||
     ![0,1].includes(fly)||![0,1].includes(visible)||![0,1].includes(sitting)||
     ![0,1].includes(crouch)||Math.abs(pitch)>1.6||![0,1].includes(flashOn)||
     (sitting&&(!visible||fly||jump!==-1))||(crouch&&(sitting||fly||jump!==-1)))return null;
  return value;
}

export function readSettings(env, {strict=false}={}){
  const unused = new Set(strict ? Object.keys(env) : []);
  function setting(name, fallback, min, max){
    unused.delete(name);
    const raw=env[name]??String(fallback);
    const value=Number(raw);
    if(!/^\d+$/.test(raw)||!Number.isInteger(value)||value<min||value>max){
      throw new Error(`${name} must be an integer in ${min}–${max}`);
    }
    return value;
  }
  const maxClients=setting('MAX_CLIENTS',64,1,65535);
  const roomCapacity=Math.min(8,maxClients);
  const settings = {
    port:setting('PORT',52150,1,65535),
    maxClients,
    maxRooms:setting('MAX_ROOMS',8,1,65535),
    maxPeers:setting('MAX_PEERS',roomCapacity,1,roomCapacity),
    resumeMs:setting('RESUME_MS',60000,0,3600000),
    heartbeatMs:setting('HEARTBEAT_MS',15000,1000,30000),
    chatIntervalMs:setting('CHAT_INTERVAL_MS',650,0,60000),
    syncHz:setting('SYNC_HZ',15,1,60)
  };
  if(unused.size)throw new Error('Unknown settings: '+[...unused].join(', '));
  return settings;
}

function toFsPath(value){
  if(value instanceof URL)return fileURLToPath(value);
  return resolve(String(value));
}

export function readAssistantConfig(env=process.env){
  function readInt(name,fallback,min,max){
    const raw=env?.[name];
    if(raw===undefined||String(raw).trim()==='')return fallback;
    const trimmed=String(raw).trim();
    const val=Number(trimmed);
    if(!/^\d+$/.test(trimmed)||!Number.isInteger(val))return fallback;
    return Math.min(max,Math.max(min,val));
  }
  function readFloat(name,fallback,min,max){
    const raw=env?.[name];
    if(raw===undefined||String(raw).trim()==='')return fallback;
    const val=Number(String(raw).trim());
    if(!Number.isFinite(val))return fallback;
    return Math.min(max,Math.max(min,val));
  }
  return {
    deepseekApiKey:String(env?.DEEPSEEK_API_KEY||'').trim(),
    deepseekBaseUrl:String(env?.DEEPSEEK_BASE_URL||'https://api.deepseek.com').trim().replace(/\/+$/,'')||'https://api.deepseek.com',
    deepseekModel:String(env?.DEEPSEEK_MODEL||'deepseek-chat').trim()||'deepseek-chat',
    assistantPerMin:readInt('ASSISTANT_PER_MIN',6,0,10000),
    assistantWindowMs:readInt('ASSISTANT_WINDOW_MS',60000,1000,3600000),
    assistantDailyCap:readInt('ASSISTANT_DAILY_CAP',500,0,1000000),
    assistantMaxConcurrent:readInt('ASSISTANT_MAX_CONCURRENT',8,0,500),
    assistantMaxTokens:readInt('ASSISTANT_MAX_TOKENS',300,64,2048),
    assistantTimeoutMs:readInt('ASSISTANT_TIMEOUT_MS',25000,3000,120000),
    assistantTemperature:readFloat('ASSISTANT_TEMPERATURE',0.65,0,1.5),
  };
}

export function createCampusServer(options={}){
  const defaultGuestbook=process.env.GUESTBOOK_FILE||(process.env.STATE_DIRECTORY?resolve(process.env.STATE_DIRECTORY,'guestbook.json'):resolve('.cache/guestbook.json'));
  const assistantDefaults=readAssistantConfig(process.env);
  const {root=new URL('./dist',import.meta.url),guestbookFile=defaultGuestbook,
    knowledgeFile=new URL('./data/campus-knowledge.md',import.meta.url),
    deepseekApiKey=assistantDefaults.deepseekApiKey,
    deepseekBaseUrl=assistantDefaults.deepseekBaseUrl,
    deepseekModel=assistantDefaults.deepseekModel,
    assistantFetch=globalThis.fetch,
    assistantPerMin=assistantDefaults.assistantPerMin,
    assistantWindowMs=assistantDefaults.assistantWindowMs,
    assistantDailyCap=assistantDefaults.assistantDailyCap,
    assistantMaxConcurrent=assistantDefaults.assistantMaxConcurrent,
    assistantMaxTokens=assistantDefaults.assistantMaxTokens,
    assistantTimeoutMs=assistantDefaults.assistantTimeoutMs,
    assistantTemperature=assistantDefaults.assistantTemperature,
    guestbookIntervalMs=10000,hideSec=HIDE_DEFAULTS.hideSec,terrRespawnSec=TERR_DEFAULTS.respawnSec,
    terrGoldenFirstSec=TERR_DEFAULTS.goldenFirstSec,terrGoldenRotateSec=TERR_DEFAULTS.goldenRotateSec,
    hugTtlMs=HUG_TTL,hugCooldownMs=2300,
    maxClients,maxRooms,maxPeers,resumeMs,heartbeatMs,chatIntervalMs,syncHz}={...readSettings({}),...options};
  const rootDir=toFsPath(root);
  const assetsDir=resolve(rootDir,'assets');
  const knowledgePath=knowledgeFile?toFsPath(knowledgeFile):null;
  const fileCache=new Map();

  let cachedSystemPrompt=null,cachedKnowledgeMtime=0;
  async function getSystemPrompt(){
    if(knowledgePath){
      try{
        const info=await stat(knowledgePath);
        if(cachedSystemPrompt&&info.mtimeMs===cachedKnowledgeMtime)return cachedSystemPrompt;
        const raw=await readFile(knowledgePath,'utf8');
        cachedKnowledgeMtime=info.mtimeMs;
        cachedSystemPrompt=buildSystemPrompt(raw);
        return cachedSystemPrompt;
      }catch{}
    }
    return cachedSystemPrompt??=buildSystemPrompt('新野县第一高级中学（新野一高），校训：敦品励学 · 自强不息。');
  }
  const assistantHits=new Map(); // ip -> number[] timestamps in sliding window
  let assistantDay='',assistantDayCount=0,assistantInFlight=0;
  function beijingClock(){
    const d=new Date(Date.now()+8*3600000);
    return {
      day:d.toISOString().slice(0,10),
      hm:String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0'),
    };
  }
  function checkAssistantQuota(ip,now){
    const {day}=beijingClock();
    if(day!==assistantDay){assistantDay=day;assistantDayCount=0}
    if(assistantMaxConcurrent>0&&assistantInFlight>=assistantMaxConcurrent){
      return {ok:false,status:429,error:'现在咨询的同学比较多，请稍等几秒再试试！'};
    }
    if(assistantDailyCap>0&&assistantDayCount>=assistantDailyCap){
      return {ok:false,status:429,error:'小助手今天回答太多问题去充会儿电啦，明天再来找我吧！'};
    }
    const prev=(assistantHits.get(ip)||[]).filter(t=>now-t<assistantWindowMs);
    if(assistantPerMin>0&&prev.length>=assistantPerMin){
      assistantHits.set(ip,prev);
      return {ok:false,status:429,error:'提问有点快啦，稍微歇几秒再问我吧！'};
    }
    prev.push(now);
    assistantHits.set(ip,prev);
    if(assistantHits.size>1024){
      for(const [k,arr] of assistantHits)if(!arr.some(t=>now-t<assistantWindowMs))assistantHits.delete(k);
    }
    assistantDayCount++;
    return {ok:true};
  }
  function sseWrite(res,obj){
    if(!res.writableEnded)res.write('data: '+JSON.stringify(obj)+'\n\n');
  }

  let guestbook=null;
  let guestbookSave=Promise.resolve();
  const guestbookPostTime=new Map();
  async function loadGuestbook(){
    if(guestbook)return guestbook;
    if(guestbookFile){
      try{
        const raw=JSON.parse(await readFile(guestbookFile,'utf8'));
        if(Array.isArray(raw)){guestbook=raw.slice(0,500);return guestbook}
      }catch{}
    }
    guestbook=[];
    return guestbook;
  }
  function saveGuestbook(list){
    if(!guestbookFile)return;
    const payload=JSON.stringify(list,null,2);
    guestbookSave=guestbookSave.then(async()=>{
      await mkdir(dirname(guestbookFile),{recursive:true});
      const tmp=guestbookFile+'.tmp.'+process.pid;
      await writeFile(tmp,payload,'utf8');
      await rename(tmp,guestbookFile);
    }).catch(err=>console.warn('Guestbook save failed',err.message));
  }
  async function readJsonBody(req,limit=4096){
    let total=0;
    const chunks=[];
    for await(const chunk of req){
      total+=chunk.length;
      if(total>limit)throw Object.assign(new Error('Payload too large'),{status:413});
      chunks.push(chunk);
    }
    try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}
    catch{throw Object.assign(new Error('Invalid JSON'),{status:400})}
  }
  function clientKey(req){
    const fwd=req.headers['x-forwarded-for'];
    if(typeof fwd==='string'&&fwd.trim())return fwd.split(',')[0].trim();
    return req.socket.remoteAddress||'unknown';
  }
  function jsonResponse(res,status,data,method='GET'){
    const body=JSON.stringify(data);
    res.writeHead(status,{
      'Content-Type':'application/json; charset=utf-8',
      'Content-Length':Buffer.byteLength(body),
      'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff',
    });
    res.end(method==='HEAD'?undefined:body);
  }

  async function loadStatic(filePath){
    const info=await stat(filePath);
    if(!info.isFile())return null;
    const prev=fileCache.get(filePath);
    if(prev&&prev.mtimeMs===info.mtimeMs&&prev.size===info.size)return prev;
    const raw=await readFile(filePath);
    const etag='"'+createHash('sha256').update(raw).digest('base64url').slice(0,22)+'"';
    const ext=extname(filePath).toLowerCase();
    let gz=null,br=null;
    if(PRECOMPRESSED_EXT.has(ext)){
      try{gz=await readFile(filePath+'.gz')}catch{}
      try{br=await readFile(filePath+'.br')}catch{}
    }
    const entry={mtimeMs:info.mtimeMs,size:info.size,raw,gz,br,etag,
      type:MIME[ext]||'application/octet-stream'};
    fileCache.set(filePath,entry);
    return entry;
  }

  async function serveStatic(req,res,filePath,immutable){
    let entry;
    try{entry=await loadStatic(filePath)}catch{entry=null}
    if(!entry){
      if(!immutable){
        res.writeHead(503,{'Content-Type':'text/plain; charset=utf-8'}).end('请先在项目目录运行 npm run build。');
      }else res.writeHead(404).end();
      return;
    }
    const accept=String(req.headers['accept-encoding']||'');
    let body=entry.raw,encoding='';
    if(entry.br&&/\bbr\b/i.test(accept)){body=entry.br;encoding='br'}
    else if(entry.gz&&/\bgzip\b/i.test(accept)){body=entry.gz;encoding='gzip'}
    const etag=encoding?entry.etag.slice(0,-1)+'-'+encoding+'"':entry.etag;
    const headers={
      'Content-Type':entry.type,
      'ETag':etag,
      'Cache-Control':immutable?'public, max-age=31536000, immutable':'no-cache',
      'X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'same-origin',
    };
    if(entry.gz||entry.br)headers['Vary']='Accept-Encoding';
    if(encoding)headers['Content-Encoding']=encoding;
    const inm=req.headers['if-none-match'];
    if(inm&&inm.split(',').map(s=>s.trim()).includes(etag)){
      res.writeHead(304,headers).end();
      return;
    }
    headers['Content-Length']=body.length;
    res.writeHead(200,headers);
    res.end(req.method==='HEAD'?undefined:body);
  }
  const rooms=new Map();
  let occupiedSlots=0;
  let closing=false;
  const server=createServer(async(req,res)=>{
    const urlObj=new URL(req.url||'/','http://localhost');
    const pathname=urlObj.pathname;
    if(pathname==='/api/campus-status'){
      if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'}).end();return}
      let onlinePlayers=0;
      const activeRooms=[];
      for(const room of rooms.values()){
        let count=0;
        for(const p of room.players.values())if(p.socket)count++;
        if(count>0){
          onlinePlayers+=count;
          activeRooms.push({code:room.code,players:count,maxPeers,mode:room.mode,phase:room.game?.phase||'roam'});
        }
      }
      activeRooms.sort((a,b)=>b.players-a.players||a.code.localeCompare(b.code));
      jsonResponse(res,200,{onlinePlayers,roomCount:activeRooms.length,maxRooms,maxPeers,rooms:activeRooms.slice(0,8)},req.method);
      return;
    }
    if(pathname==='/api/guestbook'){
      if(['GET','HEAD'].includes(req.method)){
        const list=await loadGuestbook();
        const yearFilter=safeYear(urlObj.searchParams.get('year')||'');
        const classFilter=safeClass(urlObj.searchParams.get('class')||'').toLowerCase();
        const years=[...new Set(list.map(e=>e.year).filter(Boolean))].sort((a,b)=>b.localeCompare(a,'zh-CN'));
        const classes=[...new Set(list.map(e=>e.className).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
        const entries=list.filter(e=>{
          if(yearFilter&&e.year!==yearFilter)return false;
          if(classFilter&&!e.className.toLowerCase().includes(classFilter))return false;
          return true;
        }).slice(0,200);
        jsonResponse(res,200,{entries,total:list.length,years,classes},req.method);
        return;
      }
      if(req.method==='POST'){
        const ip=clientKey(req);
        const now=Date.now();
        const prev=guestbookPostTime.get(ip)??-Infinity;
        if(now-prev<guestbookIntervalMs){
          jsonResponse(res,429,{error:'留言太频繁了，请稍等几秒再试。'});
          return;
        }
        let body;
        try{body=await readJsonBody(req,4096)}
        catch(err){jsonResponse(res,err.status||400,{error:'请求格式不正确。'});return}
        const name=safeName(body?.name);
        const year=safeYear(body?.year);
        const className=safeClass(body?.className);
        const message=chatText(body?.message,200);
        if(!name){jsonResponse(res,400,{error:'请填写你的昵称或署名。'});return}
        if(!year){jsonResponse(res,400,{error:'请选择或填写有效的届别（如 2023届、在校生）。'});return}
        if(!message){jsonResponse(res,400,{error:'请写点想对母校或同学说的话。'});return}
        guestbookPostTime.set(ip,now);
        if(guestbookPostTime.size>1024){
          for(const [k,t] of guestbookPostTime)if(now-t>guestbookIntervalMs*4)guestbookPostTime.delete(k);
        }
        const list=await loadGuestbook();
        const entry={id:randomUUID(),name,year,className,message,createdAt:new Date(now).toISOString()};
        list.unshift(entry);
        if(list.length>500)list.length=500;
        saveGuestbook(list);
        jsonResponse(res,201,{entry});
        return;
      }
      res.writeHead(405,{Allow:'GET, HEAD, POST'}).end();
      return;
    }
    if(pathname==='/api/assistant'){
      if(['GET','HEAD'].includes(req.method)){
        jsonResponse(res,200,{
          enabled:!!deepseekApiKey,
          mode:deepseekApiKey?'deepseek':'local',
          model:deepseekApiKey?deepseekModel:'local-faq',
        },req.method);
        return;
      }
      if(req.method==='POST'){
        const ip=clientKey(req),now=Date.now();
        let body;
        try{body=await readJsonBody(req,8192)}
        catch(err){jsonResponse(res,err.status||400,{error:'请求格式不正确。'});return}
        const question=chatText(body?.message,160);
        if(!question){jsonResponse(res,400,{error:'请先输入想问的问题。'});return}
        const quota=checkAssistantQuota(ip,now);
        if(!quota.ok){jsonResponse(res,quota.status,{error:quota.error});return}
        const spotName=chatText(body?.context?.spot,32);
        const timeLabel=chatText(body?.context?.timeLabel,24);
        const rawHistory=Array.isArray(body?.history)?body.history.slice(-8):[];
        const history=[];
        for(const item of rawHistory){
          if(!item||(item.role!=='user'&&item.role!=='assistant'))continue;
          const content=chatText(item.content,240);
          if(content)history.push({role:item.role,content});
        }
        res.writeHead(200,{
          'Content-Type':'text/event-stream; charset=utf-8',
          'Cache-Control':'no-store',
          'Connection':'keep-alive',
          'X-Accel-Buffering':'no',
          'X-Content-Type-Options':'nosniff',
        });
        if(!deepseekApiKey){
          const local=matchLocalFaq(question);
          sseWrite(res,{delta:local.reply});
          sseWrite(res,{done:true,clean:local.reply,goto:local.goto,source:'local'});
          res.end();
          return;
        }
        const controller=new AbortController();
        const timeout=setTimeout(()=>controller.abort(),assistantTimeoutMs);
        req.on('close',()=>controller.abort());
        assistantInFlight++;
        try{
          const systemPrompt=await getSystemPrompt();
          const {hm}=beijingClock();
          const ctxBits=[spotName&&`当前位置：${spotName}`,timeLabel&&`时段：${timeLabel}`,`北京时间：${hm}`].filter(Boolean);
          const userContent=ctxBits.length?`[${ctxBits.join(' | ')}]\n${question}`:question;
          const upstream=await assistantFetch(`${deepseekBaseUrl}/chat/completions`,{
            method:'POST',
            headers:{
              'Content-Type':'application/json',
              'Authorization':`Bearer ${deepseekApiKey}`,
            },
            body:JSON.stringify({
              model:deepseekModel,
              stream:true,
              max_tokens:assistantMaxTokens,
              temperature:assistantTemperature,
              messages:[{role:'system',content:systemPrompt},...history,{role:'user',content:userContent}],
            }),
            signal:controller.signal,
          });
          if(!upstream.ok||!upstream.body)throw new Error('Upstream '+upstream.status);
          const reader=upstream.body.getReader();
          const decoder=new TextDecoder();
          let buf='',full='';
          while(true){
            const {value,done}=await reader.read();
            if(done)break;
            buf+=decoder.decode(value,{stream:true});
            const lines=buf.split('\n');
            buf=lines.pop()||'';
            for(const line of lines){
              const trimmed=line.trim();
              if(!trimmed.startsWith('data:'))continue;
              const payload=trimmed.slice(5).trim();
              if(!payload||payload==='[DONE]')continue;
              let parsed;try{parsed=JSON.parse(payload)}catch{continue}
              const piece=parsed?.choices?.[0]?.delta?.content;
              if(typeof piece==='string'&&piece){
                full+=piece;
                sseWrite(res,{delta:piece});
              }
            }
          }
          const {clean,goto}=extractGoto(full);
          sseWrite(res,{done:true,clean:clean||'我暂时没组织好回答，换个校园问题再试试吧～',goto,source:'deepseek'});
        }catch(err){
          if(!res.writableEnded){
            const fallback=matchLocalFaq(question);
            sseWrite(res,{delta:fallback.reply,replace:true});
            sseWrite(res,{done:true,clean:fallback.reply,goto:fallback.goto,source:'local'});
          }
        }finally{
          assistantInFlight=Math.max(0,assistantInFlight-1);
          clearTimeout(timeout);
          if(!res.writableEnded)res.end();
        }
        return;
      }
      res.writeHead(405,{Allow:'GET, HEAD, POST'}).end();
      return;
    }
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'}).end();return}
    if(pathname==='/health'){
      const address=req.socket.remoteAddress;
      const local=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address);
      if(!local || !/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(req.headers.host) ||
         req.headers.forwarded || req.headers['x-forwarded-for']){
        res.writeHead(404).end();
        return;
      }
      let onlinePlayers=0;
      for(const socket of ws.clients)if(socket.player)onlinePlayers++;
      const stats={
        status:'ok',uptime:Math.floor(process.uptime()),onlinePlayers,rooms:rooms.size,
        connections:ws.clients.size,reservedSlots:occupiedSlots-onlinePlayers,maxClients,maxPeers,
        port:server.address().port,maxRooms,resumeMs,heartbeatMs,chatIntervalMs,syncHz,
        assistant:{mode:deepseekApiKey?'deepseek':'local',perMin:assistantPerMin,windowMs:assistantWindowMs,
          dailyCap:assistantDailyCap,maxConcurrent:assistantMaxConcurrent,maxTokens:assistantMaxTokens,
          timeoutMs:assistantTimeoutMs,dayCount:assistantDayCount,inFlight:assistantInFlight},
        memoryMB:Math.round(process.memoryUsage().rss/1024/1024)
      };
      res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
      res.end(req.method==='HEAD'?undefined:JSON.stringify(stats));
      return;
    }
    if(pathname==='/'||pathname==='/index.html'){
      await serveStatic(req,res,resolve(rootDir,'index.html'),false);
      return;
    }
    if(pathname.startsWith('/assets/')){
      let decoded;
      try{decoded=decodeURIComponent(pathname.slice('/assets/'.length))}catch{res.writeHead(400).end();return}
      if(!decoded||decoded.includes('\0')||decoded.endsWith('.gz')||decoded.endsWith('.br')){
        res.writeHead(404).end();return;
      }
      const target=resolve(assetsDir,decoded);
      if(!target.startsWith(assetsDir+sep)){res.writeHead(404).end();return}
      await serveStatic(req,res,target,true);
      return;
    }
    res.writeHead(404).end();
  });
  const ws=new WebSocketServer({noServer:true, maxPayload:1024, perMessageDeflate:false});
  const sendRaw=(socket,raw)=>{if(socket.readyState===WebSocket.OPEN&&socket.bufferedAmount<32768)socket.send(raw)};
  const send=(socket,p)=>sendRaw(socket,JSON.stringify(p));
  const fail=(socket,message)=>send(socket,{type:'error',message});
  function fan(room,message,except){
    const raw=JSON.stringify(message);
    for(const {socket} of room.players.values()){
      if(socket && socket!==except)sendRaw(socket,raw);
    }
  }
  function onlinePlayersOf(room){
    const list=[];
    for(const p of room.players.values())if(p.socket)list.push(p);
    return list;
  }
  function canSeePose(room,viewerId,senderId){
    if(room.mode!=='hideseek'||!room.game||room.game.phase!=='hiding')return true;
    const viewerRole=room.game.roles.get(viewerId);
    const senderRole=room.game.roles.get(senderId);
    return !(viewerRole==='seeker'&&senderRole==='hider');
  }
  function buildTrailSnapshot(g){
    const out=[];
    for(const p of g.players.values()){
      if(p.trail.length)out.push({id:p.id,faction:p.faction,cells:p.trail.slice()});
    }
    return out;
  }
  function gameSnapshot(room){
    if(room.mode==='hideseek'&&room.game){
      const g=room.game,now=Date.now();
      return {
        phase:g.phase,
        round:g.round,
        remainingMs:(g.phase==='hiding'||g.phase==='seeking')?Math.max(0,g.phaseEndsAt-now):0,
        hideSec,
        seekSec:room.options.seekSec,
        caughtMode:room.options.caughtMode,
        roles:Object.fromEntries(g.roles),
        summary:g.summary,
      };
    }
    if(room.mode==='territory'&&room.game){
      const g=room.game,now=Date.now();
      const players={};
      for(const [id,st] of g.players.entries()){
        players[id]={
          id,name:st.name,faction:st.faction,teamName:st.teamName,
          cuts:st.cuts,deaths:st.deaths,bestCapture:st.bestCapture,
          totalCaptured:st.totalCaptured,islandsCaptured:st.islandsCaptured,
          respawnMs:st.respawnUntil>now?st.respawnUntil-now:0,
          spawn:st.spawn,
        };
      }
      return {
        phase:g.phase,
        round:g.round,
        remainingMs:g.phase==='playing'?Math.max(0,g.phaseEndsAt-now):0,
        durationSec:room.options.durationSec,
        teamMode:room.options.teamMode,
        isTeams:g.isTeams,
        factions:g.factionIds,
        players,
        goldenNodes:g.goldenNodes,
        scores:g.scores,
        board:g.phase==='playing'||g.phase==='ended'?encodeGrid(g.ownerGrid):'',
        trails:g.phase==='playing'?buildTrailSnapshot(g):[],
        summary:g.summary,
      };
    }
    return null;
  }
  function broadcastGameState(room){
    if(room.mode!=='hideseek'&&room.mode!=='territory')return;
    fan(room,{type:'game-state',mode:room.mode,hostId:room.hostId,options:room.options,game:gameSnapshot(room)});
  }
  function ensureHost(room){
    const online=onlinePlayersOf(room);
    if(online.some(p=>p.id===room.hostId))return false;
    room.hostId=online[0]?.id||null;
    return true;
  }
  function stopGameTimer(room){
    if(room.game?.timer){clearInterval(room.game.timer);room.game.timer=null}
  }
  function endHideSeek(room,winner,reason){
    const g=room.game;if(!g||(g.phase!=='hiding'&&g.phase!=='seeking'))return;
    stopGameTimer(room);
    const now=Date.now();
    const durationSec=g.phase==='seeking'?Math.max(1,Math.round((now-g.startedAt)/1000)):0;
    const playersSummary=[];
    let mvpSeeker=null,mvpHider=null;
    for(const [id,st] of g.stats.entries()){
      const survivedSec=st.initialRole==='hider'
        ?(st.caughtAt?Math.max(0,Math.round((st.caughtAt-g.startedAt)/1000)):durationSec)
        :0;
      const entry={
        id,name:st.name,initialRole:st.initialRole,finalRole:g.roles.get(id)||st.initialRole,
        caught:!!st.caughtAt,tags:st.tags,whistles:st.whistles,tauntSuccess:st.tauntSuccess,
        survivedSec,lastZone:st.lastZone||'',
      };
      playersSummary.push(entry);
      if(st.tags>0&&(!mvpSeeker||st.tags>mvpSeeker.tags))mvpSeeker={name:st.name,tags:st.tags};
      if(st.initialRole==='hider'&&(!mvpHider||survivedSec>mvpHider.survivedSec)){
        mvpHider={name:st.name,survivedSec,survived:!st.caughtAt};
      }
    }
    g.phase='ended';
    g.phaseEndsAt=0;
    g.summary={winner,reason,durationSec,players:playersSummary,mvpSeeker,mvpHider};
    broadcastGameState(room);
    fan(room,{type:'chat-notice',text:`本局结束：${winner==='seekers'?'巡查员获胜':'躲藏者获胜'} —— ${reason}`});
  }
  function checkHideSeekIntegrity(room){
    const g=room.game;
    if(!g||(g.phase!=='hiding'&&g.phase!=='seeking'))return;
    const online=onlinePlayersOf(room);
    const aliveHiders=online.filter(p=>g.roles.get(p.id)==='hider');
    const onlineSeekers=online.filter(p=>g.roles.get(p.id)==='seeker');
    if(!aliveHiders.length){
      endHideSeek(room,'seekers','场上已无存活躲藏者！');
      return;
    }
    if(!onlineSeekers.length){
      endHideSeek(room,'hiders','巡查员已离场，躲藏者获胜！');
    }
  }
  function flushHiddenPosesToSeekers(room){
    const g=room.game;if(!g)return;
    const online=onlinePlayersOf(room);
    const seekers=online.filter(p=>g.roles.get(p.id)==='seeker');
    if(!seekers.length)return;
    for(const h of online){
      if(g.roles.get(h.id)!=='hider'||!h.state)continue;
      const raw=JSON.stringify({type:'pose',id:h.id,state:h.state});
      for(const s of seekers)sendRaw(s.socket,raw);
    }
  }
  function tickHideSeek(room){
    const g=room.game;if(!g)return;
    const now=Date.now();
    if(g.phase==='hiding'){
      if(now>=g.phaseEndsAt){
        g.phase='seeking';
        g.startedAt=now;
        g.phaseEndsAt=now+room.options.seekSec*1000;
        g.lastClueAt=now;
        for(const p of onlinePlayersOf(room)){
          const st=g.stats.get(p.id);
          if(st){
            st.lastMoveAt=now;
            if(p.state){st.lastX=p.state[0];st.lastZ=p.state[2];st.lastZone=zoneAt(p.state[0],p.state[2]).name}
          }
        }
        broadcastGameState(room);
        flushHiddenPosesToSeekers(room);
        fan(room,{type:'chat-notice',text:'晚自习熄灯！巡查员点亮手电筒出发搜捕！'});
      }
      return;
    }
    if(g.phase!=='seeking')return;
    const online=onlinePlayersOf(room);
    const aliveHiders=online.filter(p=>g.roles.get(p.id)==='hider');
    const onlineSeekers=online.filter(p=>g.roles.get(p.id)==='seeker');
    if(!aliveHiders.length){endHideSeek(room,'seekers','所有躲藏者均已被找到！');return}
    if(!onlineSeekers.length){endHideSeek(room,'hiders','巡查员已离场，躲藏者获胜！');return}
    if(now>=g.phaseEndsAt){endHideSeek(room,'hiders','时间到！仍有躲藏者成功坚持到最后！');return}
    for(const h of aliveHiders){
      const st=g.stats.get(h.id);
      if(st?.tauntPendingUntil&&now>=st.tauntPendingUntil){
        st.tauntPendingUntil=0;st.tauntSuccess++;
      }
    }
    const remSec=(g.phaseEndsAt-now)/1000;
    const isFinal=remSec<=HIDE_DEFAULTS.finalThresholdSec;
    const isMid=remSec<=HIDE_DEFAULTS.midThresholdSec;
    const clueIntervalMs=(isFinal?HIDE_DEFAULTS.finalClueSec:isMid?HIDE_DEFAULTS.midClueSec:HIDE_DEFAULTS.regularClueSec)*1000;
    if(now-g.lastClueAt>=clueIntervalMs){
      g.lastClueAt=now;
      const zoneIds=new Set(),zoneNames=new Set(),ripples=[];
      for(const h of aliveHiders){
        if(!h.state)continue;
        const z=zoneAt(h.state[0],h.state[2]);
        zoneIds.add(z.id);zoneNames.add(z.name);
        ripples.push({x:h.state[0],y:h.state[1],z:h.state[2],strong:isFinal});
      }
      if(ripples.length){
        const names=[...zoneNames];
        const text=isFinal
          ?`熄灯大查寝！最后 1 分钟脉冲已激活（${names.slice(0,2).join('、')}${names.length>2?' 等处':''}）`
          :`校园广播：${names.slice(0,2).join('、')}${names.length>2?' 等处':''} 方向隐约传来动静`;
        fan(room,{type:'game-clue',kind:isFinal?'final':'broadcast',zones:[...zoneIds],zoneNames:names,ripples,text});
      }
    }
    if(isMid){
      for(const h of aliveHiders){
        const st=g.stats.get(h.id);
        if(!st||!h.state||now-st.lastMoveAt<HIDE_DEFAULTS.stillLimitSec*1000)continue;
        st.lastMoveAt=now;
        const z=zoneAt(h.state[0],h.state[2]);
        fan(room,{type:'game-clue',kind:'still',zones:[z.id],zoneNames:[z.name],
          ripples:[{x:h.state[0],y:h.state[1],z:h.state[2],strong:false}],
          text:`寂静中传来轻微动静（${z.name}）`});
      }
    }
  }
  function startHideSeek(room,requester){
    if(room.mode!=='hideseek'||!room.game)return fail(requester.socket,'当前房间不是躲猫猫模式。');
    if(room.hostId!==requester.id)return fail(requester.socket,'只有房主可以开始游戏。');
    if(room.game.phase==='hiding'||room.game.phase==='seeking')return;
    const online=onlinePlayersOf(room);
    if(online.length<2){
      send(requester.socket,{type:'chat-notice',text:'至少需要 2 名玩家才能开始校园躲猫猫。'});
      return;
    }
    stopGameTimer(room);
    const g=room.game;
    const seekerCount=online.length>=6?2:1;
    const freshPool=online.filter(p=>!g.lastSeekers.has(p.id));
    const pool=freshPool.length>=seekerCount?freshPool.slice():online.slice();
    const chosenSeekers=new Set();
    while(chosenSeekers.size<seekerCount&&pool.length){
      const pick=pool.splice(randomInt(pool.length),1)[0];
      chosenSeekers.add(pick.id);
    }
    g.lastSeekers=new Set(chosenSeekers);
    g.round++;
    g.phase='hiding';
    g.startedAt=0;
    const now=Date.now();
    g.phaseEndsAt=now+hideSec*1000;
    g.lastClueAt=now;
    g.summary=null;
    g.roles=new Map();
    g.stats=new Map();
    for(const p of online){
      const role=chosenSeekers.has(p.id)?'seeker':'hider';
      g.roles.set(p.id,role);
      g.stats.set(p.id,{
        name:p.name,initialRole:role,caughtAt:0,tags:0,whistles:0,
        tauntPendingUntil:0,tauntSuccess:0,lastMoveAt:now,
        lastX:p.state?.[0]??0,lastZ:p.state?.[2]??0,lastZone:'',
      });
    }
    g.timer=setInterval(()=>tickHideSeek(room),500);
    g.timer.unref();
    broadcastGameState(room);
    const seekerNames=online.filter(p=>chosenSeekers.has(p.id)).map(p=>p.name).join('、');
    fan(room,{type:'chat-notice',text:`第 ${g.round} 局躲猫猫开始！本局巡查员：${seekerNames}，躲藏者有 ${Math.round(hideSec)} 秒躲藏！`});
  }
  function findHomeRespawn(g,st){
    const {cols,rows}=TERR_GRID;
    let bestIdx=-1,bestDist=Infinity;
    for(let i=0;i<g.ownerGrid.length;i++){
      if(g.ownerGrid[i]!==st.faction)continue;
      const [c,r]=indexToColRow(i);
      const d=Math.hypot(c-st.baseCol,r-st.baseRow);
      if(d<bestDist){bestDist=d;bestIdx=i}
    }
    let boardDirty=false;
    if(bestIdx<0){
      // Faction wiped out: stamp a safe 3x3 enclave away from enemy players
      let pickC=st.baseCol,pickR=st.baseRow,farScore=-1;
      const candidates=[[6,8],[33,8],[6,55],[33,55],[20,8],[20,55],[6,32],[33,32]];
      for(const [cc,rr] of candidates){
        let minEnemy=Infinity;
        for(const other of g.players.values()){
          if(other.faction===st.faction||other.respawnUntil>Date.now())continue;
          const d=Math.hypot(cc-other.lastCol,rr-other.lastRow);
          if(d<minEnemy)minEnemy=d;
        }
        if(minEnemy>farScore){farScore=minEnemy;pickC=cc;pickR=rr}
      }
      stampBase(g.ownerGrid,pickC,pickR,TERR_DEFAULTS.fallbackHalf,st.faction);
      bestIdx=cellIndex(pickC,pickR);
      boardDirty=true;
    }
    const [rc,rr]=indexToColRow(bestIdx);
    const pt=cellToWorld(rc,rr);
    const yaw=Math.atan2(pt.x-TERR_GRID.cx,pt.z-TERR_GRID.cz);
    return {col:rc,row:rr,pos:{x:pt.x,z:pt.z,yaw},boardDirty};
  }
  function clearPlayerTrail(g,st){
    if(!st.trail.length)return [];
    const cleared=st.trail.slice();
    for(const idx of cleared){
      if(g.trailGrid[idx]===st.pIndex)g.trailGrid[idx]=0;
    }
    st.trail.length=0;
    st.trailSet.clear();
    return cleared;
  }
  function endTerritory(room,winnerFaction=0,reason='时间到！按总积分决出胜负。'){
    const g=room.game;if(!g||g.phase!=='playing')return;
    stopGameTimer(room);
    const now=Date.now();
    const durationSec=Math.max(1,Math.round((now-g.startedAt)/1000));
    g.scores=computeScores(g.ownerGrid,g.goldenNodes,g.factionIds);
    const top=g.scores[0]||null;
    const winId=winnerFaction||(top?.faction||0);
    const playersSummary=[];
    let mvpCapture=null,mvpCutter=null;
    for(const st of g.players.values()){
      const fScore=g.scores.find(s=>s.faction===st.faction);
      const entry={
        id:st.id,name:st.name,faction:st.faction,teamName:st.teamName,
        cuts:st.cuts,deaths:st.deaths,bestCapture:st.bestCapture,
        totalCaptured:st.totalCaptured,islandsCaptured:st.islandsCaptured,
        factionTiles:fScore?.tiles||0,factionGolden:fScore?.golden||0,
        factionScore:fScore?.score||0,factionPct:fScore?.pct||0,
      };
      playersSummary.push(entry);
      if(st.bestCapture>0&&(!mvpCapture||st.bestCapture>mvpCapture.bestCapture)){
        mvpCapture={name:st.name,bestCapture:st.bestCapture,islands:st.islandsCaptured};
      }
      if(st.cuts>0&&(!mvpCutter||st.cuts>mvpCutter.cuts)){
        mvpCutter={name:st.name,cuts:st.cuts};
      }
    }
    playersSummary.sort((a,b)=>b.factionScore-a.factionScore||b.totalCaptured-a.totalCaptured||b.cuts-a.cuts);
    const winLabel=g.isTeams
      ?(TERR_FACTIONS[winId]?.name||'平局')
      :(playersSummary.find(p=>p.faction===winId)?.name||TERR_FACTIONS[winId]?.name||'平局');
    g.phase='ended';
    g.phaseEndsAt=0;
    g.summary={
      winnerFaction:winId,winnerLabel:winLabel,reason,durationSec,
      isTeams:g.isTeams,scores:g.scores,players:playersSummary,
      mvpCapture,mvpCutter,board:encodeGrid(g.ownerGrid),goldenNodes:g.goldenNodes.slice(),
    };
    broadcastGameState(room);
    fan(room,{type:'chat-notice',text:`操场围地博弈结束！胜者：${winLabel} —— ${reason}`});
  }
  function checkTerritoryIntegrity(room){
    const g=room.game;
    if(!g||g.phase!=='playing')return;
    const online=onlinePlayersOf(room);
    const activeFactions=new Set();
    for(const p of online){
      const st=g.players.get(p.id);
      if(st)activeFactions.add(st.faction);
    }
    if(activeFactions.size<2){
      const sole=[...activeFactions][0]||0;
      endTerritory(room,sole,'其他阵营已离场，本局提前结束！');
    }
  }
  function handleTerritoryStep(room,me,state,now){
    const g=room.game;if(!g||g.phase!=='playing')return;
    const st=g.players.get(me.id);if(!st)return;
    if(st.respawnUntil>now)return;
    const cell=worldToCell(state[0],state[2]);
    if(!st.initialized){
      st.lastCol=cell.col;st.lastRow=cell.row;st.initialized=true;
      return;
    }
    if(cell.col===st.lastCol&&cell.row===st.lastRow)return;
    const steps=rasterizeStep(st.lastCol,st.lastRow,cell.col,cell.row);
    st.lastCol=cell.col;st.lastRow=cell.row;
    let boardDirty=false;
    for(const [sc,sr] of steps){
      if(st.respawnUntil>now)break;
      const idx=cellIndex(sc,sr);
      // 1. Check trail collision (cut enemy or self-cut)
      const hitPIndex=g.trailGrid[idx];
      if(hitPIndex){
        const victim=g.byIndex.get(hitPIndex);
        if(victim&&victim.id===st.id){
          // Allow 1-cell neck tolerance against WASD micro-jitter; real loop crossing self-cuts
          const len=st.trail.length;
          const isNeck=len>0&&(idx===st.trail[len-1]||(len>1&&idx===st.trail[len-2]));
          if(!isNeck){
            const cleared=clearPlayerTrail(g,st);
            const home=findHomeRespawn(g,st);
            if(home.boardDirty)boardDirty=true;
            st.deaths++;
            st.respawnUntil=now+terrRespawnSec*1000;
            st.respawnCol=home.col;st.respawnRow=home.row;st.respawnPos=home.pos;
            fan(room,{type:'terr-event',kind:'cut',selfCut:true,byId:st.id,byName:st.name,
              victimId:st.id,victimName:st.name,faction:st.faction,cleared,
              respawnMs:terrRespawnSec*1000,respawnPos:home.pos});
            break;
          }
        }else if(victim&&victim.faction!==st.faction){
          const cleared=clearPlayerTrail(g,victim);
          const home=findHomeRespawn(g,victim);
          if(home.boardDirty)boardDirty=true;
          st.cuts++;
          victim.deaths++;
          victim.respawnUntil=now+terrRespawnSec*1000;
          victim.respawnCol=home.col;victim.respawnRow=home.row;victim.respawnPos=home.pos;
          fan(room,{type:'terr-event',kind:'cut',selfCut:false,byId:st.id,byName:st.name,
            victimId:victim.id,victimName:victim.name,faction:st.faction,victimFaction:victim.faction,
            cleared,respawnMs:terrRespawnSec*1000,respawnPos:home.pos,boostMs:TERR_DEFAULTS.cutBoostMs});
          fan(room,{type:'chat-notice',text:`⚡ ${st.name} 切断了 ${victim.name} 的长线！`});
        }
      }
      // 2. Own territory -> close loop (Go-style flood-fill + island capture!)
      if(g.ownerGrid[idx]===st.faction){
        if(st.trail.length>0){
          const trailSnapshot=st.trail.slice();
          clearPlayerTrail(g,st);
          const res=resolveEnclosure(g.ownerGrid,st.faction,trailSnapshot);
          st.totalCaptured+=res.gained;
          if(res.gained>st.bestCapture)st.bestCapture=res.gained;
          st.islandsCaptured+=res.islandsCaptured;
          g.scores=computeScores(g.ownerGrid,g.goldenNodes,g.factionIds);
          const pt=cellToWorld(sc,sr);
          fan(room,{
            type:'terr-board',
            board:encodeGrid(g.ownerGrid),
            trails:buildTrailSnapshot(g),
            goldenNodes:g.goldenNodes,
            scores:g.scores,
            event:{kind:'capture',byId:st.id,byName:st.name,faction:st.faction,
              gained:res.gained,islands:res.islandsCaptured,x:pt.x,z:pt.z},
          });
          boardDirty=false;
          const winner=g.scores.find(s=>s.pct>=TERR_DEFAULTS.winPct);
          if(winner){
            endTerritory(room,winner.faction,`领地占比突破 ${TERR_DEFAULTS.winPct}%，大胜终结！`);
            return;
          }
        }
      }else{
        // 3. Outside own territory -> extend trail
        if(!st.trailSet.has(idx)){
          st.trail.push(idx);
          st.trailSet.add(idx);
          g.trailGrid[idx]=st.pIndex;
          g.pendingTrails.push(idx,st.faction);
        }
      }
    }
    if(boardDirty){
      g.scores=computeScores(g.ownerGrid,g.goldenNodes,g.factionIds);
      fan(room,{type:'terr-board',board:encodeGrid(g.ownerGrid),trails:buildTrailSnapshot(g),
        goldenNodes:g.goldenNodes,scores:g.scores});
    }
  }
  function tickTerritory(room){
    const g=room.game;if(!g||g.phase!=='playing')return;
    const now=Date.now();
    if(now>=g.phaseEndsAt){
      endTerritory(room,0,'时间到！按总积分决出胜负。');
      return;
    }
    if(g.pendingTrails.length){
      fan(room,{type:'terr-delta',add:g.pendingTrails.splice(0)});
    }
    for(const st of g.players.values()){
      if(st.respawnUntil>0&&now>=st.respawnUntil){
        st.respawnUntil=0;
        st.lastCol=st.respawnCol;st.lastRow=st.respawnRow;st.initialized=true;
        fan(room,{type:'terr-event',kind:'respawn',playerId:st.id,pos:st.respawnPos});
      }
    }
    if(now>=g.nextGoldenAt){
      const avoid=new Set();
      for(const st of g.players.values())for(const idx of st.trail)avoid.add(idx);
      g.goldenNodes=pickGoldenNodes(Math.random,avoid);
      g.nextGoldenAt=now+terrGoldenRotateSec*1000;
      g.scores=computeScores(g.ownerGrid,g.goldenNodes,g.factionIds);
      fan(room,{type:'terr-golden',goldenNodes:g.goldenNodes,scores:g.scores});
    }
  }
  function startTerritory(room,requester){
    if(room.mode!=='territory'||!room.game)return fail(requester.socket,'当前房间不是操场围地博弈模式。');
    if(room.hostId!==requester.id)return fail(requester.socket,'只有房主可以开始游戏。');
    if(room.game.phase==='playing')return;
    const online=onlinePlayersOf(room);
    if(online.length<2){
      send(requester.socket,{type:'chat-notice',text:'至少需要 2 名玩家才能开始操场围地博弈。'});
      return;
    }
    stopGameTimer(room);
    const g=room.game;
    const modePref=room.options.teamMode;
    const isTeams=modePref==='teams'||(modePref==='auto'&&online.length>=4);
    const factionCount=isTeams?2:online.length;
    const anchors=spawnAnchors(factionCount,isTeams);
    g.round++;
    g.phase='playing';
    g.isTeams=isTeams;
    g.ownerGrid=new Uint8Array(TERR_GRID.total);
    g.trailGrid=new Uint8Array(TERR_GRID.total);
    g.factionIds=Array.from({length:factionCount},(_,i)=>i+1);
    g.players=new Map();
    g.byIndex=new Map();
    g.pendingTrails=[];
    g.goldenNodes=[];
    g.summary=null;
    const now=Date.now();
    g.startedAt=now;
    g.phaseEndsAt=now+room.options.durationSec*1000;
    g.nextGoldenAt=now+terrGoldenFirstSec*1000;

    for(let f=1;f<=factionCount;f++){
      const [ac,ar]=anchors[f-1];
      stampBase(g.ownerGrid,ac,ar,TERR_DEFAULTS.baseHalf,f);
    }
    online.forEach((p,idx)=>{
      const faction=isTeams?(idx%2)+1:idx+1;
      const [ac,ar]=anchors[faction-1];
      const offset=isTeams?((Math.floor(idx/2)%3)-1):0;
      const sc=Math.max(1,Math.min(TERR_GRID.cols-2,ac+offset));
      const sr=ar;
      const pt=cellToWorld(sc,sr);
      const yaw=Math.atan2(pt.x-TERR_GRID.cx,pt.z-TERR_GRID.cz);
      const st={
        id:p.id,name:p.name,pIndex:idx+1,faction,
        teamName:isTeams?(TERR_FACTIONS[faction]?.name||`队伍${faction}`):p.name,
        baseCol:ac,baseRow:ar,lastCol:sc,lastRow:sr,initialized:true,
        spawn:{x:pt.x,z:pt.z,yaw},
        trail:[],trailSet:new Set(),
        respawnUntil:0,respawnCol:ac,respawnRow:ar,respawnPos:{x:pt.x,z:pt.z,yaw},
        cuts:0,deaths:0,bestCapture:0,totalCaptured:0,islandsCaptured:0,
      };
      g.players.set(p.id,st);
      g.byIndex.set(st.pIndex,st);
    });
    g.scores=computeScores(g.ownerGrid,g.goldenNodes,g.factionIds);
    g.timer=setInterval(()=>tickTerritory(room),120);
    g.timer.unref();
    broadcastGameState(room);
    fan(room,{type:'chat-notice',text:`第 ${g.round} 局操场围地博弈开始（${isTeams?'红蓝团战':'自由混战'} · ${Math.round(room.options.durationSec/60)} 分钟）！拉线闭环围吃领地，踩断敌线反杀！`});
  }
  const pendingHugs=new Map();
  const hugNote=(p,why)=>{if(p?.socket)send(p.socket,{type:'hug-note',why})};
  function endHug(invite,reason){
    if(!invite)return;
    clearTimeout(invite.timer);
    pendingHugs.delete(invite.from.id);pendingHugs.delete(invite.to.id);
    if(reason){hugNote(invite.from,reason);hugNote(invite.to,reason)}
  }
  function canMeet(a,b,now){
    return a!==b&&a.hug&&b?.hug&&a.socket&&b.socket&&a.room===b.room&&
      now-a.poseAt<20000&&now-b.poseAt<20000&&closeEnough(a.state,b.state);
  }
  function handleHug(me,msg,now){
    if(!me.hug)return;
    const room=rooms.get(me.room);if(!room)return;
    if(room.mode==='hideseek'&&(room.game?.phase==='hiding'||room.game?.phase==='seeking')){hugNote(me,'unavailable');return}
    if(room.mode==='territory'&&room.game?.phase==='playing'){hugNote(me,'unavailable');return}
    const prior=pendingHugs.get(me.id);
    if(msg.type==='hug-request'){
      if(now-me.lastHug<hugCooldownMs){hugNote(me,'wait');return}
      me.lastHug=now;
      const to=[...room.players.values()].find(p=>p.id===msg.to);
      if(!to||!canMeet(me,to,now)){hugNote(me,'unavailable');return}
      if(prior||pendingHugs.has(to.id)||now<me.poseUntil||now<to.poseUntil){hugNote(me,'busy');return}
      const ticket=randomUUID(),i={from:me,to,ticket,until:now+hugTtlMs};
      i.timer=setTimeout(()=>endHug(i,'expired'),hugTtlMs);i.timer.unref();
      pendingHugs.set(me.id,i);pendingHugs.set(to.id,i);
      send(me.socket,{type:'hug-sent',to:to.id,ticket,ttl:hugTtlMs});
      send(to.socket,{type:'hug-invite',from:me.id,ticket,ttl:hugTtlMs});
      return;
    }
    if(!prior||prior.to!==me||msg.ticket!==prior.ticket){hugNote(me,'unavailable');return}
    if(msg.type==='hug-decline'){endHug(prior,'declined');return}
    if(now>=prior.until||!canMeet(prior.from,me,now)){endHug(prior,'unavailable');return}
    endHug(prior);
    prior.from.poseUntil=me.poseUntil=now+HUG_DURATION;
    for(const p of room.players.values())if(p.hug&&p.socket)
      send(p.socket,{type:'hug-start',a:prior.from.id,b:me.id});
  }
  function leave(socket,code){
    const me=socket.player;if(!me)return;
    socket.player=null;
    const room=rooms.get(me.room);if(!room)return;
    me.socket=null;
    endHug(pendingHugs.get(me.id),'left');
    fan(room,{type:'left',id:me.id});
    const hostChanged=ensureHost(room);
    if(room.mode==='hideseek'){
      if(hostChanged)broadcastGameState(room);
      checkHideSeekIntegrity(room);
    }else if(room.mode==='territory'){
      const st=room.game?.players?.get(me.id);
      if(st&&room.game.phase==='playing'){
        const cleared=clearPlayerTrail(room.game,st);
        if(cleared.length)fan(room,{type:'terr-event',kind:'clear',playerId:me.id,cleared});
      }
      if(hostChanged)broadcastGameState(room);
      checkTerritoryIntegrity(room);
    }
    function release(){
      room.players.delete(me.token);
      occupiedSlots--;
      if(!room.players.size){stopGameTimer(room);rooms.delete(room.code)}
    }
    if(!closing && me.resumable && ![1000,1001,1005].includes(code)){
      console.warn('Player disconnected, reserving slot',code);
      me.expiry=setTimeout(release,resumeMs);
      me.expiry.unref();
    }else release();
  }
  function makeRoom(mode='roam',rawOptions={}){
    let code;
    do{
      code=Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('');
    }while(rooms.has(code));
    const roomMode=mode==='hideseek'?'hideseek':mode==='territory'?'territory':'roam';
    const room={
      code,players:new Map(),mode:roomMode,hostId:null,
      options:roomMode==='hideseek'?normalizeHideOptions(rawOptions):roomMode==='territory'?normalizeTerritoryOptions(rawOptions):null,
      game:roomMode==='hideseek'?{
        phase:'lobby',round:0,startedAt:0,phaseEndsAt:0,lastClueAt:0,
        roles:new Map(),lastSeekers:new Set(),stats:new Map(),summary:null,timer:null,
      }:roomMode==='territory'?{
        phase:'lobby',round:0,startedAt:0,phaseEndsAt:0,nextGoldenAt:0,isTeams:false,
        ownerGrid:new Uint8Array(TERR_GRID.total),trailGrid:new Uint8Array(TERR_GRID.total),
        factionIds:[],players:new Map(),byIndex:new Map(),pendingTrails:[],
        goldenNodes:[],scores:[],summary:null,timer:null,
      }:null,
    };
    rooms.set(code,room);return room;
  }
  function joinRoom(socket,message){
    const code=typeof message.code==='string'?message.code.trim().toUpperCase():'';
    const resume=message.type==='resume';
    const name=safeName(message.name);
    if(!resume&&!name)return fail(socket,'先输入昵称。');
    if(message.type==='create'&&rooms.size>=maxRooms){
      return fail(socket,'房间数量已达上限，请加入已有房间或稍后再试。');
    }
    if(!resume&&occupiedSlots>=maxClients)return fail(socket,'联机人数已达上限，请稍后再试。');
    if(message.type!=='create'&&!codePattern.test(code))return fail(socket,'请输入 6 位房间码。');
    const room=message.type==='create'?makeRoom(message.mode,message.options):rooms.get(code);
    if(!room)return fail(socket,'找不到这个房间，请核对房间码。');
    let player;
    if(resume){
      player=room.players.get(message.token);
      if(!player?.resumable)return fail(socket,'重连已过期，请重新加入房间。');
      console.info('Player connection resumed');
      clearTimeout(player.expiry);
      endHug(pendingHugs.get(player.id),'left');
      player.poseAt=-Infinity;
      // A new connection can arrive before the old TCP connection times out.
      if(player.socket){
        player.socket.player=null;
        player.socket.terminate();
      }
    }else{
      if(room.players.size>=maxPeers)return fail(socket,`这个房间已满（最多 ${maxPeers} 人）。`);
      const taken=new Set([...room.players.values()].map(p=>p.slot));
      let slot=0;
      while(taken.has(slot))slot++;
      player={id:randomUUID(),token:randomUUID(),name,state:null,slot,room:room.code,
        resumable:resumeMs>0&&message.resumable===true,lastChat:-Infinity,lastWhistle:-Infinity,lastHug:-Infinity,poseAt:-Infinity,poseUntil:0};
      room.players.set(player.token,player);
      occupiedSlots++;
    }
    player.hug=Array.isArray(message.features)&&message.features.includes(HUG_CAP);
    if(skinNames.has(message.skin))player.skin=message.skin;
    player.socket=socket;
    socket.player=player;
    const hostAssigned=ensureHost(room);
    if(room.mode==='hideseek'&&room.game&&(room.game.phase==='hiding'||room.game.phase==='seeking')&&!room.game.roles.has(player.id)){
      room.game.roles.set(player.id,'spectator');
    }
    const peers=[];
    for(const other of room.players.values()){
      if(other===player||!other.socket)continue;
      const {id,name:peerName,state,skin}=other;
      peers.push({id,name:peerName,state:canSeePose(room,player.id,id)?state:null,skin,hug:!!other.hug});
    }
    send(socket,{type:'joined',id:player.id,selfId:player.id,features:[HUG_CAP],hugReach:HUG_REACH,hugDuration:HUG_DURATION,
      code:room.code,peers,slot:player.slot,maxPeers,resumeMs,heartbeatMs,syncHz,
      mode:room.mode,hostId:room.hostId,options:room.options,game:gameSnapshot(room),
      token:player.resumable?player.token:undefined});
    for(const other of room.players.values()){
      if(other===player||!other.socket)continue;
      send(other.socket,{type:'peer',id:player.id,name:player.name,state:canSeePose(room,other.id,player.id)?player.state:null,skin:player.skin,hug:player.hug});
    }
    if((room.mode==='hideseek'||room.mode==='territory')&&(hostAssigned||(room.game&&(room.game.phase==='hiding'||room.game.phase==='seeking'||room.game.phase==='playing')))){
      broadcastGameState(room);
    }
  }
  server.on('upgrade',(req,socket,head)=>{
    const reject=(status,reason)=>socket.end('HTTP/1.1 '+status+' '+reason+'\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    if(req.url!=='/play'){reject(404,'Not Found');return}
    if(ws.clients.size>=maxClients){reject(503,'Service Unavailable');return}
    try{
      const origin=new URL(req.headers.origin);
      if(!['http:','https:'].includes(origin.protocol)||origin.host!==req.headers.host)
        {reject(403,'Forbidden');return}
    }catch{reject(403,'Forbidden');return}
    ws.handleUpgrade(req,socket,head,client=>ws.emit('connection',client));
  });
  ws.on('connection',socket=>{
    socket.alive=true;
    socket.on('pong',()=>{socket.alive=true});
    const idle=setTimeout(()=>{if(!socket.player)socket.close(1000,'Join timeout')},15000);idle.unref();
    let windowTime=0,count=0,poses=0;
    socket.on('message',(data,binary)=>{
      if(binary)return;
      const now=Date.now();
      if(now-windowTime>=1000){windowTime=now;count=0;poses=0}
      if(++count>Math.max(26,syncHz+10))return;
      let message;
      try{message=JSON.parse(data.toString())}catch{return}
      if(!message||typeof message!=='object')return;
      if(['create','join','resume'].includes(message.type)){
        if(socket.player)return;
        joinRoom(socket,message);
        if(socket.player)clearTimeout(idle);
      }else if(message.type==='skin'&&socket.player){
        const me=socket.player;
        if(!skinNames.has(message.skin)||me.skin===message.skin)return;
        me.skin=message.skin;
        const room=rooms.get(me.room);
        if(room)fan(room,{type:'skin',id:me.id,skin:me.skin},socket);
      }else if(message.type==='chat'&&socket.player){
        const text=chatText(message.text);if(!text)return;
        const {room:code,name,id}=socket.player, room=rooms.get(code);
        if(room?.mode==='hideseek'&&room.game&&(room.game.phase==='hiding'||room.game.phase==='seeking')&&room.game.roles.get(id)==='spectator'){
          send(socket,{type:'chat-notice',text:'观战中禁止发送消息。'});return;
        }
        if(now-socket.player.lastChat<chatIntervalMs){send(socket,{type:'chat-notice',text:'发得太快了，请稍等一下。'});return}
        socket.player.lastChat=now;
        if(room)fan(room,{type:'chat',name,text});
      }else if(socket.player&&['hug-request','hug-accept','hug-decline'].includes(message.type)){
        handleHug(socket.player,message,now);
      }else if(message.type==='pose'&&socket.player){
        if(++poses>syncHz)return;
        const state=pose(message.state);if(!state)return;
        const me=socket.player;me.state=state;me.poseAt=now;
        const room=rooms.get(me.room);if(!room)return;
        if(room.mode==='hideseek'&&room.game?.phase==='seeking'){
          const st=room.game.stats.get(me.id);
          if(st){
            st.lastZone=zoneAt(state[0],state[2]).name;
            if(Math.hypot(state[0]-st.lastX,state[2]-st.lastZ)>1.6){
              st.lastMoveAt=now;st.lastX=state[0];st.lastZ=state[2];
            }
          }
        }
        if(room.mode==='territory'&&room.game?.phase==='playing'){
          handleTerritoryStep(room,me,state,now);
        }
        if(room.mode==='hideseek'&&room.game?.phase==='hiding'&&room.game.roles.get(me.id)==='hider'){
          const raw=JSON.stringify({type:'pose',id:me.id,state});
          for(const other of room.players.values()){
            if(other.socket&&other.socket!==socket&&canSeePose(room,other.id,me.id))sendRaw(other.socket,raw);
          }
        }else{
          fan(room,{type:'pose',id:me.id,state},socket);
        }
      }else if(message.type==='game-config'&&socket.player){
        const me=socket.player,room=rooms.get(me.room);
        if(!room||room.hostId!==me.id)return;
        if(room.mode==='hideseek'){
          if(room.game.phase==='hiding'||room.game.phase==='seeking')return;
          room.options=normalizeHideOptions(message.options||message);
          broadcastGameState(room);
        }else if(room.mode==='territory'){
          if(room.game.phase==='playing')return;
          room.options=normalizeTerritoryOptions(message.options||message);
          broadcastGameState(room);
        }
      }else if(message.type==='game-start'&&socket.player){
        const me=socket.player,room=rooms.get(me.room);
        if(room?.mode==='hideseek')startHideSeek(room,me);
        else if(room?.mode==='territory')startTerritory(room,me);
      }else if(message.type==='game-stop'&&socket.player){
        const me=socket.player,room=rooms.get(me.room);
        if(!room||room.hostId!==me.id)return;
        if(room.mode==='hideseek'){
          stopGameTimer(room);
          room.game.phase='lobby';room.game.phaseEndsAt=0;room.game.roles.clear();room.game.summary=null;
          broadcastGameState(room);
          fan(room,{type:'chat-notice',text:'房主已结束躲猫猫，返回房间大厅。'});
        }else if(room.mode==='territory'){
          stopGameTimer(room);
          room.game.phase='lobby';room.game.phaseEndsAt=0;room.game.players.clear();room.game.byIndex.clear();
          room.game.pendingTrails.length=0;room.game.goldenNodes=[];room.game.scores=[];room.game.summary=null;
          room.game.ownerGrid.fill(0);room.game.trailGrid.fill(0);
          broadcastGameState(room);
          fan(room,{type:'chat-notice',text:'房主已结束操场围地博弈，返回房间大厅。'});
        }
      }else if(message.type==='game-tag'&&socket.player){
        const me=socket.player,room=rooms.get(me.room);
        if(!room||room.mode!=='hideseek'||room.game?.phase!=='seeking')return;
        if(room.game.roles.get(me.id)!=='seeker')return;
        const targetId=typeof message.targetId==='string'?message.targetId:'';
        if(!targetId||room.game.roles.get(targetId)!=='hider')return;
        let target=null;
        for(const p of room.players.values())if(p.id===targetId&&p.socket){target=p;break}
        if(!target||!me.state||!target.state)return;
        const dist=Math.hypot(me.state[0]-target.state[0],(me.state[1]-target.state[1])*.8,me.state[2]-target.state[2]);
        if(dist>HIDE_DEFAULTS.tagReachServer)return;
        const infected=room.options.caughtMode==='infect';
        room.game.roles.set(target.id,infected?'seeker':'spectator');
        const seekerStat=room.game.stats.get(me.id);
        if(seekerStat)seekerStat.tags++;
        const targetStat=room.game.stats.get(target.id);
        const zoneName=zoneAt(target.state[0],target.state[2]).name;
        if(targetStat){targetStat.caughtAt=now;targetStat.lastZone=zoneName;targetStat.tauntPendingUntil=0}
        fan(room,{type:'game-tagged',seekerId:me.id,seekerName:me.name,targetId:target.id,targetName:target.name,zoneName,infected});
        fan(room,{type:'chat-notice',text:`${me.name} 在「${zoneName}」抓住了 ${target.name}！${infected?'（已转为巡查员）':'（进入观战）'}`});
        const remainingHiders=onlinePlayersOf(room).filter(p=>room.game.roles.get(p.id)==='hider').length;
        if(!remainingHiders){
          endHideSeek(room,'seekers','所有躲藏者均已被找到！');
        }else{
          broadcastGameState(room);
        }
      }else if(message.type==='game-whistle'&&socket.player){
        const me=socket.player,room=rooms.get(me.room);
        if(!room||room.mode!=='hideseek'||room.game?.phase!=='seeking')return;
        if(room.game.roles.get(me.id)!=='hider'||!me.state)return;
        if(now-(me.lastWhistle??-Infinity)<HIDE_DEFAULTS.whistleCooldownMs)return;
        me.lastWhistle=now;
        const st=room.game.stats.get(me.id);
        if(st){st.whistles++;st.tauntPendingUntil=now+HIDE_DEFAULTS.tauntSurviveMs}
        const z=zoneAt(me.state[0],me.state[2]);
        fan(room,{type:'game-clue',kind:'taunt',zones:[z.id],zoneNames:[z.name],
          ripples:[{x:me.state[0],y:me.state[1],z:me.state[2],strong:true}],
          text:`有人在「${z.name}」挑衅地吹了一声响亮口哨！`});
      }
    });
    socket.on('error',error=>console.warn('WebSocket error',error.code));
    socket.on('close',code=>{clearTimeout(idle);leave(socket,code)});
  });
  const heartbeat=setInterval(()=>{
    for(const socket of ws.clients){
      if(!socket.alive){socket.terminate();continue}
      socket.alive=false;socket.ping();
      if(socket.player?.resumable)send(socket,{type:'heartbeat'});
    }
  },heartbeatMs);
  heartbeat.unref();
  return {server, close(){
    closing=true;
    for(const i of new Set(pendingHugs.values()))endHug(i);
    clearInterval(heartbeat);
    for(const room of rooms.values()){
      stopGameTimer(room);
      for(const player of room.players.values())clearTimeout(player.expiry);
    }
    for(const client of ws.clients)client.terminate();
    ws.close();
    return new Promise(resolve=>server.close(resolve));
  }};
}
