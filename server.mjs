import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomInt, randomUUID} from 'node:crypto';
import {WebSocket, WebSocketServer} from 'ws';

const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const codePattern=/^[2-9A-HJ-NP-Z]{6}$/;
const MAX_PEERS=8, MAX_CLIENTS=64;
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

export function createCampusServer({asset=new URL('./index.html',import.meta.url)}={}){
  const rooms=new Map();
  const server=createServer(async(req,res)=>{
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'}).end();return}
    if(!['/','/index.html'].includes(req.url?.split('?')[0])){res.writeHead(404).end();return}
    try{
      const html=await readFile(asset);
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':html.length,
        'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'});
      res.end(req.method==='HEAD'?undefined:html);
    }catch{
      res.writeHead(503,{'Content-Type':'text/plain; charset=utf-8'}).end('请先在项目目录运行 npm run build。');
    }
  });
  const ws=new WebSocketServer({noServer:true, maxPayload:1024, perMessageDeflate:false});
  const send=(socket,p)=>{if(socket.readyState===WebSocket.OPEN&&socket.bufferedAmount<32768)socket.send(JSON.stringify(p))};
  const fail=(socket,message)=>send(socket,{type:'error',message});
  const fan=(room,p,except)=>{for(const socket of room.clients)if(socket!==except)send(socket,p)};
  function leave(socket){
    const me=socket.player;if(!me)return;
    socket.player=null;
    const room=rooms.get(me.room);if(!room)return;
    room.clients.delete(socket);
    if(room.clients.size)fan(room,{type:'left',id:me.id});
    else rooms.delete(me.room);
  }
  function makeRoom(){
    let code;
    do{
      code=Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('');
    }while(rooms.has(code));
    const room={code,clients:new Set()};rooms.set(code,room);return room;
  }
  server.on('upgrade',(req,socket,head)=>{
    const reject=(status,reason)=>socket.end('HTTP/1.1 '+status+' '+reason+'\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    if(req.url!=='/play'){reject(404,'Not Found');return}
    if(ws.clients.size>=MAX_CLIENTS){reject(503,'Service Unavailable');return}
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
    let windowTime=0,count=0,lastChat=-Infinity;
    socket.on('message',(data,binary)=>{
      if(binary)return;
      const now=Date.now();
      if(now-windowTime>=1000){windowTime=now;count=0}
      if(++count>26)return;
      let message;
      try{message=JSON.parse(data.toString())}catch{return}
      if(!message||typeof message!=='object')return;
      if(message.type==='create'||message.type==='join'){
        if(socket.player)return;
        const name=safeName(message.name);
        if(!name){fail(socket,'先输入昵称。');return}
        const code=typeof message.code==='string'?message.code.trim().toUpperCase():'';
        const room=message.type==='create'?makeRoom():codePattern.test(code)?rooms.get(code):null;
        if(!room){fail(socket,'找不到这个房间，请核对房间码。');return}
        if(room.clients.size>=MAX_PEERS){fail(socket,'这个房间已满（最多 8 人）。');return}
        clearTimeout(idle);
        const peers=[...room.clients].map(s=>{const {id,name,state}=s.player;return {id,name,state}});
        const slot=[...room.clients].reduce((taken,s)=>taken|(1<<s.player.slot),0);
        let n=0;while(slot&(1<<n))n++;
        socket.player={id:randomUUID(),name,state:null,slot:n,room:room.code};
        room.clients.add(socket);
        send(socket,{type:'joined',code:room.code,peers,slot:n});
        fan(room,{type:'peer',id:socket.player.id,name},socket);
      }else if(message.type==='chat'&&socket.player){
        const text=chatText(message.text);if(!text)return;
        if(now-lastChat<650){send(socket,{type:'chat-notice',text:'发得太快了，请稍等一下。'});return}
        lastChat=now;
        const {room:code,name}=socket.player, room=rooms.get(code);
        if(room)fan(room,{type:'chat',name,text});
      }else if(message.type==='pose'&&socket.player){
        const state=pose(message.state);if(!state)return;
        const me=socket.player;me.state=state;
        const room=rooms.get(me.room);if(room)fan(room,{type:'pose',id:me.id,state},socket);
      }
    });
    socket.on('error',()=>{});
    socket.on('close',()=>{clearTimeout(idle);leave(socket)});
  });
  const heartbeat=setInterval(()=>{
    for(const socket of ws.clients){
      if(!socket.alive){socket.terminate();continue}
      socket.alive=false;socket.ping();
    }
  },15000);
  heartbeat.unref();
  return {server, close(){
    clearInterval(heartbeat);
    for(const client of ws.clients)client.terminate();
    ws.close();
    return new Promise(resolve=>server.close(resolve));
  }};
}
