import assert from 'node:assert/strict';
import {once} from 'node:events';
import {WebSocket} from 'ws';
import {createCampusServer,readSettings} from './server.mjs';

const settings=readSettings({
  MAX_CLIENTS:'12',MAX_ROOMS:'2',MAX_PEERS:'2',RESUME_MS:'600',
  HEARTBEAT_MS:'1000',CHAT_INTERVAL_MS:'1500',SYNC_HZ:'30'
});
assert.throws(()=>readSettings({MAX_ROOMS:'0'}),/MAX_ROOMS/);
assert.throws(()=>readSettings({MAX_CLIENTS:'2',MAX_PEERS:'3'}),/MAX_PEERS/);
assert.throws(()=>readSettings({HEARTBEAT_MS:'99999'}),/HEARTBEAT_MS/);
assert.throws(()=>readSettings({SYNC_HZ:'bad'}),/SYNC_HZ/);
assert.throws(()=>readSettings({MAX_ROOM:'10'},{strict:true}),/MAX_ROOM/);
const app=createCampusServer({...settings,hugTtlMs:220,hugCooldownMs:20});
const {server}=app;
server.listen(0,'127.0.0.1');
await once(server,'listening');
const host='127.0.0.1:'+server.address().port;
const origin='http://'+host;
const url='ws://'+host+'/play';
const sockets=[];
async function health(){
  const response=await fetch(origin+'/health');
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  return response.json();
}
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
  const initial=await health();
  assert.equal(initial.rooms,0);
  assert.equal(initial.maxRooms,2);
  assert.equal(initial.maxClients,12);
  assert.equal(initial.chatIntervalMs,1500);
  assert.equal(initial.syncHz,30);
  assert.equal((await fetch(origin+'/health',{headers:{'X-Forwarded-For':'192.0.2.1'}})).status,404);
  assert.equal((await fetch(origin+'/server.mjs')).status,404);
  const denied=new WebSocket(url,{origin:'https://example.invalid'});
  sockets.push(denied);
  denied.on('error',()=>{});
  assert.equal(await new Promise(resolve=>denied.on('unexpected-response',(_,res)=>{res.resume();resolve(res.statusCode)})),403);
  const a=await open(),b=await open(),c=await open();
  a.send({type:'create',name:'甲',skin:'summer'});const first=await a.wait('joined');
  assert.equal(first.heartbeatMs,1000);
  assert.equal(first.resumeMs,600);
  assert.equal(first.syncHz,30);
  assert.match(first.code,/^[2-9A-HJ-NP-Z]{6}$/);
  assert.deepEqual(first.peers,[]);assert.equal(first.slot,0);
  c.send({type:'create',name:'丙'});const other=await c.wait('joined');
  assert.notEqual(other.code,first.code);assert.deepEqual(other.peers,[]);
  b.send({type:'create',name:'乙'});
  assert.match((await b.wait('error')).message,/房间数量已达上限/);
  assert.equal((await health()).rooms,2);
  b.send({type:'join',name:'乙',code:first.code});
  const second=await b.wait('joined');
  assert.equal(second.code,first.code);assert.equal(second.slot,1);
  assert.equal(second.peers[0].name,'甲');assert.equal(second.peers[0].skin,'summer');
  const bPeer=await a.wait('peer');assert.equal(bPeer.name,'乙');
  b.send({type:'skin',skin:'winter'});
  assert.deepEqual(await a.wait('skin'),{type:'skin',id:bPeer.id,skin:'winter'});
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
  assert.equal(c.messages.some(m=>['pose','peer','left','chat','skin'].includes(m.type)),false,'must isolate rooms');
  a.socket.close();await once(a.socket,'close');
  c.socket.close();await once(c.socket,'close');
  const d=await open();d.send({type:'join',name:'丁',code:first.code});
  assert.match((await d.wait('error')).message,/找不到/);
  {
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  const ha=await open(),hb=await open(),hc=await open(),cap={features:['hug-v1']};
  ha.send({type:'create',name:'A',...cap});const A=await ha.wait('joined');
  hb.send({type:'join',name:'B',code:A.code,...cap});const B=await hb.wait('joined');
  assert.equal((await ha.wait('peer')).hug,true);assert.equal(B.peers[0].hug,true);
  hc.send({type:'create',name:'C',...cap});const C=await hc.wait('joined');
  const put=async(socket,watch,x)=>{socket.send({type:'pose',state:[x,0,-97,0,0,0,-1,0,1]});await watch.wait('pose')};
  const request=async(id=B.id)=>{await delay(25);ha.send({type:'hug-request',to:id})};
  await put(ha,hb,0);await put(hb,ha,4);
  for(const id of [A.id,C.id,B.id]){await request(id);assert.equal((await ha.wait('hug-note')).why,'unavailable')}
  await put(hb,ha,1);
  const invite=async()=>{await request();const a=await ha.wait('hug-sent'),b=await hb.wait('hug-invite');assert.equal(a.ticket,b.ticket);return b.ticket};
  const expired=await invite();
  assert.equal((await hb.wait('hug-note')).why,'expired');
  assert.equal((await ha.wait('hug-note')).why,'expired');
  hb.send({type:'hug-accept',ticket:expired});assert.equal((await hb.wait('hug-note')).why,'unavailable');
  let ticket=await invite();hb.send({type:'hug-decline',ticket});assert.equal((await ha.wait('hug-note')).why,'declined');await hb.wait('hug-note');
  ticket=await invite();await put(hb,ha,4);hb.send({type:'hug-accept',ticket});assert.equal((await ha.wait('hug-note')).why,'unavailable');await hb.wait('hug-note');
  await put(hb,ha,1);ticket=await invite();
  ha.send({type:'hug-accept',ticket});assert.equal((await ha.wait('hug-note')).why,'unavailable');
  hb.send({type:'hug-accept',ticket});const dual={type:'hug-start',a:A.id,b:B.id};
  assert.deepEqual(await ha.wait('hug-start'),dual);assert.deepEqual(await hb.wait('hug-start'),dual);
  assert.ok(!hc.messages.some(m=>m.type.startsWith('hug')),'outsider cannot see invitations or accepted gestures');
  hb.send({type:'hug-accept',ticket});assert.equal((await hb.wait('hug-note')).why,'unavailable','replay not accepted');
  for(const member of [ha,hb,hc]){const wait=once(member.socket,'close');member.socket.close(1000);await wait}
  const p=await open(),q=await open();
  p.send({type:'create',name:'P',...cap});const P=await p.wait('joined');
  q.send({type:'join',name:'Q',code:P.code,...cap});const Q=await q.wait('joined');await p.wait('peer');
  await put(p,q,0);await put(q,p,1);
  p.send({type:'hug-request',to:Q.id});await p.wait('hug-sent');await q.wait('hug-invite');
  p.send({type:'hug-request',to:Q.id});assert.equal((await p.wait('hug-note')).why,'wait');
  q.socket.close();assert.equal((await p.wait('hug-note')).why,'left');await p.wait('left');
  const legacy=await open();legacy.send({type:'join',name:'legacy',code:P.code});await legacy.wait('joined');const l=await p.wait('peer');
  assert.equal(l.hug,false);await put(legacy,p,1);await delay(25);p.send({type:'hug-request',to:l.id});assert.equal((await p.wait('hug-note')).why,'unavailable');
  for(const member of [legacy,p]){const wait=once(member.socket,'close');member.socket.close(1000);await wait}
  console.log('Hugs: grounded and nearby, two-person acceptance, reference-bound nonce, timed expiry, decline, disconnect, cooldown, replay rejection, room isolation, legacy compatibility.');
  }
  const owner=await open();
  owner.send({type:'create',name:'房主',resumable:true});
  const room=await owner.wait('joined');
  assert.ok(room.token);
  assert.equal(room.maxPeers,2);
  const guest=await open();
  guest.send({type:'join',name:'来客',code:room.code,resumable:true});
  const ticket=await guest.wait('joined');
  assert.equal(ticket.peers[0].token,undefined);
  const oldPeer=await owner.wait('peer');
  assert.equal(oldPeer.token,undefined);
  guest.send({type:'pose',state:seated});
  await owner.wait('pose');
  guest.socket.terminate();
  await owner.wait('left');
  const offline=await health();
  assert.equal(offline.onlinePlayers,1);
  assert.equal(offline.reservedSlots,1);
  assert.equal(offline.rooms,1);
  assert.ok(offline.connections>offline.onlinePlayers);
  assert.ok(offline.memoryMB>0);
  d.send({type:'resume',code:room.code,token:'wrong'});
  assert.match((await d.wait('error')).message,/过期/);
  d.send({type:'join',name:'占位',code:room.code});
  assert.match((await d.wait('error')).message,/已满/);
  const resume={type:'resume',code:room.code,token:ticket.token};
  d.send(resume);
  assert.equal((await d.wait('joined')).slot,ticket.slot);
  const back=await owner.wait('peer');
  assert.equal(back.id,oldPeer.id);
  assert.deepEqual(back.state,seated);
  const replacement=await open();
  const oldClosed=once(d.socket,'close');
  replacement.send(resume);
  await replacement.wait('joined');
  await oldClosed;
  assert.equal((await health()).onlinePlayers,2);
  replacement.send({type:'pose',state});
  assert.equal((await owner.wait('pose')).id,oldPeer.id);
  replacement.socket.close(1000);
  await owner.wait('left');
  assert.equal((await health()).reservedSlots,0);
  owner.socket.terminate();
  await once(owner.socket,'close');
  await new Promise(resolve=>setTimeout(resolve,750));
  assert.equal((await health()).rooms,0,'last disconnected player must expire');
  console.log('Health, private reconnect tokens, seat reservation, replacement and expiry passed.');
  console.log('Multiplayer: serves offline entry, creates and joins rooms, relays movement and chat, rate-limits chat, isolates rooms, removes players, and clears empty rooms.');
}finally{
  for(const socket of sockets)if(socket.readyState!==WebSocket.CLOSED)socket.terminate();
  await app.close();
}
