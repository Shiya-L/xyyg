import assert from 'node:assert/strict';
import {once} from 'node:events';
import {WebSocket} from 'ws';
import {createCampusServer,readAssistantConfig,readSettings} from './server.mjs';
import {TERR_GRID,cellIndex,cellToWorld,stampBase,resolveEnclosure,encodeGrid,decodeGrid,rasterizeStep,normalizeTerritoryOptions} from './src/territory-rules.js';

const settings=readSettings({
  MAX_CLIENTS:'12',MAX_ROOMS:'2',MAX_PEERS:'2',RESUME_MS:'600',
  HEARTBEAT_MS:'1000',CHAT_INTERVAL_MS:'1500',SYNC_HZ:'30'
});
assert.throws(()=>readSettings({MAX_ROOMS:'0'}),/MAX_ROOMS/);
assert.throws(()=>readSettings({MAX_CLIENTS:'2',MAX_PEERS:'3'}),/MAX_PEERS/);
assert.throws(()=>readSettings({HEARTBEAT_MS:'99999'}),/HEARTBEAT_MS/);
assert.throws(()=>readSettings({SYNC_HZ:'bad'}),/SYNC_HZ/);
assert.throws(()=>readSettings({MAX_ROOM:'10'},{strict:true}),/MAX_ROOM/);
const app=createCampusServer({...settings,guestbookFile:null,guestbookIntervalMs:50,hugTtlMs:220,hugCooldownMs:20});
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
  const home=await fetch(origin+'/');
  assert.equal(home.status,200);
  assert.equal(home.headers.get('cache-control'),'no-cache');
  const etag=home.headers.get('etag');
  assert.ok(etag,'index.html must include ETag');
  const homeHtml=await home.text();
  const revalidated=await fetch(origin+'/',{headers:{'If-None-Match':etag}});
  assert.equal(revalidated.status,304);
  const cssMatch=homeHtml.match(/href="(assets\/style-[^"]+\.css)"/);
  assert.ok(cssMatch,'index.html must reference hashed CSS asset');
  const cssRes=await fetch(origin+'/'+cssMatch[1]);
  assert.equal(cssRes.status,200);
  assert.match(cssRes.headers.get('cache-control')||'',/immutable/);
  assert.equal((await fetch(origin+'/assets/../server.mjs')).status,404);
  assert.equal((await fetch(origin+'/'+cssMatch[1]+'.gz')).status,404);
  const initial=await health();
  assert.equal(initial.rooms,0);
  assert.equal(initial.maxRooms,2);
  assert.equal(initial.maxClients,12);
  assert.equal(initial.chatIntervalMs,1500);
  assert.equal(initial.syncHz,30);
  assert.equal((await fetch(origin+'/health',{headers:{'X-Forwarded-For':'192.0.2.1'}})).status,404);
  assert.equal((await fetch(origin+'/server.mjs')).status,404);
  const status0=await (await fetch(origin+'/api/campus-status')).json();
  assert.equal(status0.onlinePlayers,0);
  assert.deepEqual(status0.rooms,[]);
  const gb0=await (await fetch(origin+'/api/guestbook')).json();
  assert.equal(gb0.entries.length,0,'guestbook starts empty without default seed messages');
  assert.equal(gb0.total,0);
  assert.deepEqual(gb0.years,[]);
  const gbBad=await fetch(origin+'/api/guestbook',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'测试',year:'bad',message:'hello'})});
  assert.equal(gbBad.status,400);
  const gbPost=await fetch(origin+'/api/guestbook',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'学长甲',year:'2020届',className:'高三(19)班',message:'祝母校越来越好！'})});
  assert.equal(gbPost.status,201);
  const gbFiltered=await (await fetch(origin+'/api/guestbook?year='+encodeURIComponent('2020届')+'&class=19')).json();
  assert.equal(gbFiltered.entries.length,1);
  assert.equal(gbFiltered.entries[0].name,'学长甲');
  const gbFast=await fetch(origin+'/api/guestbook',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'学长甲',year:'2020届',message:'连发测试'})});
  assert.equal(gbFast.status,429);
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
  const liveStatus=await (await fetch(origin+'/api/campus-status')).json();
  assert.equal(liveStatus.onlinePlayers,3);
  assert.equal(liveStatus.roomCount,2);
  assert.equal(liveStatus.rooms[0].code,first.code);
  assert.equal(liveStatus.rooms[0].players,2);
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

