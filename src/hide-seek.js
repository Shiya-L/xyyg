import * as T from 'three';
import {HIDE_DEFAULTS, HIDE_ZONES} from './hide-seek-zones.js';

const $=s=>document.querySelector(s);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

function formatClock(ms){
  const s=Math.max(0,Math.ceil(ms/1000));
  const m=Math.floor(s/60),r=s%60;
  return String(m).padStart(2,'0')+':'+String(r).padStart(2,'0');
}

let sharedBeamTex=null;
function beamGradientTex(){
  if(sharedBeamTex)return sharedBeamTex;
  const c=document.createElement('canvas');c.width=16;c.height=128;
  const g=c.getContext('2d');
  const grad=g.createLinearGradient(0,0,0,128);
  grad.addColorStop(0,'rgba(255,244,210,0.0)');
  grad.addColorStop(0.14,'rgba(255,242,204,0.85)');
  grad.addColorStop(0.55,'rgba(255,236,188,0.28)');
  grad.addColorStop(1,'rgba(255,232,175,0.0)');
  g.fillStyle=grad;g.fillRect(0,0,16,128);
  sharedBeamTex=new T.CanvasTexture(c);
  sharedBeamTex.colorSpace=T.SRGBColorSpace;
  return sharedBeamTex;
}

function makeBeamMesh(color=0xffe9b0){
  // Cone tip at local origin (0,0,0), opening toward local +Z so Object3D.lookAt aims it cleanly.
  // Vertical gradient texture fades the far rim smoothly to zero alpha so no hard polygon disc appears.
  const geo=new T.ConeGeometry(1,1,32,1,true);
  geo.translate(0,-.5,0);
  geo.rotateX(-Math.PI/2);
  const mat=new T.MeshBasicMaterial({
    color,map:beamGradientTex(),transparent:true,opacity:.22,side:T.DoubleSide,
    depthWrite:false,blending:T.AdditiveBlending,fog:false,
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.visible=false;
  mesh.renderOrder=6;
  return {mesh,mat,dispose(){geo.dispose();mat.dispose()}};
}

export function createHideSeek({scene,audio,clear,toast,send,onForceMode,onDeepNight,onRefreshUI}){
  const hud=$('#hs-hud'),roleEl=$('#hs-role'),timerEl=$('#hs-timer'),aliveEl=$('#hs-alive'),clueEl=$('#hs-clue');
  const blind=$('#hs-blind'),blindTimer=$('#hs-blind-timer'),blindTitle=$('#hs-blind-title');
  const pulseEl=$('#hs-pulse');
  const actionsEl=$('#hs-actions'),flashBtn=$('#hs-flash-btn'),tagBtn=$('#hs-tag-btn'),crouchBtn=$('#hs-crouch-btn'),whistleBtn=$('#hs-whistle-btn');
  const summaryDialog=$('#hs-summary'),summaryWinner=$('#hs-sum-winner'),summaryReason=$('#hs-sum-reason'),summaryMvp=$('#hs-sum-mvp'),summaryList=$('#hs-sum-list'),summaryAgain=$('#hs-sum-again');

  const group=new T.Group();
  group.name='HideSeekFX';
  scene.add(group);

  // Local seeker flashlight (SpotLight + target + volumetric cone)
  const localSpot=new T.SpotLight(0xfff1cf,90,38,Math.PI*.145,.48,1.2);
  localSpot.visible=false;
  const localTarget=new T.Object3D();
  localSpot.target=localTarget;
  group.add(localSpot,localTarget);
  const localBeam=makeBeamMesh(0xffe9b0);
  group.add(localBeam.mesh);

  // Local hider subtle near-vision fill (visible only to self so dark walls are navigable)
  const hiderFill=new T.PointLight(0x88a2d4,1.35,5.8,1.6);
  hiderFill.visible=false;
  group.add(hiderFill);

  // Remote seeker beam pool (up to 4 visible cones + 2 real SpotLights for nearby seekers)
  const remoteBeams=[];
  for(let i=0;i<4;i++){
    const beam=makeBeamMesh(0xffdfa0);
    group.add(beam.mesh);
    let spot=null,target=null;
    if(i<2){
      spot=new T.SpotLight(0xffeec6,65,32,Math.PI*.14,.5,1.35);
      spot.visible=false;
      target=new T.Object3D();
      spot.target=target;
      group.add(spot,target);
    }
    remoteBeams.push({beam,spot,target});
  }

  // Shared ripple & final light pillar geometries
  const ringGeo=new T.RingGeometry(.84,1,28);
  ringGeo.rotateX(-Math.PI/2);
  const pillarGeo=new T.CylinderGeometry(.42,1.35,40,14,1,true);
  pillarGeo.translate(0,20,0);
  const ripples=[];

  let mode='roam';
  let selfId='';
  let hostId='';
  let options={seekSec:HIDE_DEFAULTS.seekSec,caughtMode:HIDE_DEFAULTS.caughtMode};
  let game=null; // server snapshot
  let phaseAnchorMs=0; // performance.now() when game.remainingMs was received
  let crouch=false;
  let flashOn=true;
  let lastWhistleAt=-Infinity;
  let lastHeartbeatAt=0;
  let pulseFade=0;
  let clueTimer=null;
  let lastSummaryRound=0;
  let tagCandidate=null;
  let lastTagSentAt=0;
  const flashZones=new Map(); // zoneId -> expiresAt (performance.now())

  const isMode=()=>mode==='hideseek';
  const phase=()=>isMode()&&game?game.phase:'lobby';
  const isActive=()=>{const p=phase();return p==='hiding'||p==='seeking'};
  const myRole=()=>isMode()&&game&&selfId?(game.roles?.[selfId]||'spectator'):null;
  const isHost=()=>!!selfId&&selfId===hostId;
  const isSpectator=()=>isActive()&&myRole()==='spectator';
  const isSeeker=()=>isActive()&&myRole()==='seeker';
  const isHider=()=>isActive()&&myRole()==='hider';
  const isBlinded=()=>phase()==='hiding'&&myRole()==='seeker';

  function remainingMs(now=performance.now()){
    if(!isActive()||!game)return 0;
    return Math.max(0,(game.remainingMs||0)-(now-phaseAnchorMs));
  }
  function isFinalMinute(now=performance.now()){
    return phase()==='seeking'&&remainingMs(now)<=HIDE_DEFAULTS.finalThresholdSec*1000;
  }

  function clearRipples(){
    while(ripples.length){
      const r=ripples.pop();
      r.ring.removeFromParent();r.ringMat.dispose();
      if(r.pillar){r.pillar.removeFromParent();r.pillarMat.dispose()}
    }
  }
  function hideAllLights(){
    localSpot.visible=false;
    localBeam.mesh.visible=false;
    hiderFill.visible=false;
    for(const rb of remoteBeams){
      rb.beam.mesh.visible=false;
      if(rb.spot)rb.spot.visible=false;
    }
  }

  function reset(){
    mode='roam';selfId='';hostId='';game=null;
    crouch=false;flashOn=true;tagCandidate=null;pulseFade=0;lastSummaryRound=0;
    flashZones.clear();clearRipples();hideAllLights();
    clearTimeout(clueTimer);
    if(summaryDialog.open)summaryDialog.close();
    onDeepNight(false);
    syncDOM();
    onRefreshUI();
  }

  function roleLabel(role){
    return role==='seeker'?'巡查员':role==='hider'?'躲藏者':'观战中（禁言）';
  }

  function syncDOM(){
    const active=isActive(),role=myRole(),ph=phase();
    document.body.classList.toggle('hs-active',active);
    document.body.classList.toggle('hs-blind',isBlinded());
    document.body.classList.toggle('hs-spectator',isSpectator());
    hud.hidden=!active;
    blind.hidden=!isBlinded();
    actionsEl.hidden=!active||role==='spectator'||isBlinded();
    if(active){
      roleEl.textContent=roleLabel(role);
      roleEl.dataset.role=role||'spectator';
      const roles=Object.values(game?.roles||{});
      const aliveCount=roles.filter(r=>r==='hider').length;
      const seekerCount=roles.filter(r=>r==='seeker').length;
      aliveEl.textContent=ph==='hiding'?`准备躲藏 · ${aliveCount} 人`:`存活 ${aliveCount} · 巡查 ${seekerCount}`;
      const rem=remainingMs();
      timerEl.textContent=formatClock(rem);
      timerEl.classList.toggle('urgent',ph==='seeking'&&rem<=HIDE_DEFAULTS.finalThresholdSec*1000);
      if(isBlinded()){
        blindTitle.textContent='你是本局巡查员 · 闭眼倒计时';
        blindTimer.textContent=String(Math.max(0,Math.ceil(rem/1000)));
      }
      flashBtn.hidden=role!=='seeker';
      tagBtn.hidden=role!=='seeker'||ph!=='seeking';
      crouchBtn.hidden=role!=='hider';
      whistleBtn.hidden=role!=='hider'||ph!=='seeking';
      flashBtn.setAttribute('aria-pressed',String(flashOn));
      flashBtn.innerHTML=(flashOn?'手电：开':'手电：关')+'<kbd class="key">Q</kbd>';
      crouchBtn.setAttribute('aria-pressed',String(crouch));
      crouchBtn.innerHTML=(crouch?'起身':'蹲伏')+'<kbd class="key">C</kbd>';
      updateTagButton();
    }else{
      pulseEl.style.opacity='0';
      clueEl.hidden=true;
    }
  }

  function updateTagButton(){
    if(tagBtn.hidden)return;
    if(tagCandidate){
      tagBtn.disabled=false;
      tagBtn.classList.add('ready');
      tagBtn.innerHTML=`抓捕 ${tagCandidate.name}<kbd class="key">E</kbd>`;
    }else{
      tagBtn.disabled=true;
      tagBtn.classList.remove('ready');
      tagBtn.innerHTML='靠近抓捕<kbd class="key">E</kbd>';
    }
  }

  function showClueBanner(text,ms=5200){
    if(!text)return;
    clueEl.textContent=text;
    clueEl.hidden=false;
    clearTimeout(clueTimer);
    clueTimer=setTimeout(()=>{clueEl.hidden=true},ms);
  }

  function showSummary(summary){
    if(!summary)return;
    summaryWinner.textContent=summary.winner==='seekers'?'巡查员获胜':'躲藏者获胜';
    summaryWinner.dataset.winner=summary.winner;
    summaryReason.textContent=summary.reason||'';
    const badges=[];
    if(summary.mvpSeeker)badges.push(`最佳巡查：${summary.mvpSeeker.name}（抓获 ${summary.mvpSeeker.tags} 人）`);
    if(summary.mvpHider)badges.push(`最强潜伏：${summary.mvpHider.name}（坚持 ${summary.mvpHider.survivedSec} 秒）`);
    const tauntKing=summary.players?.find(p=>p.tauntSuccess>0);
    if(tauntKing)badges.push(`头号显眼包：${tauntKing.name}`);
    summaryMvp.textContent=badges.join(' · ')||`本局耗时 ${summary.durationSec} 秒`;
    summaryList.replaceChildren();
    for(const p of summary.players||[]){
      const li=document.createElement('li');
      const roleText=p.initialRole==='seeker'?'巡查员':'躲藏者';
      const statusText=p.initialRole==='seeker'
        ?`抓获 ${p.tags} 人`
        :p.caught
          ?`被抓（${p.lastZone||'校园'}）`
          :`存活（${p.lastZone||'校园'}）`;
      li.innerHTML=`<strong></strong><span>${roleText}</span><em>${statusText}</em>`;
      li.querySelector('strong').textContent=p.name;
      summaryList.append(li);
    }
    summaryAgain.hidden=!isHost();
    if(!summaryDialog.open)summaryDialog.showModal();
  }

  function applyState(payload){
    const prevPhase=phase();
    const prevRole=myRole();
    if(payload.selfId)selfId=payload.selfId;
    if(payload.mode)mode=payload.mode;
    if('hostId' in payload)hostId=payload.hostId||'';
    if(payload.options)options=payload.options;
    game=payload.game??null;
    phaseAnchorMs=performance.now();

    const nextPhase=phase();
    const nextRole=myRole();

    if(nextPhase==='hiding'&&prevPhase!=='hiding'){
      crouch=false;flashOn=true;tagCandidate=null;
      flashZones.clear();clearRipples();
      if(summaryDialog.open)summaryDialog.close();
      onDeepNight(false);
      onForceMode({phase:'hiding',role:nextRole});
      audio.playBell('work');
    }else if(nextPhase==='seeking'&&prevPhase!=='seeking'){
      crouch=false;flashOn=true;tagCandidate=null;
      onDeepNight(true);
      onForceMode({phase:'seeking',role:nextRole});
      audio.playBell('break');
      toast(nextRole==='seeker'?'熄灯了！打开手电筒抓出躲藏者！':'熄灯了！小心手电筒光柱！');
    }else if(nextPhase==='seeking'&&prevRole!==nextRole){
      // Infected into seeker or turned into spectator mid-round
      crouch=false;flashOn=true;tagCandidate=null;
      onForceMode({phase:'seeking',role:nextRole,roleChanged:true});
    }else if(nextPhase==='ended'&&prevPhase!=='ended'){
      crouch=false;tagCandidate=null;pulseFade=0;
      flashZones.clear();clearRipples();hideAllLights();
      onDeepNight(false);
      onForceMode({phase:'ended',role:nextRole});
      if(game?.summary&&game.round!==lastSummaryRound){
        lastSummaryRound=game.round;
        showSummary(game.summary);
      }
    }else if(nextPhase==='lobby'&&prevPhase!=='lobby'){
      crouch=false;tagCandidate=null;pulseFade=0;
      flashZones.clear();clearRipples();hideAllLights();
      onDeepNight(false);
      onForceMode({phase:'lobby',role:null});
    }

    syncDOM();
    onRefreshUI();
  }

  function onClue(msg){
    if(!isActive())return;
    const now=performance.now();
    if(msg.text)showClueBanner(msg.text,msg.kind==='final'?6500:5000);
    if(Array.isArray(msg.zones)){
      const ttl=msg.kind==='final'?6500:5200;
      for(const zid of msg.zones)flashZones.set(zid,now+ttl);
    }
    if(Array.isArray(msg.ripples)){
      for(const r of msg.ripples){
        const strong=!!r.strong||msg.kind==='final'||msg.kind==='taunt';
        const color=msg.kind==='taunt'?0xff7b66:strong?0xffd778:0x78e8d8;
        const ringMat=new T.MeshBasicMaterial({color,transparent:true,opacity:.85,side:T.DoubleSide,depthWrite:false,fog:false});
        const ring=new T.Mesh(ringGeo,ringMat);
        ring.position.set(r.x,Math.max(.12,(r.y||0)+.15),r.z);
        ring.renderOrder=7;
        group.add(ring);
        let pillar=null,pillarMat=null;
        if(strong){
          pillarMat=new T.MeshBasicMaterial({color,transparent:true,opacity:.26,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,fog:false});
          pillar=new T.Mesh(pillarGeo,pillarMat);
          pillar.position.set(r.x,Math.max(0,r.y||0),r.z);
          pillar.renderOrder=7;
          group.add(pillar);
        }
        ripples.push({x:r.x,y:r.y||0,z:r.z,strong,createdAt:now,duration:strong?3200:4000,ring,ringMat,pillar,pillarMat});
      }
    }
    audio.playWhistle(msg.kind||'broadcast');
  }

  function onTagged(msg){
    audio.playTagSound();
    const verb=msg.infected?'已被转为巡查员！':'进入观战！';
    toast(`${msg.seekerName} 在「${msg.zoneName}」抓住了 ${msg.targetName}，${verb}`);
  }

  function toggleFlashlight(){
    if(!isSeeker()||phase()!=='seeking')return false;
    flashOn=!flashOn;
    audio.playFlashlightClick(flashOn);
    syncDOM();
    return true;
  }

  function toggleCrouch(seated=false){
    if(!isHider()||seated)return false;
    crouch=!crouch;
    syncDOM();
    return true;
  }

  function sendWhistle(){
    if(!isHider()||phase()!=='seeking')return false;
    const now=performance.now();
    const wait=HIDE_DEFAULTS.whistleCooldownMs-(now-lastWhistleAt);
    if(wait>0){toast(`口哨冷却中（${Math.ceil(wait/1000)} 秒）`);return false}
    lastWhistleAt=now;
    send({type:'game-whistle'});
    toast('已吹响挑衅口哨！');
    return true;
  }

  function tryTag(){
    if(!isSeeker()||phase()!=='seeking'||!tagCandidate)return false;
    const now=performance.now();
    if(now-lastTagSentAt<350)return false;
    lastTagSentAt=now;
    send({type:'game-tag',targetId:tagCandidate.id});
    return true;
  }

  flashBtn.onclick=toggleFlashlight;
  crouchBtn.onclick=()=>toggleCrouch(false);
  whistleBtn.onclick=sendWhistle;
  tagBtn.onclick=tryTag;
  summaryAgain.onclick=()=>{summaryDialog.close();send({type:'game-start'})};

  function hasLineOfSight(ax,az,bx,bz){
    const dist=Math.hypot(bx-ax,bz-az);
    if(dist<=.8)return true;
    const steps=Math.max(2,Math.ceil(dist/.65));
    for(let i=1;i<steps;i++){
      const t=i/steps;
      if(!clear(ax+(bx-ax)*t,az+(bz-az)*t))return false;
    }
    return true;
  }

  function getPeerRole(id){
    return isMode()&&game?.roles?game.roles[id]||null:null;
  }

  function canSeePeerOnMap(id){
    if(!isActive())return true;
    const mine=myRole(),theirs=getPeerRole(id);
    if(!mine||!theirs)return false;
    if(mine==='spectator')return true;
    return mine===theirs;
  }

  function canSeePeerNametag(id){
    if(!isActive())return true;
    const mine=myRole(),theirs=getPeerRole(id);
    if(mine==='spectator')return true;
    return !!mine&&mine===theirs;
  }

  function getMapOverlay(now=performance.now()){
    if(!isActive())return null;
    const zones=[];
    const showFlash=myRole()==='seeker'||myRole()==='spectator';
    for(const [zid,exp] of flashZones.entries()){
      if(now>=exp){flashZones.delete(zid);continue}
      if(!showFlash)continue;
      const zDef=HIDE_ZONES.find(z=>z.id===zid);
      if(zDef){
        const left=(exp-now)/5200;
        const pulse=.45+.55*Math.sin(now*.012);
        zones.push({...zDef,alpha:clamp(left,0,1)*(.14+.16*pulse)});
      }
    }
    return {
      peerColor:myRole()==='hider'?'#249c78':'#e55d3c',
      flashZones:zones,
    };
  }

  function tick(now,dt,{walker,walkerY,camera,viewIndex,peers}){
    if(!isActive()){hideAllLights();return false}
    let redraw=false;

    // Update countdown clock display smoothly
    const rem=remainingMs(now);
    const nextClock=formatClock(rem);
    if(timerEl.textContent!==nextClock){
      timerEl.textContent=nextClock;
      timerEl.classList.toggle('urgent',phase()==='seeking'&&rem<=HIDE_DEFAULTS.finalThresholdSec*1000);
    }
    if(isBlinded()){
      const sec=String(Math.max(0,Math.ceil(rem/1000)));
      if(blindTimer.textContent!==sec)blindTimer.textContent=sec;
    }

    const seeking=phase()==='seeking';
    const role=myRole();
    const finalBoost=isFinalMinute(now);

    // 1. Local Seeker Flashlight & Beam
    const showLocalFlash=seeking&&role==='seeker'&&flashOn;
    if(showLocalFlash){
      const sx=-Math.sin(walker.yaw)*Math.cos(walker.pitch);
      const sy=Math.sin(walker.pitch);
      const sz=-Math.cos(walker.yaw)*Math.cos(walker.pitch);
      const originY=walkerY+1.34;
      const ox=walker.x+sx*.28,oy=originY,oz=walker.z+sz*.28;
      const range=finalBoost?48:38;
      localSpot.distance=range;
      localSpot.intensity=finalBoost?120:90;
      localSpot.position.set(ox,oy,oz);
      localTarget.position.set(ox+sx*14,oy+sy*14,oz+sz*14);
      localSpot.visible=true;

      const beamLen=finalBoost?24:18;
      const beamRadius=beamLen*Math.tan(Math.PI*.135);
      localBeam.mesh.position.set(ox+sx*.35,oy-.06,oz+sz*.35);
      localBeam.mesh.scale.set(beamRadius,beamRadius,beamLen);
      localBeam.mesh.lookAt(ox+sx*20,oy+sy*20,oz+sz*20);
      localBeam.mat.opacity=viewIndex===1?.05:.22;
      localBeam.mesh.visible=true;
      redraw=true;
    }else{
      if(localSpot.visible||localBeam.mesh.visible){
        localSpot.visible=false;localBeam.mesh.visible=false;redraw=true;
      }
    }

    // 2. Local Hider near-vision fill
    if(seeking&&role==='hider'){
      hiderFill.position.set(walker.x,walkerY+(crouch?1.0:1.45),walker.z);
      hiderFill.visible=true;
    }else if(hiderFill.visible){
      hiderFill.visible=false;redraw=true;
    }

    // 3. Remote Seekers' Flashlights (visible sweeping cones for all!)
    let usedBeams=0;
    if(seeking){
      const remoteSeekers=peers
        .filter(p=>p.visible&&getPeerRole(p.id)==='seeker'&&(p.flashOn??1))
        .sort((a,b)=>Math.hypot(a.x-walker.x,a.z-walker.z)-Math.hypot(b.x-walker.x,b.z-walker.z));
      for(const p of remoteSeekers){
        if(usedBeams>=remoteBeams.length)break;
        const rb=remoteBeams[usedBeams++];
        const pitch=p.pitch??0;
        const sx=-Math.sin(p.yaw)*Math.cos(pitch);
        const sy=Math.sin(pitch);
        const sz=-Math.cos(p.yaw)*Math.cos(pitch);
        const ox=p.x+sx*.35,oy=(p.y??0)+1.26,oz=p.z+sz*.35;
        const beamLen=finalBoost?24:18;
        const beamRadius=beamLen*Math.tan(Math.PI*.135);
        rb.beam.mesh.position.set(ox,oy,oz);
        rb.beam.mesh.scale.set(beamRadius,beamRadius,beamLen);
        rb.beam.mesh.lookAt(ox+sx*20,oy+sy*20,oz+sz*20);
        rb.beam.mat.opacity=.26;
        rb.beam.mesh.visible=true;
        if(rb.spot){
          rb.spot.distance=finalBoost?42:32;
          rb.spot.position.set(ox,oy,oz);
          rb.target.position.set(ox+sx*14,oy+sy*14,oz+sz*14);
          rb.spot.visible=true;
        }
        redraw=true;
      }
    }
    for(let i=usedBeams;i<remoteBeams.length;i++){
      const rb=remoteBeams[i];
      if(rb.beam.mesh.visible){rb.beam.mesh.visible=false;redraw=true}
      if(rb.spot?.visible){rb.spot.visible=false;redraw=true}
    }

    // 4. Soundwave Ripples & Final Light Pillars
    for(let i=ripples.length-1;i>=0;i--){
      const r=ripples[i];
      const u=(now-r.createdAt)/r.duration;
      if(u>=1){
        r.ring.removeFromParent();r.ringMat.dispose();
        if(r.pillar){r.pillar.removeFromParent();r.pillarMat.dispose()}
        ripples.splice(i,1);redraw=true;continue;
      }
      const dist=Math.hypot(r.x-camera.position.x,r.z-camera.position.z);
      const visible=r.strong||dist<=80;
      const radius=1+u*(r.strong?16:11);
      r.ring.visible=visible;
      r.ring.scale.setScalar(radius);
      r.ringMat.opacity=(1-u)*.82;
      if(r.pillar){
        r.pillar.visible=visible;
        r.pillarMat.opacity=(1-u)*.28;
      }
      redraw=true;
    }

    // 5. Tagging candidate detection (Seeker only)
    let nextCandidate=null;
    if(seeking&&role==='seeker'){
      let bestDist=HIDE_DEFAULTS.tagReachClient;
      for(const p of peers){
        if(!p.visible||getPeerRole(p.id)!=='hider')continue;
        const dist=Math.hypot(p.x-walker.x,((p.y??0)-walkerY)*.8,p.z-walker.z);
        if(dist<=bestDist&&hasLineOfSight(walker.x,walker.z,p.x,p.z)){
          bestDist=dist;nextCandidate=p;
        }
      }
    }
    if(nextCandidate?.id!==tagCandidate?.id){
      tagCandidate=nextCandidate;
      updateTagButton();
    }

    // 6. Heartbeat proximity alert (< 28m between opposing factions)
    if(seeking&&(role==='seeker'||role==='hider')){
      let minDist=Infinity;
      const want=role==='seeker'?'hider':'seeker';
      for(const p of peers){
        if(!p.visible||getPeerRole(p.id)!==want)continue;
        const d=Math.hypot(p.x-walker.x,p.z-walker.z);
        if(d<minDist)minDist=d;
      }
      if(minDist<28){
        const intensity=clamp((28-minDist)/22,0,1);
        const interval=1150-intensity*780;
        if(now-lastHeartbeatAt>=interval){
          lastHeartbeatAt=now;
          audio.playHeartbeat(intensity);
          pulseFade=.18+intensity*.44;
        }
      }
    }
    if(pulseFade>.005){
      pulseFade*=Math.exp(-dt*4.2);
      pulseEl.style.opacity=pulseFade.toFixed(3);
    }else if(pulseEl.style.opacity!=='0'){
      pulseEl.style.opacity='0';
    }

    return redraw;
  }

  return {
    applyState,
    onClue,
    onTagged,
    reset,
    tick,
    toggleFlashlight,
    toggleCrouch,
    sendWhistle,
    tryTag,
    isMode,
    isActive,
    phase,
    myRole,
    isHost,
    getHostId:()=>hostId,
    isSpectator,
    isSeeker,
    isHider,
    isBlinded,
    isCrouching:()=>isHider()&&crouch,
    isFlashOn:()=>isSeeker()&&flashOn,
    getOptions:()=>options,
    getGame:()=>game,
    getPeerRole,
    canSeePeerOnMap,
    canSeePeerNametag,
    getMapOverlay,
    clearCrouch(){if(crouch){crouch=false;syncDOM()}},
    hasTagTarget:()=>!!tagCandidate,
    speedMultiplier:()=>phase()==='seeking'&&myRole()==='seeker'?(isFinalMinute()?1.18:1.12):(isHider()&&crouch?.46:1),
  };
}
