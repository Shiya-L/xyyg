import {createServer} from 'node:http';
import {readFile, stat} from 'node:fs/promises';
import {createHash, randomInt, randomUUID} from 'node:crypto';
import {extname, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {WebSocket, WebSocketServer} from 'ws';

const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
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
function chatText(value){
  if(typeof value!=='string')return '';
  return value.replace(/[\p{Cc}\p{Zl}\p{Zp}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu,' ').trim().slice(0,160).replace(/[\uD800-\uDBFF]$/u,'');
}
function pose(value){
  if(!Array.isArray(value)||![9,10].includes(value.length)||!value.every(Number.isFinite))return null;
  const [x,y,z,yaw,phase,motion,jump,fly,visible,sitting=0]=value;
  if(x<-280||x>305||y<-.1||y>92||z<-445||z>25||Math.abs(yaw)>Math.PI+.001||
     phase<0||phase>2*Math.PI+.001||motion<0||motion>1||jump< -1||jump>1||
     ![0,1].includes(fly)||![0,1].includes(visible)||![0,1].includes(sitting)||
     (sitting&&(!visible||fly||jump!==-1)))return null;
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

export function createCampusServer(options={}){
  const {root=new URL('./dist',import.meta.url),maxClients,maxRooms,maxPeers,
    resumeMs,heartbeatMs,chatIntervalMs,syncHz}={...readSettings({}),...options};
  const rootDir=toFsPath(root);
  const assetsDir=resolve(rootDir,'assets');
  const fileCache=new Map();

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
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'}).end();return}
    const pathname=req.url?.split('?')[0]??'';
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
  function leave(socket,code){
    const me=socket.player;if(!me)return;
    socket.player=null;
    const room=rooms.get(me.room);if(!room)return;
    me.socket=null;
    fan(room,{type:'left',id:me.id});
    function release(){
      room.players.delete(me.token);
      occupiedSlots--;
      if(!room.players.size)rooms.delete(room.code);
    }
    if(!closing && me.resumable && ![1000,1001,1005].includes(code)){
      console.warn('Player disconnected, reserving slot',code);
      me.expiry=setTimeout(release,resumeMs);
      me.expiry.unref();
    }else release();
  }
  function makeRoom(){
    let code;
    do{
      code=Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('');
    }while(rooms.has(code));
    const room={code,players:new Map()};rooms.set(code,room);return room;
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
    const room=message.type==='create'?makeRoom():rooms.get(code);
    if(!room)return fail(socket,'找不到这个房间，请核对房间码。');
    let player;
    if(resume){
      player=room.players.get(message.token);
      if(!player?.resumable)return fail(socket,'重连已过期，请重新加入房间。');
      console.info('Player connection resumed');
      clearTimeout(player.expiry);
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
        resumable:resumeMs>0&&message.resumable===true,lastChat:-Infinity};
      room.players.set(player.token,player);
      occupiedSlots++;
    }
    player.socket=socket;
    socket.player=player;
    const peers=[];
    for(const other of room.players.values()){
      if(other===player||!other.socket)continue;
      const {id,name,state}=other;
      peers.push({id,name,state});
    }
    send(socket,{type:'joined',code:room.code,peers,slot:player.slot,maxPeers,resumeMs,heartbeatMs,syncHz,
      token:player.resumable?player.token:undefined});
    fan(room,{type:'peer',id:player.id,name:player.name,state:player.state},socket);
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
      }else if(message.type==='chat'&&socket.player){
        const text=chatText(message.text);if(!text)return;
        if(now-socket.player.lastChat<chatIntervalMs){send(socket,{type:'chat-notice',text:'发得太快了，请稍等一下。'});return}
        socket.player.lastChat=now;
        const {room:code,name}=socket.player, room=rooms.get(code);
        if(room)fan(room,{type:'chat',name,text});
      }else if(message.type==='pose'&&socket.player){
        if(++poses>syncHz)return;
        const state=pose(message.state);if(!state)return;
        const me=socket.player;me.state=state;
        const room=rooms.get(me.room);if(room)fan(room,{type:'pose',id:me.id,state},socket);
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
    clearInterval(heartbeat);
    for(const room of rooms.values()){
      for(const player of room.players.values())clearTimeout(player.expiry);
    }
    for(const client of ws.clients)client.terminate();
    ws.close();
    return new Promise(resolve=>server.close(resolve));
  }};
}