// Hide-and-Seek room mode tests (fast hideSec=0.45s for quick CI verification)
const hsApp=createCampusServer({...readSettings({MAX_CLIENTS:'12',MAX_ROOMS:'2',MAX_PEERS:'4',RESUME_MS:'600',HEARTBEAT_MS:'1000',CHAT_INTERVAL_MS:'100',SYNC_HZ:'30'}),guestbookFile:null,hideSec:0.45});
const hsSockets=[];
try{
  hsApp.server.listen(0,'127.0.0.1');
  await once(hsApp.server,'listening');
  const hsHost='127.0.0.1:'+hsApp.server.address().port;
  const hsOrigin='http://'+hsHost;
  const hsUrl='ws://'+hsHost+'/play';
  async function hsOpen(){
    const socket=new WebSocket(hsUrl,{origin:hsOrigin});
    socket.on('error',()=>{});
    hsSockets.push(socket);
    const messages=[],pending=new Set();
    socket.on('message',data=>{
      const p=JSON.parse(data.toString());messages.push(p);
      for(const notify of pending)notify();
    });
    await once(socket,'open');
    return {
      socket,messages,
      send:p=>socket.send(JSON.stringify(p)),
      wait(type,pred=()=>true){
        return new Promise((resolve,reject)=>{
          let timer;
          function fire(){
            const i=messages.findIndex(p=>p.type===type&&pred(p));
            if(i<0)return;
            pending.delete(fire);clearTimeout(timer);resolve(messages.splice(i,1)[0]);
          }
          pending.add(fire);timer=setTimeout(()=>{pending.delete(fire);reject(new Error('No '+type+' message'))},2200);fire();
        });
      }
    };
  }
  const p1=await hsOpen(),p2=await hsOpen(),p3=await hsOpen();
  p1.send({type:'create',name:'房主A',mode:'hideseek',options:{seekSec:180,caughtMode:'spectate'}});
  const j1=await p1.wait('joined');
  assert.equal(j1.mode,'hideseek');
  assert.equal(j1.hostId,j1.selfId);
  assert.equal(j1.options.seekSec,180);
  assert.equal(j1.options.caughtMode,'spectate');
  p2.send({type:'join',name:'玩家B',code:j1.code});
  const j2=await p2.wait('joined');
  assert.equal(j2.mode,'hideseek');
  await p1.wait('peer');
  p1.send({type:'game-start'});
  const gs1=await p1.wait('game-state',m=>m.game?.phase==='hiding');
  await p2.wait('game-state',m=>m.game?.phase==='hiding');
  const seeker=gs1.game.roles[j1.selfId]==='seeker'?{cli:p1,id:j1.selfId}:{cli:p2,id:j2.selfId};
  const hider=gs1.game.roles[j1.selfId]==='hider'?{cli:p1,id:j1.selfId}:{cli:p2,id:j2.selfId};
  // Hider pose MUST be hidden from seeker during hiding phase
  const hiderHidePose=[12,0.025,-80,0,0,0,-1,0,1,0,1,0.02,0];
  hider.cli.send({type:'pose',state:hiderHidePose});
  await new Promise(r=>setTimeout(r,120));
  assert.equal(seeker.cli.messages.some(m=>m.type==='pose'&&m.id===hider.id),false,'seeker must not receive hider pose during hiding phase');
  // Mid-match joiner becomes spectator and cannot chat
  p3.send({type:'join',name:'观战C',code:j1.code});
  const j3=await p3.wait('joined');
  assert.equal(j3.game.roles[j3.selfId],'spectator');
  p3.send({type:'chat',text:'我看到他在广场！'});
  const banNotice=await p3.wait('chat-notice');
  assert.match(banNotice.text,/观战中禁止发送消息/);
  assert.equal(p1.messages.some(m=>m.type==='chat'&&m.name==='观战C'),false,'spectator chat must not broadcast');
  // Wait for automatic transition to seeking phase + pose flush to seeker
  await p1.wait('game-state',m=>m.game?.phase==='seeking');
  const flushed=await seeker.cli.wait('pose',m=>m.id===hider.id);
  assert.deepEqual(flushed.state,hiderHidePose,'hider pose flushed to seeker when seeking begins');
  // Whistle clue broadcast works for hider
  hider.cli.send({type:'game-whistle'});
  const whistle=await seeker.cli.wait('game-clue',m=>m.kind==='taunt');
  assert.equal(whistle.ripples.length,1);
  // Seeker cannot tag from far away
  seeker.cli.send({type:'pose',state:[-20,0.025,-80,0,0,0,-1,0,1,0,0,0,1]});
  await new Promise(r=>setTimeout(r,60));
  seeker.cli.send({type:'game-tag',targetId:hider.id});
  await new Promise(r=>setTimeout(r,80));
  assert.equal(seeker.cli.messages.some(m=>m.type==='game-tagged'),false,'far tag must be rejected');
  // Seeker moves within range and tags hider -> match ends with seekers winning
  seeker.cli.send({type:'pose',state:[10,0.025,-80,0,0,0,-1,0,1,0,0,0,1]});
  await new Promise(r=>setTimeout(r,60));
  seeker.cli.send({type:'game-tag',targetId:hider.id});
  const tagged=await hider.cli.wait('game-tagged');
  assert.equal(tagged.targetId,hider.id);
  const ended=await p1.wait('game-state',m=>m.game?.phase==='ended');
  assert.equal(ended.game.summary.winner,'seekers');
  console.log('Hide-and-Seek: room mode, hiding pose shielding, spectator chat ban, whistle clues, distance-checked tagging, and match end passed.');
}finally{
  for(const socket of hsSockets)if(socket.readyState!==WebSocket.CLOSED)socket.terminate();
  await hsApp.close();
}

