import assert from 'node:assert/strict';
import {once} from 'node:events';
import {WebSocket} from 'ws';
import {createCampusServer} from './server.mjs';

const app=createCampusServer();
const {server}=app;
server.listen(0,'127.0.0.1');
await once(server,'listening');
const host='127.0.0.1:'+server.address().port;
const origin='http://'+host;
const url='ws://'+host+'/play';
const sockets=[];
async function open(nameOrigin=origin){
  const socket=new WebSocket(url,{origin:nameOrigin});
  socket.on('error',()=>{});
  sockets.push(socket);
  const messages=[],pending=new Set();
  socket.on('message',data=>{
    const p=JSON.parse(data.toString());messages.push(p);
    for(const notify of pending)notify();
  });
  await once(socket,'open');
  return {
    socket,messages,
    send:p=>socket.send(JSON.stringify(p)),
    wait(type){
      return new Promise((resolve,reject)=>{
        let timer;
        function fire(){
          const i=messages.findIndex(p=>p.type===type);
          if(i<0)return;
          pending.delete(fire);clearTimeout(timer);resolve(messages.splice(i,1)[0]);
        }
        pending.add(fire);timer=setTimeout(()=>{pending.delete(fire);reject(new Error('No '+type+' message'))},1800);fire();
      });
    }
  };
}
try{
  const head=await fetch(origin+'/',{method:'HEAD'});assert.equal(head.status,200);
  assert.equal((await fetch(origin+'/server.mjs')).status,404);
  const denied=new WebSocket(url,{origin:'https://example.invalid'});
  sockets.push(denied);
  denied.on('error',()=>{});
  assert.equal(await new Promise(resolve=>denied.on('unexpected-response',(_,res)=>{res.resume();resolve(res.statusCode)})),403);
  const a=await open(),b=await open(),c=await open();
  a.send({type:'create',name:'甲'});const first=await a.wait('joined');
  assert.match(first.code,/^[2-9A-HJ-NP-Z]{6}$/);
  assert.deepEqual(first.peers,[]);assert.equal(first.slot,0);
  b.send({type:'join',name:'乙',code:first.code});
  const second=await b.wait('joined');
  assert.equal(second.code,first.code);assert.equal(second.slot,1);
  assert.equal(second.peers[0].name,'甲');
  const bPeer=await a.wait('peer');assert.equal(bPeer.name,'乙');
  c.send({type:'create',name:'丙'});const other=await c.wait('joined');
  assert.notEqual(other.code,first.code);assert.deepEqual(other.peers,[]);
  const state=[-1,4.42,-94,.25,3,.4,-1,1,1];
  b.send({type:'pose',state});
  assert.deepEqual(await a.wait('pose'),{type:'pose',id:bPeer.id,state});
  const seated=[77.22,-.01,-98.82,-Math.PI/2,0,0,-1,0,1,1];
  b.send({type:'pose',state:seated});
  assert.deepEqual(await a.wait('pose'),{type:'pose',id:bPeer.id,state:seated},'seated player stays visible');
  b.send({type:'pose',state});
  assert.deepEqual(await a.wait('pose'),{type:'pose',id:bPeer.id,state},'standing clears the seated flag');
  b.send({type:'chat',name:'伪造昵称',text:'  你好 世界！ <b>字面文本</b>  '});
  const line={type:'chat',name:'乙',text:'你好 世界！ <b>字面文本</b>'};
  assert.deepEqual(await a.wait('chat'),line);
  assert.deepEqual(await b.wait('chat'),line,'sender sees its own message');
  b.send({type:'chat',text:'too soon'});
  assert.match((await b.wait('chat-notice')).text,/太快/);
  b.socket.close();
  assert.equal((await a.wait('left')).id,bPeer.id);
  assert.equal(c.messages.some(m=>['pose','peer','left','chat'].includes(m.type)),false,'must isolate rooms');
  a.socket.close();await once(a.socket,'close');
  c.socket.close();await once(c.socket,'close');
  const d=await open();d.send({type:'join',name:'丁',code:first.code});
  assert.match((await d.wait('error')).message,/找不到/);
  console.log('Multiplayer: serves offline entry, creates and joins rooms, relays movement and chat, rate-limits chat, isolates rooms, removes players, and clears empty rooms.');
}finally{
  for(const socket of sockets)if(socket.readyState!==WebSocket.CLOSED)socket.terminate();
  await app.close();
}
