import * as T from 'three';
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

export function createMultiplayer({scene,dirty,prepare,onJoined,canOpenChat,onChatClosed}){
  const dialog=$('#room-dialog'),trigger=$('#room-toggle'),name=$('#room-name'),code=$('#room-code');
  const create=$('#room-create'),join=$('#room-join'),leave=$('#room-leave'),copy=$('#room-copy');
  const controls=$('#room-controls'),active=$('#room-active'),status=$('#room-message'),badge=$('#room-badge'),form=$('#room-form');
  const localOnly=!['http:','https:'].includes(location.protocol);
  const invite=new URLSearchParams(location.search).get('room')??'';
  const peers=new Map();
  const chatToggle=$('#chat-toggle'),chat=$('#chat-dialog'),chatForm=$('#chat-form');
  const chatInput=$('#chat-input'),feed=$('#chat-feed');
  let chatTimer,chatRecent=false,composing=false;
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
    if(!room||socket?.readyState!==WebSocket.OPEN||!canOpenChat())return false;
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
    updateFeed();if(room)onChatClosed();
  });
  chatForm.addEventListener('submit',e=>{
    e.preventDefault();
    if(composing||!room||socket?.readyState!==WebSocket.OPEN)return;
    const text=chatInput.value.trim();
    if(text)socket.send(JSON.stringify({type:'chat',text}));
    chat.close();
  });
  let socket=null, room='',lastSent=0,lastTime=0,lastBody='';
  code.value=invite.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);
  const update=()=>{
    const connected=!!room,waiting=!!socket&&!connected;
    chatToggle.hidden=!connected;
    controls.hidden=connected;active.hidden=!connected;
    create.disabled=join.disabled=waiting||localOnly;
    name.disabled=code.disabled=waiting||localOnly;
    badge.textContent=connected?'联机 · '+(peers.size+1)+' 人':'联机';
    $('#room-current').textContent=room;
    $('#room-count').textContent=(peers.size+1)+' / 8 人';
    $('#room-players').replaceChildren(...[name.value.trim()+'（你）',...Array.from(peers.values(),p=>p.name)].map(label=>{
      const item=document.createElement('li');item.textContent=label;return item;
    }));
    trigger.setAttribute('aria-label',badge.textContent+'，打开房间面板');
  };
  const notice=msg=>{status.textContent=msg};
  function remove(id){
    const peer=peers.get(id);if(!peer)return;
    peer.actor.dispose();peer.label.dispose();peers.delete(id);dirty();
  }
  function clearPeers(){for(const id of peers.keys())remove(id)}
  function stop(message){
    const old=socket;socket=null;room='';lastSent=lastTime=0;lastBody='';
    if(old&&old.readyState<WebSocket.CLOSING)old.close();
    if(chat.open)chat.close();
    clearTimeout(chatTimer);chatRecent=false;feed.replaceChildren();updateFeed();
    clearPeers();notice(message);update();
  }
  function remember(p){
    if(!p?.id||typeof p.name!=='string'||peers.has(p.id))return;
    peers.set(p.id,{name:p.name,actor:makeWalker(scene),label:nametag(scene,p.name),target:null,current:null});
    if(p.state)sync(p.id,p.state);
  }
  function sync(id,state){
    const p=peers.get(id);
    if(!p||!Array.isArray(state)||![9,10].includes(state.length))return;
    p.target=state;
    if(!p.current||Math.hypot(p.current[0]-state[0],p.current[2]-state[2])>15||p.current[8]!==state[8]||p.current[9]!==state[9]){p.current=state.slice();p.snap=true;}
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
    const conn=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/play');
    socket=conn;notice('正在连接联机服务…');update();
    conn.addEventListener('open',()=>conn.send(JSON.stringify({type,name:nickname,code:token})));
    conn.addEventListener('message',event=>{
      if(conn!==socket)return;
      let p;try{p=JSON.parse(event.data)}catch{return}
      if(p.type==='error'){stop(p.message);return}
      if(p.type==='joined'){
        room=p.code;code.value=room;
        p.peers.forEach(remember);onJoined(p.slot);
        notice('已进入房间 '+room+'。再点一次「联机」可查看房间码。');
        update();dialog.close();
      }else if(p.type==='peer'){remember(p);update()}
      else if(p.type==='pose')sync(p.id,p.state);
      else if(room&&p.type==='chat'&&typeof p.name==='string')showLine(p.name,p.text);
      else if(room&&p.type==='chat-notice')showLine('',p.text);
      else if(p.type==='left'){remove(p.id);update()}
    });
    conn.addEventListener('close',()=>{if(conn===socket)stop(room?'联机已断开，可重新加入。':'连不上联机服务。请确认正在用 npm start 打开的网页。')});
  }
  trigger.addEventListener('click',()=>{
    prepare();
    if(localOnly)notice('当前是离线文件。要联机，请在项目目录运行 npm start，再打开 http://127.0.0.1:52150。');
    else if(!socket&&!room)notice('输入昵称后创建房间，或填写同学发来的房间码。');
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
  return {
    openChat,
    tick(now,dt,state){
      if(!room||socket?.readyState!==WebSocket.OPEN)return false;
      if(now-lastTime>=66){
        lastTime=now;
        const body=JSON.stringify({type:'pose',state:state()});
        if((body!==lastBody||now-lastSent>=1000)&&socket.bufferedAmount<4096){
          socket.send(body);lastBody=body;lastSent=now;
        }
      }
      let redraw=false;
      const easing=1-Math.exp(-dt*18);
      for(const p of peers.values()){
        if(!p.current||!p.target)continue;
        const a=p.current,b=p.target,root=p.actor.root;
        const visible=!!b[8], changed=root.visible!==visible;
        root.visible=p.label.tag.visible=visible;
        if(!visible){redraw||=changed;continue}
        let moved=changed||p.snap;p.snap=false;
        for(const k of [0,1,2,3,4,5,6]){
          const delta=k===3||k===4?angle(a[k],b[k]):b[k]-a[k];
          if(Math.abs(delta)>.001){a[k]+=(k===6&&Math.sign(a[k])!==Math.sign(b[k]))?delta:delta*easing;moved=true}
          else a[k]=b[k];
        }
        if(a[7]!==b[7]||a[9]!==b[9])moved=true;
        a[7]=b[7];a[8]=b[8];a[9]=b[9];
        if(moved){
          root.position.set(a[0],a[1],a[2]);root.rotation.y=a[3];
          if(a[9])p.actor.sitPose();else if(a[7])p.actor.flyPose(a[4],a[5]);else p.actor.pose(a[4],a[5],a[6]);
          p.label.tag.position.set(a[0],a[1]+(a[9]?1.79:2.04),a[2]);redraw=true;
        }
      }
      return redraw;
    }
  };
}