// Campus Assistant (/api/assistant) tests: local FAQ fallback, mocked DeepSeek SSE stream & [前往:...] parsing, and rate limit
// Assistant env override config + local FAQ fallback + DeepSeek SSE proxy tests
const cfgDefault=readAssistantConfig({});
assert.equal(cfgDefault.assistantPerMin,6);
assert.equal(cfgDefault.assistantWindowMs,60000);
assert.equal(cfgDefault.assistantDailyCap,500);
assert.equal(cfgDefault.assistantMaxConcurrent,8);
assert.equal(cfgDefault.assistantMaxTokens,300);
assert.equal(cfgDefault.assistantTimeoutMs,25000);
const cfgOverride=readAssistantConfig({
  DEEPSEEK_API_KEY:' sk-env-test ',
  ASSISTANT_PER_MIN:'0',
  ASSISTANT_WINDOW_MS:'12000',
  ASSISTANT_DAILY_CAP:'0',
  ASSISTANT_MAX_CONCURRENT:'16',
  ASSISTANT_MAX_TOKENS:'512',
  ASSISTANT_TIMEOUT_MS:'40000',
  ASSISTANT_TEMPERATURE:'0.45',
});
assert.equal(cfgOverride.deepseekApiKey,'sk-env-test');
assert.equal(cfgOverride.assistantPerMin,0);
assert.equal(cfgOverride.assistantWindowMs,12000);
assert.equal(cfgOverride.assistantDailyCap,0);
assert.equal(cfgOverride.assistantMaxConcurrent,16);
assert.equal(cfgOverride.assistantMaxTokens,512);
assert.equal(cfgOverride.assistantTimeoutMs,40000);
assert.equal(cfgOverride.assistantTemperature,0.45);
const asLocalApp=createCampusServer({...readSettings({MAX_CLIENTS:'4',MAX_ROOMS:'1',MAX_PEERS:'2'}),guestbookFile:null,deepseekApiKey:'',assistantPerMin:2});
const asMockApp=createCampusServer({
  ...readSettings({MAX_CLIENTS:'4',MAX_ROOMS:'1',MAX_PEERS:'2'}),
  guestbookFile:null,
  deepseekApiKey:'sk-test-mock',
  deepseekModel:'deepseek-chat',
  assistantPerMin:5,
  assistantMaxTokens:420,
  assistantTemperature:0.5,
  assistantFetch:async(url,init)=>{
    assert.match(String(url),/\/chat\/completions$/);
    assert.equal(init.headers.Authorization,'Bearer sk-test-mock');
    const sent=JSON.parse(init.body);
    assert.equal(sent.stream,true);
    assert.equal(sent.max_tokens,420);
    assert.equal(sent.temperature,0.5);
    assert.equal(sent.messages[0].role,'system');
    assert.match(sent.messages[0].content,/新野县第一高级中学/);
    assert.match(sent.messages[0].content,/男生宿舍区小卖部/);
    const chunks=[
      'data: '+JSON.stringify({choices:[{delta:{content:'你好同学！19班在东侧崇学楼。'}}]})+'\n\n',
      'data: '+JSON.stringify({choices:[{delta:{content:'[前往:高三（19）班]'}}]})+'\n\n',
      'data: [DONE]\n\n',
    ];
    const stream=new ReadableStream({
      start(ctrl){
        for(const c of chunks)ctrl.enqueue(new TextEncoder().encode(c));
        ctrl.close();
      }
    });
    return new Response(stream,{status:200,headers:{'Content-Type':'text/event-stream'}});
  }
});
try{
  asLocalApp.server.listen(0,'127.0.0.1');
  await once(asLocalApp.server,'listening');
  const localOrigin='http://127.0.0.1:'+asLocalApp.server.address().port;
  const st0=await (await fetch(localOrigin+'/api/assistant')).json();
  assert.equal(st0.enabled,false);
  assert.equal(st0.mode,'local');
  const r1=await fetch(localOrigin+'/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'19班在哪？'})});
  assert.equal(r1.status,200);
  const t1=await r1.text();
  assert.match(t1,/高三（19）班/);
  assert.match(t1,/"source":"local"/);
  await fetch(localOrigin+'/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'红楼在哪'})});
  const r3=await fetch(localOrigin+'/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'第三次触发限流'})});
  assert.equal(r3.status,429);

  asMockApp.server.listen(0,'127.0.0.1');
  await once(asMockApp.server,'listening');
  const mockOrigin='http://127.0.0.1:'+asMockApp.server.address().port;
  const st1=await (await fetch(mockOrigin+'/api/assistant')).json();
  assert.equal(st1.enabled,true);
  assert.equal(st1.mode,'deepseek');
  const rds=await fetch(mockOrigin+'/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'带我去19班',context:{spot:'校园全景',timeLabel:'晚自习'}})});
  assert.equal(rds.status,200);
  const tds=await rds.text();
  assert.match(tds,/"source":"deepseek"/);
  assert.match(tds,/"goto":"高三（19）班"/);
  assert.doesNotMatch(tds,/"clean":"[^"]*\[前往/);
  console.log('Assistant: local FAQ fallback, per-minute rate limit, DeepSeek SSE streaming and landmark tag extraction passed.');
}finally{
  await asLocalApp.close();
  await asMockApp.close();
}

// Playground Territory Duel (40x64 Go-style enclosure, island capture, cut/respawn, golden nodes)
assert.deepEqual(normalizeTerritoryOptions({durationSec:120,teamMode:'teams'}),{durationSec:120,teamMode:'teams'});
assert.deepEqual(normalizeTerritoryOptions({durationSec:999,teamMode:'invalid'}),{durationSec:180,teamMode:'auto'});
assert.equal(TERR_GRID.cols*TERR_GRID.rows,2560);
{
  const g=new Uint8Array(TERR_GRID.total);
  // Enemy 2x2 island at (15..16, 15..16)
  g[cellIndex(15,15)]=2;g[cellIndex(16,15)]=2;g[cellIndex(15,16)]=2;g[cellIndex(16,16)]=2;
  // Faction 1 encloses (14..17, 14..17) perimeter
  const ring=[];
  for(let c=14;c<=17;c++){ring.push(cellIndex(c,14),cellIndex(c,17))}
  for(let r=15;r<=16;r++){ring.push(cellIndex(14,r),cellIndex(17,r))}
  const res=resolveEnclosure(g,1,ring);
  assert.equal(res.islandsCaptured,4,'Go-style enclosed enemy island must be captured');
  assert.equal(g[cellIndex(15,15)],1);
  assert.equal(g[cellIndex(16,16)],1);
  const rt=decodeGrid(encodeGrid(g),new Uint8Array(TERR_GRID.total));
  assert.deepEqual(rt,g,'RLE grid encode/decode must be lossless');
  const diag=rasterizeStep(5,5,6,6);
  assert.equal(diag.length,2,'diagonal step must break into 2 orthogonal steps so trails cannot be tunnelled');
}
const terrApp=createCampusServer({
  ...readSettings({MAX_CLIENTS:'8',MAX_ROOMS:'2',MAX_PEERS:'4',RESUME_MS:'600',HEARTBEAT_MS:'1000',CHAT_INTERVAL_MS:'100',SYNC_HZ:'30'}),
  guestbookFile:null,terrRespawnSec:0.25,terrGoldenFirstSec:0.2,terrGoldenRotateSec:10,
});
try{
  terrApp.server.listen(0,'127.0.0.1');
  await once(terrApp.server,'listening');
  const tPort=terrApp.server.address().port;
  const tOrigin='http://127.0.0.1:'+tPort;
  const tUrl='ws://127.0.0.1:'+tPort+'/play';
  async function tOpen(){
    const sock=new WebSocket(tUrl,{origin:tOrigin});
    await once(sock,'open');
    const q=[];
    sock.on('message',raw=>q.push(JSON.parse(raw.toString())));
    return {
      send:m=>sock.send(JSON.stringify(m)),
      close:()=>sock.close(1000),
      wait(pred,ms=2500){
        const fn=typeof pred==='string'?(m=>m.type===pred):pred;
        const idx=q.findIndex(fn);
        if(idx>=0)return Promise.resolve(q.splice(idx,1)[0]);
        return new Promise((res,rej)=>{
          const timer=setTimeout(()=>rej(new Error('Territory wait timeout')),ms);
          const onMsg=raw=>{
            const m=JSON.parse(raw.toString());
            if(fn(m)){clearTimeout(timer);sock.off('message',onMsg);const k=q.indexOf(m);if(k>=0)q.splice(k,1);res(m)}
          };
          sock.on('message',onMsg);
        });
      }
    };
  }
  const p1=await tOpen(),p2=await tOpen();
  p1.send({type:'create',name:'棋手甲',mode:'territory',options:{durationSec:120,teamMode:'ffa'}});
  const j1=await p1.wait('joined');
  assert.equal(j1.mode,'territory');
  assert.equal(j1.options.durationSec,120);
  p2.send({type:'join',name:'棋手乙',code:j1.code});
  const j2=await p2.wait('joined');
  assert.equal(j2.mode,'territory');
  p1.send({type:'game-start'});
  const gs1=await p1.wait(m=>m.type==='game-state'&&m.game?.phase==='playing');
  const gs2=await p2.wait(m=>m.type==='game-state'&&m.game?.phase==='playing');
  assert.equal(gs1.game.factions.length,2);
  assert.ok(gs1.game.board.length>0);
  // Wait for golden nodes event
  const goldMsg=await p1.wait('terr-golden');
  assert.equal(goldMsg.goldenNodes.length,3);
  // Player 1 steps out of north base (col 20, row 9; base rows 7..11, cols 18..22) and closes a loop!
  const poseAt=(col,row)=>{const pt=cellToWorld(col,row);return [pt.x,0.12,pt.z,0,0,0.4,-1,0,1]};
  for(const [c,r] of [[20,11],[20,12],[20,13],[21,13],[22,13],[22,12],[22,11]]){
    p1.send({type:'pose',state:poseAt(c,r)});
    await new Promise(r=>setTimeout(r,20));
  }
  const cap=await p1.wait(m=>m.type==='terr-board'&&m.event?.kind==='capture');
  assert.ok(cap.event.gained>=4,'closing trail loop must capture cells');
  // Player 2 steps out of south base (col 20, row 54; base rows 52..56) to lay a trail at (20,51) -> (20,50)
  for(const [c,r] of [[20,52],[20,51],[20,50]]){
    p2.send({type:'pose',state:poseAt(c,r)});
    await new Promise(r=>setTimeout(r,20));
  }
  // Player 1 cuts Player 2's trail at (20,51)
  p1.send({type:'pose',state:poseAt(20,50)});
  await new Promise(r=>setTimeout(r,20));
  p1.send({type:'pose',state:poseAt(20,51)});
  const cutEv=await p2.wait(m=>m.type==='terr-event'&&m.kind==='cut');
  assert.equal(cutEv.selfCut,false);
  assert.equal(cutEv.victimId,j2.selfId);
  assert.equal(cutEv.byId,j1.selfId);
  const respEv=await p2.wait(m=>m.type==='terr-event'&&m.kind==='respawn');
  assert.equal(respEv.playerId,j2.selfId);
  p1.close();p2.close();
  console.log('Territory Duel: 40x64 grid, Go-style island capture, RLE codec, loop capture, enemy cut, 4s respawn and 3 golden nodes passed.');
}finally{
  await terrApp.close();
}
