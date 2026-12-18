// An invitation is not an animation. Only the server's paired acceptance
// starts a short visual overlay; neither inputs, physics nor camera are moved.
const CAP='hug-v1',STEADY=500;
const grounded=s=>!!s&&s[8]===1&&!s[9]&&!s[7]&&s[6]<0;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
const messages={unavailable:'不能拥抱了，请走到对方身边再试。',wait:'稍等一下再邀请。',busy:'对方或你正在互动。',expired:'拥抱邀请已过期。',declined:'本次拥抱已取消。',left:'对方已离开。'};
export function createPlayerHug({peers,send,say,dirty}){
  let self='',enabled=false,reach=1.55,duration=1850,pending=null,local=null;
  const playing=new Map();
  function reset(){self='';enabled=false;pending=local=null;playing.clear();dirty()}
  function join(msg){
    reset();self=msg.id;
    enabled=!!self&&msg.features?.includes(CAP);
    if(enabled){reach=msg.hugReach??1.55;duration=msg.hugDuration??1850}
  }
  function remove(id){
    if(pending?.peer===id)pending=null;
    for(const [who,pair] of playing)if(who===id||pair.partner===id)playing.delete(who);
    dirty();
  }
  function press(state){
    if(!enabled){say('当前服务未启用拥抱；更新联机端后可以一起玩。');return}
    local=state;
    if(pending?.incoming){
      if(performance.now()<pending.expires){send({type:'pose',state});send({type:'hug-accept',ticket:pending.ticket});pending=null;return}
      pending=null;
    }
    if(pending){say('已邀请，等对方按 G 回应。');return}
    if(!grounded(state)){say('先站稳，再靠近同学按 G。');return}
    const candidates=[...peers.entries()].filter(([,p])=>p.hug&&grounded(p.target)&&Math.abs(p.target[1]-state[1])<=.7)
      .map(([id,p])=>[dist(state,p.target),id]).filter(([d])=>d<=reach).sort((a,b)=>a[0]-b[0]);
    if(candidates.length){send({type:'pose',state});send({type:'hug-request',to:candidates[0][1]})}
    else say('走到一位支持拥抱的同学身边，再按 G。');
  }
  function decline(){
    if(!pending?.incoming)return;
    send({type:'hug-decline',ticket:pending.ticket});pending=null;
  }
  function event(m){
    if(!enabled)return;
    const now=performance.now();
    if(m.type==='hug-sent'&&peers.has(m.to)){
      pending={peer:m.to,ticket:m.ticket,incoming:false,expires:now+(m.ttl??8000)};
      say('已邀请'+peers.get(m.to).name+'拥抱，等对方按 G 回应。');
    }else if(m.type==='hug-invite'&&peers.has(m.from)){
      pending={peer:m.from,ticket:m.ticket,incoming:true,expires:now+m.ttl};
      say(peers.get(m.from).name+'想和你拥抱。按 G 接受，Esc 跳过。');
    }else if(m.type==='hug-note'){
      if(!['wait','busy'].includes(m.why))pending=null;
      if(messages[m.why])say(messages[m.why]);
    }else if(m.type==='hug-start'&&m.a!==m.b&&[m.a,m.b].every(id=>id===self||peers.has(id))){
      for(const [who,partner] of [[m.a,m.b],[m.b,m.a]])playing.set(who,{partner,at:now});
      if(m.a===self||m.b===self){pending=null;say('你们拥抱了一下。')}
      dirty();
    }
  }
  function tick(state,now){
    if(state)local=state;
    if(pending&&now>=pending.expires+500)pending=null;
    const was=playing.size>0;
    for(const [id,h] of playing){
      const a=id===self?local:peers.get(id)?.target;
      const b=h.partner===self?local:peers.get(h.partner)?.target;
      if(now-h.at>=duration||!grounded(a)||!grounded(b)||dist(a,b)>reach+.30)playing.delete(id);
    }
    return was;
  }
  function apply(id,actor){
    const h=playing.get(id);if(!h){if(actor.root.userData.hugWeight)actor.root.userData.hugWeight=0;return}
    const t=performance.now()-h.at,other=h.partner===self?local:peers.get(h.partner)?.target;
    if(!other||t<0||t>=duration)return;
    const w=smooth(t/350)*smooth((duration-t)/400);
    const spreading=1-smooth((t-220)/STEADY);
    const r=actor.root,dx=other[0]-r.position.x,dz=other[2]-r.position.z;
    if(Math.hypot(dx,dz)>.035){
      const yaw=Math.atan2(-dx,-dz),d=yaw-r.rotation.y;
      r.rotation.y+=Math.atan2(Math.sin(d),Math.cos(d))*w;
    }
    actor.hugPose?.(w,spreading);
    r.rotation.x-=.092*w;
    // Lean slightly inside reach; never change the position of either walker.
    r.userData.hugWeight=w;
  }
  return {join,reset,remove,press,decline,event,tick,playing:id=>playing.has(id),
    active:()=>playing.size>0,applyLocal:actor=>apply(self,actor),apply,
    capability:CAP};
}
