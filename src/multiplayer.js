import * as T from 'three';
import {createPlayerHug} from './player-hug.js';
import {makeWalker} from './walker.js';

const $=s=>document.querySelector(s);
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

function nametag(scene,name){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;
  const c=canvas.getContext('2d');c.fillStyle='rgba(16,42,38,.9)';c.beginPath();c.roundRect(0,5,256,54,18);c.fill();
  c.fillStyle='#fff8e7';c.textAlign='center';c.textBaseline='middle';c.font='bold 28px system-ui, sans-serif';
  c.fillText(name,128,32,234);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const mat=new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false});
  const tag=new T.Sprite(mat);tag.scale.set(2.25,.5625,1);tag.visible=false;scene.add(tag);
  return {tag,dispose(){tag.removeFromParent();mat.dispose();tex.dispose()}};
}

export function createMultiplayer({scene,dirty,prepare,onJoined,canOpenChat,onChatClosed,getSkin,handleLocalChat=()=>false,onTeleportPeer,onStatusChange,onGameState,onGameClue,onGameTagged,onTerrBoard,onTerrDelta,onTerrGolden,onTerrEvent,onDisconnected,canTeleport,canSeeOnMap,canSeeNametag,getGameMeta}){
  const dialog=$('#room-dialog'),trigger=$('#room-toggle'),name=$('#room-name'),code=$('#room-code');
  const create=$('#room-create'),join=$('#room-join'),leave=$('#room-leave'),copy=$('#room-copy');
  const controls=$('#room-controls'),active=$('#room-active'),status=$('#room-message'),badge=$('#room-badge'),form=$('#room-form');
  const modeRadios=[...document.querySelectorAll('input[name="room-mode"]')];
  const hsCreateOpts=$('#room-hs-create'),hsCreateSec=$('#hs-create-sec'),hsCreateCaught=$('#hs-create-caught');
  const terrCreateOpts=$('#room-terr-create'),terrCreateSec=$('#terr-create-sec'),terrCreateTeam=$('#terr-create-team');
  const modeLabel=$('#room-mode-label'),hsPanel=$('#room-hs-panel'),hsStatus=$('#room-hs-status');
  const hsOptSec=$('#hs-opt-sec'),hsOptCaught=$('#hs-opt-caught'),hsStartBtn=$('#hs-start-btn'),hsStopBtn=$('#hs-stop-btn');
  const terrPanel=$('#room-terr-panel'),terrStatus=$('#room-terr-status');
  const terrOptSec=$('#terr-opt-sec'),terrOptTeam=$('#terr-opt-team'),terrStartBtn=$('#terr-start-btn'),terrStopBtn=$('#terr-stop-btn');
  const localOnly=!['http:','https:'].includes(location.protocol);
  const invite=new URLSearchParams(location.search).get('room')??'';
  const peers=new Map();
  const chatToggle=$('#chat-toggle'),chat=$('#chat-dialog'),chatForm=$('#chat-form');
  const chatInput=$('#chat-input'),feed=$('#chat-feed');
  let chatTimer,chatRecent=false,composing=false;
  const selectedCreateMode=()=>modeRadios.find(r=>r.checked)?.value||'roam';
  for(const radio of modeRadios){
    radio.addEventListener('change',()=>{
      const m=selectedCreateMode();
      hsCreateOpts.hidden=m!=='hideseek';
      terrCreateOpts.hidden=m!=='territory';
    });
  }
  function updateFeed(){feed.hidden=!room||(!chat.open&&!chatRecent)||!feed.childElementCount}
  function showLine(name,text){
    if(typeof text!=='string'||!text)return;
    const line=document.createElement('li');
    if(name){
      const author=document.createElement('b');
      author.textContent=name+'：';line.append(author);
    }else line.className='chat-notice';
    line.append(document.createTextNode(text));feed.append(line);
    if(feed.childElementCount>8)feed.firstElementChild.remove();
    chatRecent=true;clearTimeout(chatTimer);
    chatTimer=setTimeout(()=>{chatRecent=false;updateFeed()},10500);
    updateFeed();
  }
  function openChat(){
    if(chat.open||!canOpenChat())return false;
    if(room&&getGameMeta?.().isSpectator){
      showLine('','观战中禁止发送消息。');
      return false;
    }
    const online=!!room&&!retryCount&&socket?.readyState===WebSocket.OPEN;
    chat.setAttribute('aria-label',online?'房间聊天':'本地输入');
    chatInput.placeholder=online?'输入消息，回车发送':'本地输入 · 未联机';
    chatInput.setAttribute('aria-label',online?'房间公屏':'本地输入');
    chatForm.querySelector('button[type=submit]').textContent=online?'发送':'确认';
    prepare();chatInput.value='';composing=false;chat.showModal();
    document.body.classList.add('chat-open');updateFeed();
    chatInput.focus({preventScroll:true});return true;
  }
  chatToggle.addEventListener('click',openChat);
  $('#chat-cancel').addEventListener('click',()=>chat.close());
  chatInput.addEventListener('compositionstart',()=>{composing=true});
  chatInput.addEventListener('compositionend',()=>{composing=false});
  chat.addEventListener('cancel',e=>{if(composing)e.preventDefault()});
  chat.addEventListener('close',()=>{
    if(chat.open)return;
    composing=false;chatInput.value='';document.body.classList.remove('chat-open');
    updateFeed();onChatClosed();
  });
  chatForm.addEventListener('submit',e=>{
    e.preventDefault();
    if(composing||!chat.open)return;
    if(room&&getGameMeta?.().isSpectator){chatInput.value='';chat.close();return}
    const raw=chatInput.value,text=raw.trim();
    // Never relay or render any hidden or unknown slash command.
    if(handleLocalChat(raw)||text.startsWith('/')){chatInput.value='';chat.close();return;}
    if(text&&room&&!retryCount&&socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:'chat',text}));
    chatInput.value='';chat.close();
  });
  let socket=null, room='',selfId='',roomMode='roam',lastSent=0,nextSync=0,lastBody='';
  let resumeToken='', maxPeers=8, retryCount=0, retryTimer, watchdog;
  let syncInterval=1000/15, heartbeatTimeout=40000, resumeMs=60000, retryUntil=0;
  code.value=invite.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);
  function sendGame(payload){
    if(!room||retryCount||socket?.readyState!==WebSocket.OPEN)return false;
    socket.send(JSON.stringify(payload));
    return true;
  }
  hsOptSec.addEventListener('change',()=>sendGame({type:'game-config',seekSec:Number(hsOptSec.value),caughtMode:hsOptCaught.value}));
  hsOptCaught.addEventListener('change',()=>sendGame({type:'game-config',seekSec:Number(hsOptSec.value),caughtMode:hsOptCaught.value}));
  hsStartBtn.addEventListener('click',()=>{
    if(peers.size+1<2){notice('至少需要 2 名玩家才能开始校园躲猫猫。');return}
    if(sendGame({type:'game-start'}))dialog.close();
  });
  hsStopBtn.addEventListener('click',()=>sendGame({type:'game-stop'}));
  terrOptSec.addEventListener('change',()=>sendGame({type:'game-config',durationSec:Number(terrOptSec.value),teamMode:terrOptTeam.value}));
  terrOptTeam.addEventListener('change',()=>sendGame({type:'game-config',durationSec:Number(terrOptSec.value),teamMode:terrOptTeam.value}));
  terrStartBtn.addEventListener('click',()=>{
    if(peers.size+1<2){notice('至少需要 2 名玩家才能开始操场围地博弈。');return}
    if(sendGame({type:'game-start'}))dialog.close();
  });
  terrStopBtn.addEventListener('click',()=>sendGame({type:'game-stop'}));
  const hugs=createPlayerHug({peers,dirty,say:text=>showLine('',text),
    send:message=>{if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(message))}});
  const update=()=>{
    const connected=!!room,waiting=!!socket&&!connected;
    const meta=getGameMeta?.()||{};
    const isHideSeek=connected&&roomMode==='hideseek';
    const isTerritory=connected&&roomMode==='territory';
    chatToggle.hidden=!connected||retryCount>0||!!meta.isSpectator;
    controls.hidden=connected;active.hidden=!connected;
    create.disabled=join.disabled=waiting||localOnly;
    name.disabled=code.disabled=waiting||localOnly;
    for(const r of modeRadios)r.disabled=waiting||localOnly;
    hsCreateSec.disabled=hsCreateCaught.disabled=waiting||localOnly;
    terrCreateSec.disabled=terrCreateTeam.disabled=waiting||localOnly;
    badge.textContent=retryCount?'重连中…':connected?(isHideSeek?'躲猫猫 · ':isTerritory?'围地 · ':'联机 · ')+(peers.size+1)+' 人':'联机';
    modeLabel.textContent=isHideSeek?'房间码 · 校园躲猫猫（深夜手电）':isTerritory?'房间码 · 操场围地博弈（断链反杀）':'房间码';
    $('#room-current').textContent=room;
    $('#room-count').textContent=retryCount?'正在恢复连接':(peers.size+1)+' / '+maxPeers+' 人';
    hsPanel.hidden=!isHideSeek;
    terrPanel.hidden=!isTerritory;
    if(isHideSeek){
      const ph=meta.phase||'lobby';
      const activeMatch=ph==='hiding'||ph==='seeking';
      const isHost=!!meta.isHost;
      hsStatus.textContent=ph==='hiding'?'躲藏倒计时中':ph==='seeking'?'深夜搜捕中':ph==='ended'?'本局已结束':(isHost?'你是房主 · 可开局':'等待房主开局');
      if(meta.options){
        hsOptSec.value=String(meta.options.seekSec||300);
        hsOptCaught.value=meta.options.caughtMode||'infect';
      }
      hsOptSec.disabled=hsOptCaught.disabled=!isHost||activeMatch;
      hsStartBtn.hidden=!isHost||activeMatch;
      hsStartBtn.disabled=peers.size+1<2;
      hsStartBtn.textContent=ph==='ended'?'再来一局':'开始躲猫猫';
      hsStopBtn.hidden=!isHost||!activeMatch;
    }
    if(isTerritory){
      const ph=meta.phase||'lobby';
      const activeMatch=ph==='playing';
      const isHost=!!meta.isHost;
      terrStatus.textContent=activeMatch?'操场对弈中':ph==='ended'?'本局已结束':(isHost?'你是房主 · 可开局':'等待房主开局');
      if(meta.options){
        terrOptSec.value=String(meta.options.durationSec||180);
        terrOptTeam.value=meta.options.teamMode||'auto';
      }
      terrOptSec.disabled=terrOptTeam.disabled=!isHost||activeMatch;
      terrStartBtn.hidden=!isHost||activeMatch;
      terrStartBtn.disabled=peers.size+1<2;
      terrStartBtn.textContent=ph==='ended'?'再来一局':'开始围地博弈';
      terrStopBtn.hidden=!isHost||!activeMatch;
    }
    const allowTp=!canTeleport||canTeleport();
    const roleMap=meta.roles||{};
    const roleLabel=r=>r==='seeker'?'巡查员':r==='hider'?'躲藏者':r==='spectator'?'观战':'';
    const playerItems=[];
    const selfItem=document.createElement('li');
    const selfSpan=document.createElement('span');
    selfSpan.textContent=name.value.trim()+'（你'+((isHideSeek||isTerritory)&&meta.isHost?' · 房主':'')+'）';
    selfItem.append(selfSpan);
    if(isHideSeek&&roleMap[selfId]){
      const rt=document.createElement('em');
      rt.className='role-tag';rt.dataset.role=roleMap[selfId];
      rt.textContent=roleLabel(roleMap[selfId]);
      selfItem.append(rt);
    }
    playerItems.push(selfItem);
    for(const [id,peer] of peers.entries()){
      const item=document.createElement('li');
      const span=document.createElement('span');
      span.textContent=peer.name+((isHideSeek||isTerritory)&&meta.hostId===id?'（房主）':'');
      item.append(span);
      const r=roleMap[id];
      if(isHideSeek&&r&&(meta.phase==='ended'||!meta.active||meta.myRole==='spectator'||meta.myRole===r)){
        const rt=document.createElement('em');
        rt.className='role-tag';rt.dataset.role=r;
        rt.textContent=roleLabel(r);
        item.append(rt);
      }
      if(onTeleportPeer&&allowTp){
        const go=document.createElement('button');
        go.type='button';go.className='peer-go';go.textContent='去 TA 身边';
        go.onclick=()=>{
          if(!peer.current){notice(peer.name+' 正在同步位置，请稍等一秒。');return}
          dialog.close();
          onTeleportPeer({id,name:peer.name,x:peer.current[0],z:peer.current[2],yaw:peer.current[3]});
        };
        item.append(go);
      }
      playerItems.push(item);
    }
    $('#room-players').replaceChildren(...playerItems);
    trigger.setAttribute('aria-label',badge.textContent+'，打开房间面板');
    onStatusChange?.();
  };
  const notice=msg=>{status.textContent=msg};
  function remove(id){
    const peer=peers.get(id);if(!peer)return;
    hugs.remove(id);peer.actor.dispose();peer.label.dispose();peers.delete(id);dirty();
  }
  function clearPeers(){for(const id of peers.keys())remove(id)}
  function stop(message){
    clearTimeout(retryTimer);clearTimeout(watchdog);
    retryCount=0;resumeToken='';
    hugs.reset();const old=socket;socket=null;room='';selfId='';roomMode='roam';lastSent=nextSync=0;lastBody='';
    if(old&&old.readyState<WebSocket.CLOSING)old.close(1000);
    if(chat.open)chat.close();
    clearTimeout(chatTimer);chatRecent=false;feed.replaceChildren();updateFeed();
    clearPeers();onDisconnected?.();notice(message);update();
  }
  function remember(p){
    if(!p?.id||typeof p.name!=='string')return;
    const peer=peers.get(p.id);
    if(peer){peer.hug=p.hug===true;peer.actor.setSkin(p.skin);if(p.state)sync(p.id,p.state);dirty();return}
    peers.set(p.id,{hug:p.hug===true,name:p.name,actor:makeWalker(scene,p.skin),label:nametag(scene,p.name),target:null,current:null});
    if(p.state)sync(p.id,p.state);
  }
  function sync(id,state){
    const p=peers.get(id);
    if(!p||!Array.isArray(state)||state.length<9||state.length>13)return;
    p.target=state;
    if(!p.current||Math.hypot(p.current[0]-state[0],p.current[2]-state[2])>15||p.current[8]!==state[8]||p.current[9]!==state[9]||p.current[10]!==state[10]){p.current=state.slice();p.snap=true;}
    dirty();
  }
  function enter(type){
    if(localOnly||socket)return;
    const nickname=name.value.trim();
    if(!nickname){notice('先输入昵称。');name.focus();return}
    const token=code.value.trim().toUpperCase();
    if(type==='join'&&!/^[2-9A-HJ-NP-Z]{6}$/.test(token)){
      notice('请输入 6 位房间码。');code.focus();return;
    }
    const req={type,name:nickname,code:token,resumable:true,skin:getSkin?.(),features:[hugs.capability]};
    if(type==='create'){
      req.mode=selectedCreateMode();
      if(req.mode==='hideseek'){
        req.options={seekSec:Number(hsCreateSec.value),caughtMode:hsCreateCaught.value};
      }else if(req.mode==='territory'){
        req.options={durationSec:Number(terrCreateSec.value),teamMode:terrCreateTeam.value};
      }
    }
    connect(req);
  }
  function reconnect(){
    hugs.reset();if(!retryCount)retryUntil=Date.now()+resumeMs;
    const remaining=retryUntil-Date.now();
    if(!resumeToken||remaining<=0){
      stop('连接已断开，请重新加入房间。');
      return;
    }
    if(chat.open)chat.close();
    clearPeers();
    const delay=Math.min(1000*2**Math.min(retryCount,3),resumeMs/4,remaining);
    retryCount++;
    notice('联机已断开，正在进行第 '+retryCount+' 次重连…');
    update();
    retryTimer=setTimeout(()=>{
      if(Date.now()>=retryUntil)stop('重连已过期，请重新加入房间。');
      else connect({type:'resume',code:room,token:resumeToken,skin:getSkin?.(),features:[hugs.capability]});
    },delay);
  }
  function connect(request){
    const conn=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/play');
    socket=conn;
    if(!retryCount)notice('正在连接联机服务…');
    update();
    function disconnected(){
      if(conn!==socket)return;
      clearTimeout(watchdog);
      socket=null;
      if(conn.readyState<WebSocket.CLOSING)conn.close(4000,'Timeout');
      if(room)reconnect();
      else stop('连不上联机服务，请稍后重试。');
    }
    function armTimeout(ms){
      clearTimeout(watchdog);
      watchdog=setTimeout(disconnected,ms);
    }
    armTimeout(6000);
    conn.addEventListener('open',()=>{
      if(conn===socket)conn.send(JSON.stringify({...request,skin:getSkin(),features:[hugs.capability]}));
    });
    conn.addEventListener('message',event=>{
      if(conn!==socket)return;
      let p;try{p=JSON.parse(event.data)}catch{return}
      if(p.type==='error'){stop(p.message);return}
      if(p.type==='heartbeat'){armTimeout(heartbeatTimeout);return}
      if(p.type==='joined'){
        clearTimeout(watchdog);hugs.join(p);
        resumeToken=p.token??'';
        resumeMs=p.resumeMs??60000;
        syncInterval=1000/(p.syncHz??15);
        heartbeatTimeout=2*(p.heartbeatMs??15000)+10000;
        if(resumeToken)armTimeout(heartbeatTimeout);
        maxPeers=p.maxPeers??8;
        retryCount=0;lastSent=nextSync=0;lastBody='';
        room=p.code;code.value=room;
        selfId=p.selfId||p.id||'';
        roomMode=p.mode==='hideseek'?'hideseek':p.mode==='territory'?'territory':'roam';
        p.peers.forEach(remember);sendSkin();
        onGameState?.({selfId,mode:roomMode,hostId:p.hostId,options:p.options,game:p.game});
        if(request.type==='resume'){
          notice('已重新连接房间 '+room+'。');
        }else{
          onJoined(p.slot,roomMode);
          if(roomMode==='hideseek'){
            notice('已进入躲猫猫房间 '+room+'，凑齐 2 人后由房主点击「开始躲猫猫」。');
          }else if(roomMode==='territory'){
            notice('已进入操场围地博弈房间 '+room+'，凑齐 2 人后由房主点击「开始围地博弈」。');
          }else{
            notice('已进入房间 '+room+'。再点一次「联机」可查看房间码。');
            if(p.features?.includes(hugs.capability))showLine('','靠近同学按 G 可邀请拥抱，对方按 G 才开始。');
            dialog.close();
          }
        }
        update();
      }else if(room&&typeof p.type==='string'&&p.type.startsWith('hug-'))hugs.event(p);
      else if(p.type==='peer'){remember(p);update()}
      else if(p.type==='pose')sync(p.id,p.state);
      else if(p.type==='game-state'){
        roomMode=p.mode==='hideseek'?'hideseek':p.mode==='territory'?'territory':'roam';
        onGameState?.({selfId,mode:roomMode,hostId:p.hostId,options:p.options,game:p.game});
        update();
      }else if(p.type==='game-clue'){onGameClue?.(p)}
      else if(p.type==='game-tagged'){onGameTagged?.(p)}
      else if(p.type==='terr-board'){onTerrBoard?.(p)}
      else if(p.type==='terr-delta'){onTerrDelta?.(p)}
      else if(p.type==='terr-golden'){onTerrGolden?.(p)}
      else if(p.type==='terr-event'){onTerrEvent?.(p)}
      else if(p.type==='skin'){peers.get(p.id)?.actor.setSkin(p.skin);dirty()}
      else if(room&&p.type==='chat'&&typeof p.name==='string')showLine(p.name,p.text);
      else if(room&&p.type==='chat-notice')showLine('',p.text);
      else if(p.type==='left'){remove(p.id);update()}
    });
    conn.addEventListener('close',disconnected);
  }
  trigger.addEventListener('click',()=>{
    prepare();
    if(localOnly)notice('当前是离线文件。要联机，请在项目目录运行 npm start，再打开 http://127.0.0.1:52150。');
    else if(!socket&&!room&&!status.textContent)notice('输入昵称后创建房间，或填写同学发来的房间码。');
    dialog.showModal();
  });
  create.addEventListener('click',()=>enter('create'));
  form.addEventListener('submit',e=>{e.preventDefault();enter(code.value.trim()?'join':'create')});
  join.addEventListener('click',()=>enter('join'));
  leave.addEventListener('click',()=>stop('已离开房间，可以继续单机。'));
  copy.addEventListener('click',async()=>{
    const url=new URL(location.href);url.search='';url.hash='';url.searchParams.set('room',room);
    try{await navigator.clipboard.writeText(url.href);notice('邀请链接已复制。')}
    catch{notice('复制不可用，请手动分享当前网站网址和房间码 '+room+'。')}
  });
  addEventListener('pagehide',()=>stop(''));
  update();
  function sendSkin(){
    if(room&&socket?.readyState===WebSocket.OPEN&&getSkin)socket.send(JSON.stringify({type:'skin',skin:getSkin()}));
  }
  function getRawPeers(){
    const out=[];
    for(const [id,p] of peers.entries()){
      if(!p.current)continue;
      out.push({
        id,name:p.name,x:p.current[0],y:p.current[1],z:p.current[2],yaw:p.current[3],
        visible:!!p.current[8],sitting:!!p.current[9],crouch:!!p.current[10],
        pitch:p.current[11]??0,flashOn:p.current[12]??1,
      });
    }
    return out;
  }
  function getPeers(){
    return getRawPeers().filter(p=>!canSeeOnMap||canSeeOnMap(p.id));
  }
  return {
    openChat,sendSkin,
    pressHug(state){if(!room||retryCount||getGameMeta?.().active)return false;hugs.press(state);return true},
    declineHug(){hugs.decline()},poseLocalHug(actor){hugs.applyLocal(actor)},
    getPeers,
    getRawPeers,
    sendGame,
    refreshUI:update,
    getRoom:()=>room,
    getRoomMode:()=>roomMode,
    getSelfId:()=>selfId,
    getName:()=>name.value.trim(),
    tick(now,dt,state){
      if(!room||retryCount||socket?.readyState!==WebSocket.OPEN)return false;
      const localState=now>=nextSync||hugs.active()?state():null;
      if(now>=nextSync){
        nextSync=nextSync && now-nextSync<syncInterval ? nextSync+syncInterval : now+syncInterval;
        const body=JSON.stringify({type:'pose',state:localState});
        if((body!==lastBody||now-lastSent>=1000)&&socket.bufferedAmount<4096){
          socket.send(body);lastBody=body;lastSent=now;
        }
      }
      let redraw=hugs.tick(localState,now);
      const easing=1-Math.exp(-dt*18);
      for(const [id,p] of peers){
        if(!p.current||!p.target)continue;
        const a=p.current,b=p.target,root=p.actor.root;
        const visible=!!b[8], showTag=visible&&(!canSeeNametag||canSeeNametag(id));
        const changed=root.visible!==visible||p.label.tag.visible!==showTag;
        root.visible=visible;p.label.tag.visible=showTag;
        if(!visible){redraw||=changed;continue}
        let moved=changed||p.snap;p.snap=false;
        for(const k of [0,1,2,3,4,5,6]){
          const delta=k===3||k===4?angle(a[k],b[k]):b[k]-a[k];
          if(Math.abs(delta)>.001){a[k]+=(k===6&&Math.sign(a[k])!==Math.sign(b[k]))?delta:delta*easing;moved=true}
          else a[k]=b[k];
        }
        for(const k of [7,8,9,10,11,12]){
          const bv=b[k]??(k===12?1:0);
          if(a[k]!==bv){a[k]=bv;moved=true}
        }
        const active=hugs.playing(id);
        if(moved||active||p.wasHugging){
          root.position.set(a[0],a[1],a[2]);root.rotation.y=a[3];
          if(a[9])p.actor.sitPose();
          else if(a[10])p.actor.crouchPose(a[4],a[5]);
          else if(a[7])p.actor.flyPose(a[4],a[5]);
          else p.actor.pose(a[4],a[5],a[6]);
          if(active||p.wasHugging)hugs.apply(id,p.actor);
          p.wasHugging=active;
          p.label.tag.position.set(a[0],a[1]+(a[10]?1.34:a[9]?1.79:2.04),a[2]);redraw=true;
        }
      }
      return redraw;
    }
  };
}
