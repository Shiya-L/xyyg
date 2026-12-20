import {bindFacadeStudy} from './facade-study.js';
import {marketMask,marketRoofAt} from './indoor-market.js';
import {installCampusRadio} from './campus-radio.js';
import {loadRadioHorn,mountRadioSpeakers} from './campus-radio-speakers.js';
import * as T from 'three';
import {createEntryScreenVideo} from './entry-screen-video.js';
import {createCampusItems} from './interact-items.js';
import {loadSkydiveDisplay} from './skydive-display.js';
import {loadFirstPersonArm,createFirstPersonHands} from './first-person-hand.js';
import {pickClassDoor,updateClassDoors} from './class-door-control.js';
import {v,PI} from './kit.js';
import {campus} from './campus.js';
import {loadMainGate,isLegacyGate} from './main-gate.js';
import {loadPlinthModel,loadCampusZone,loadClassroomModel,hasModelZone} from './campus-models.js';
import {MODELS,MODEL_SIZES,TEXTURES} from './asset-manifest.js';
import {loadBakedImage,onBakedTextureReady} from './baked.js';
import {makeWalker,cameraDistance,jumpHeight,JUMP_TIME} from './walker.js';
import {SKIN_OPTIONS,normalizeSkin} from './walker-skins.js';
import {loadNaiwa} from './naiwa-player.js';
import {lighting} from './light.js';
import {createWeather} from './weather.js';
import {createSnowCover} from './snow-cover.js';
import {loadExteriorBrickMap} from './exterior-brick.js';
import {applyReview} from './local-scene-review.js';
import {createMouseLook, mousePitch} from './mouse-look.js';
import {mainRoofHeight,redRoofHeight} from './main-roof.js';
import {createSeatPicker,seatRoomAt,SEATED_HIP,SEATED_EYE} from './seating.js';
import {createMultiplayer} from './multiplayer.js';
import {spots,maps,indexText,icon,fromMap} from './navigation.js';
import {northWall,eastGate,entryDisplay,displayCeiling} from './site-plan.js';
import {createCampusAudio} from './audio-ambience.js';
import {createPomodoro} from './pomodoro.js';
import {createGuestbook} from './guestbook.js';
import {createHideSeek} from './hide-seek.js';
import {createTerritory} from './territory.js';
import {clampToArena} from './territory-rules.js';
import {createAssistant} from './assistant.js';
import {eastFence,westFence,northFence,southFence} from './field-access.js';

const $=selector=>document.querySelector(selector), canvas=$('#campus');
const clamp=T.MathUtils.clamp, lerp=T.MathUtils.lerp;
const compact=matchMedia('(pointer:coarse)').matches;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
const loading=$('#loading');
let toastTimer;
function toast(text){
  const el=$('#toast');el.textContent=text;el.style.opacity=1;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.style.opacity=0,2200);
}
async function start(){
  const review=location.protocol==='file:'?new URLSearchParams(location.search).get('photo'):null;
  document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i));
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(47,1,.35,2100);
  const progressBar=$('#loading .progress span'),streamStatus=$('#stream-status');
  const initialClass19=location.hash==='#19';
  const expectMainGate=!isLegacyGate();
  const expectClassroom=hasModelZone('classroom');
  const outdoorQueue=['main','teaching','mainGate','sport','gate','tanwei','exteriorWindows']
    .filter(id=>id==='mainGate'?expectMainGate:hasModelZone(id));
  const pending={};
  for(const id of outdoorQueue)pending[id]=true;
  if(expectClassroom)pending.classroom=true;
  if(progressBar)progressBar.style.width='35%';
  const [chongliPlinth,fictionalPassage,classWings,landscapeBench,landscapeDrain,plazaGinkgo,plazaTreeWell,naiwa,nativeArm,radioHorn,redBrickMap]=await Promise.all([
    loadPlinthModel(),
    loadCampusZone('fictionalPassage'),
    loadCampusZone('classWings'),
    loadCampusZone('landscapeBench'),
    loadCampusZone('landscapeDrain'),
    loadCampusZone('plazaGinkgo'),
    loadCampusZone('plazaTreeWell'),
    loadNaiwa(scene),
    loadFirstPersonArm(),
    loadRadioHorn(),
    TEXTURES['clay-albedo']?loadExteriorBrickMap(TEXTURES['clay-albedo'],TEXTURES['clay-normal']):Promise.resolve(null),
    loadBakedImage('map-small'),
  ]);
  if(progressBar)progressBar.style.width='100%';
  const firstHands=createFirstPersonHands(renderer,canvas,nativeArm,MODELS['skydive-display']?{tafi:null,naiwa}:null);
  const models={pending};
  if(chongliPlinth)models.chongliPlinth=chongliPlinth;
  if(fictionalPassage)models.fictionalPassage=fictionalPassage;
  if(classWings)models.classWings=classWings;
  if(landscapeBench)models.landscapeBench=landscapeBench;
  if(landscapeDrain)models.landscapeDrain=landscapeDrain;
  if(plazaGinkgo)models.plazaGinkgo=plazaGinkgo;
  if(plazaTreeWell)models.plazaTreeWell=plazaTreeWell;
  let gate=null;
  const nonCampus=new Set(scene.children);
  const world=campus(scene,gate,models,redBrickMap);
  const radios=mountRadioSpeakers(scene,radioHorn,world);
  canvas.dataset.pavingDetail=redBrickMap?'native':'fallback';
  canvas.dataset.radioSpeakers=String(radios.filter(e=>e.art).length);
  canvas.dataset.radioWallSpeakers=String(radios.filter(e=>e.wall&&e.art).length);
  const snowCover=createSnowCover(scene.children.filter(o=>!nonCampus.has(o)),[...world.seatRooms,marketMask]);
  const activeModelList=()=>Object.keys(models).filter(k=>k!=='chongliPlinth'&&k!=='pending').join(',');
  canvas.dataset.models=activeModelList();
  canvas.dataset.chongliPlinth=models.chongliPlinth?'blender':'legacy';
  canvas.dataset.gate=expectMainGate?'pending':'legacy';
  const zoneProgress=new Map();
  const zoneSizeKey={mainGate:'main-gate',exteriorWindows:'exterior-windows',classWings:'class-wings',fictionalPassage:'fictional-passage'};
  for(const id of outdoorQueue){
    const key=zoneSizeKey[id]||id;
    zoneProgress.set(id,[0,MODEL_SIZES[key]||1]);
  }
  let outdoorDone=0;
  function updateStreamBadge(){
    if(!streamStatus||!outdoorQueue.length)return;
    if(outdoorDone>=outdoorQueue.length){streamStatus.hidden=true;return}
    let sumL=0,sumT=0;
    for(const [l,t] of zoneProgress.values()){sumL+=l;sumT+=t}
    const pct=sumT?Math.min(99,Math.round(sumL/sumT*100)):0;
    streamStatus.hidden=false;
    streamStatus.textContent='正在载入精细建筑 · '+outdoorDone+'/'+outdoorQueue.length+'（'+pct+'%）';
  }
  let classroomRequested=false;
  function ensureClassroom(){
    loadBakedImage(expectClassroom?'floor-class19-model':'floor-class19-legacy');
    if(classroomRequested||!expectClassroom)return;
    classroomRequested=true;
    loadClassroomModel().then(model=>{
      if(!model)return;
      models.classroom=model;
      delete pending.classroom;
      world.attachZoneModel('classroom',model);
      canvas.dataset.models=activeModelList();
      dirty=true;
    });
  }
  const pendingOutdoor=outdoorQueue.slice();
  const inFlightOutdoor=new Set();
  const finishedOutdoor=new Set();
  let entryVideo=null;
  function finishOutdoorZone(id,model){
    inFlightOutdoor.delete(id);
    if(!finishedOutdoor.has(id)){
      finishedOutdoor.add(id);
      outdoorDone++;
      const entry=zoneProgress.get(id);
      if(entry)entry[0]=entry[1];
    }
    if(model){
      if(id==='mainGate'){gate=model;canvas.dataset.gate='blender'}
      else {models[id]=model;canvas.dataset.models=activeModelList()}
      delete pending[id];
      world.attachZoneModel(id,model);
      snowCover.addRoot(model);
      if(id==='gate')entryVideo?.refreshTarget();
      renderer.shadowMap.needsUpdate=true;
      dirty=true;
    }
    updateStreamBadge();
    pumpOutdoorQueue();
    if(outdoorDone>=outdoorQueue.length&&!classroomRequested&&expectClassroom){
      if(globalThis.requestIdleCallback)requestIdleCallback(()=>ensureClassroom(),{timeout:2500});
      else setTimeout(()=>ensureClassroom(),800);
    }
  }
  function pumpOutdoorQueue(){
    // Limit concurrency to 2 so priority zones finish rapidly even on 1 Mbps links.
    while(inFlightOutdoor.size<2&&pendingOutdoor.length){
      const id=pendingOutdoor.shift();
      if(finishedOutdoor.has(id)||inFlightOutdoor.has(id))continue;
      inFlightOutdoor.add(id);
      const onProg=(l,t)=>{
        const entry=zoneProgress.get(id);
        if(entry){entry[0]=l;if(t)entry[1]=Math.max(entry[1],t)}
        updateStreamBadge();
      };
      const job=id==='mainGate'?loadMainGate(onProg):loadCampusZone(id,onProg);
      job.then(model=>finishOutdoorZone(id,model),()=>finishOutdoorZone(id,null));
    }
  }
  function prioritizeZone(id){
    if(finishedOutdoor.has(id)||inFlightOutdoor.has(id))return;
    const idx=pendingOutdoor.indexOf(id);
    if(idx>0){pendingOutdoor.splice(idx,1);pendingOutdoor.unshift(id)}
    pumpOutdoorQueue();
  }
  if(initialClass19)ensureClassroom();
  const skinKey='xyyg-avatar-skin';
  let selectedSkin='classic';
  try{selectedSkin=normalizeSkin(localStorage.getItem(skinKey))}catch{}
  const steve=makeWalker(scene,selectedSkin);
  // Keep the local character independent from the outfit shared with the room.
  const characterKey='xyyg-local-player-character';
  const hasTafi=!!MODELS['tafi-v7'];
  let tafi=null,tafiPromise=null,wantedAvatar='steve';
  const avatars=new Map([['steve',steve],['naiwa',naiwa]]);
  if(naiwa)canvas.dataset.naiwaBones=String(naiwa.boneCount);
  let avatar=steve;
  canvas.dataset.skin=selectedSkin;
  canvas.dataset.avatar='steve';
  function ensureTafi(){
    if(tafi)return Promise.resolve(tafi);
    if(!hasTafi)return Promise.resolve(null);
    if(!tafiPromise){
      tafiPromise=import('./tafi-player.js').then(({loadTafi})=>loadTafi(scene)).then(loaded=>{
        if(loaded){
          tafi=loaded;
          avatars.set('tafi',loaded);
          firstHands.registerAvatar('tafi',loaded);
          canvas.dataset.tafiBones=String(loaded.boneCount);
          canvas.dataset.tafiMeshes=String(loaded.meshCount);
        }
        return loaded;
      });
    }
    return tafiPromise;
  }
  if(naiwa)canvas.dataset.naiwaBones=String(naiwa.boneCount);
  function chooseAvatar(id,save=true){
    const next=avatars.get(id);
    if(!next)return;
    wantedAvatar=id;
    avatar.root.visible=false;
    avatar=next;
    canvas.dataset.avatar=id;
    if(save)try{localStorage.setItem(characterKey,id)}catch{}
  }
  try{
    const saved=localStorage.getItem(characterKey);
    if(saved==='tafi'&&hasTafi){
      wantedAvatar='tafi';
      ensureTafi().then(loaded=>{
        if(loaded&&wantedAvatar==='tafi'){chooseAvatar('tafi',false);updateUI();dirty=true}
      });
    }else chooseAvatar(saved,false);
  }catch{}
  let stride=0,stepGain=0,followDepth=0,jump=-1,settlingCamera=false;
  let freeFly=false,landing=false,flightAlt=0,lastSpace=-Infinity,touchLift=0,flyPhase=0,flyBlend=0;
  const groundRoof=(x,z)=>world.plans.some(p=>['building','red'].includes(p.kind)&&Math.abs(x-p.x)<p.w/2+.45&&Math.abs(z-p.z)<p.d/2+.45);
  function flightFloor(x,z){
    if(x< -273||x>301||z<northWall+3||z>19)return Infinity;
    const roof=mainRoofHeight(x,z,!!(models.main||pending.main))??((models.teaching||pending.teaching)?redRoofHeight(x,z):null);
    if(roof!==null)return roof+.28;
    if(groundRoof(x,z))return 33;
    if(marketRoofAt(x,z))return marketRoofAt(x,z)+.20;
    return Math.max(displayCeiling(x,z),world.obstacleHeight(x,z));
  }
  let vitalsEpoch=0;
  function resetFreeFlight(){
    vitalsEpoch++;
    freeFly=landing=false;flightAlt=flyPhase=flyBlend=0;lastSpace=-Infinity;touchLift=0;keys.delete('Space');
  }
  function updateFlightUI(){
    document.body.classList.toggle('free-flight',freeFly);
    const toggle=$('#walker-flight');
    toggle.textContent=freeFly?'降落':'起飞';
    toggle.setAttribute('aria-pressed',String(freeFly));
    $('#walker-jump').hidden=freeFly||landing;
    $('#walker-up').hidden=$('#walker-down').hidden=!freeFly;
    $('#flight-status').hidden=!freeFly&&!landing;
    $('#flight-status').textContent=landing?'降落中':'飞行中 · '+flightAlt.toFixed(0)+' 米';
    canvas.dataset.flight=freeFly?'flying':landing?'landing':'ground';
    canvas.dataset.height=flightAlt.toFixed(2);
  }
  function toggleFreeFlight(){
    if(hideSeek?.isActive()||territory?.isActive())return;
    if(!ground()||seated||isDialog()||landing)return;
    cancel();lastSpace=-Infinity;
    const floor=flightFloor(walker.x,walker.z);
    if(freeFly){
      if(floor>0){toast('飞到空地上方再降落');return}
      freeFly=false;landing=flightAlt>.025;touchLift=0;
    }else{
      if(floor>0){toast('到室外空地再起飞');return}
      freeFly=true;flightAlt=jump<0?.36:Math.max(.36,jumpHeight(jump,.62));
      jump=-1;stepGain=0;
    }
    updateUI();
  }
  function startJump(){
    if(!ground()||seated||isDialog()||freeFly||landing||jump>=0)return;
    jump=0;dirty=true;
  }
  const light=lighting(scene,renderer,world,compact);
  const skies=createWeather(scene,world,{compact,reduce,modeled:!!models.main});
  let weather='clear';
  function setWeather(value){
    if(!['clear','rain','snow'].includes(value))return;
    weather=value;world.setExteriorWeather(value);skies.set(value);snowCover.set(value==='snow');light.change(time,weather);
    canvas.dataset.weather=value;
    document.querySelectorAll('[data-weather]').forEach(el=>{if(el.tagName==='BUTTON')el.setAttribute('aria-pressed',String(el.dataset.weather===value))});
    dirty=true;
  }
  const guide=$('#guide'),manual=$('#manual'),large=$('.largeMap canvas'),mini=$('#mini canvas');
  const drawMap=maps(world.plans,mini,large), pins=[];
  let beforeSeat=null,seated=null,mapMoved=false,returnView='fly';
  const pickSeat=createSeatPicker(world.seatRooms),seatButton=$('#seat'),seatPrompt=$('#seat-prompt');
  let seatInView=null;
  function targetSeat(){
    return ground()&&!seated&&!freeFly&&!landing&&jump<0&&!isDialog()
      ?pickSeat(walker,world.walkHeight(walker.x,walker.z)+1.57):null;
  }
  function updateSeatUI(){
    const here=ground()&&!freeFly&&!landing&&seatRoomAt(world.seatRooms,walker.x,walker.z);
    seatInView=here?targetSeat():null;
    seatButton.hidden=!here&&!seated;
    seatButton.textContent=seated?'站起来':seatInView?'坐下':'瞄准座位';
    seatButton.setAttribute('aria-disabled',String(!seated&&!seatInView));
    const worldTarget=canvas.dataset.itemTarget||canvas.dataset.itemPulled;
    seatPrompt.hidden=isDialog()||!seated&&(!seatInView||!!worldTarget);
    if(!seatPrompt.hidden)seatPrompt.textContent=compact?(seated?'设置 → 站起来':'设置 → 坐下'):(seated?'F · 起身':'F · 坐下');
    canvas.dataset.seat=seated?.id??'';
    canvas.dataset.aimSeat=seatInView?.id??'';
    document.body.classList.toggle('seat-aim',!!here&&!seated);
  }
  let mode='fly',index=0,showTags=true,time=0,tour=false,playingSince=0;
  let keys=new Set(),stickX=0,stickY=0,lastTime=performance.now(),flight=null;
  let dirty=true,ready=false,lastPaint=0;
  let orbit={x:0,z:0,r:200,yaw:0,down:.5},walker={x:0,z:0,yaw:0,pitch:0};
  const ground=()=>mode==='walk';
  const cameraViews=['third-back','first','third-front'];
  const cameraNames=['第三人称 · 背视','第一人称','第三人称 · 正视'];
  let seatCamera=1;
  const activeViewIndex=()=>seated?seatCamera:viewIndex;
  let viewIndex=0,hoverLook=false,lockPending=false,wantLock=false;
  const mouseLocked=()=>document.pointerLockElement===canvas;
  const look=createMouseLook();
  let prevMouse=null,settleUntil=0;
  function resetMouse(){look.reset();prevMouse=null;}
  function releaseLook(){
    wantLock=false;hoverLook=false;resetMouse();
    if(mouseLocked())document.exitPointerLock();
    updateLookUI();
  }
  function updateLookUI(){
    const active=ground()&&(mouseLocked()||hoverLook);
    const view=ground()?cameraViews[activeViewIndex()]:'fly';
    canvas.dataset.look=mouseLocked()?'locked':hoverLook?'hover':'free';
    canvas.dataset.view=view;
    document.body.classList.toggle('mouse-look',active);
    document.body.classList.toggle('show-reticle',ground()&&!seated&&view==='first');
    $('#walker-view').textContent=cameraNames[activeViewIndex()];
  }
  function cycleView(){
    if(!ground()||isDialog()||(seated&&avatar!==tafi))return;
    if(territory?.isActive()){
      if(territory.toggleCam()){viewIndex=2;followDepth=0;updateLookUI();dirty=true}
      return;
    }
    if(seated)seatCamera=seatCamera===1?2:1;
    else viewIndex=(viewIndex+1)%cameraViews.length;
    followDepth=0;updateLookUI();toast(cameraNames[activeViewIndex()]);dirty=true;
  }
  function enableHoverLook(){
    if(!wantLock||!ground()||isDialog())return;
    hoverLook=true;resetMouse();updateLookUI();
    toast('鼠标移到画面内即可转头，Esc 退出');
  }
  function captureMouse(){
    if(!ground()||isDialog()||mouseLocked()||lockPending||hoverLook)return;
    cancel();canvas.focus({preventScroll:true});wantLock=true;
    if(!canvas.requestPointerLock){enableHoverLook();return}
    lockPending=true;
    try{
      const pending=canvas.requestPointerLock();
      pending?.catch(()=>{lockPending=false;enableHoverLook()});
    }catch{lockPending=false;enableHoverLook()}
  }
  document.addEventListener('pointerlockchange',()=>{
    lockPending=false;resetMouse();
    if(mouseLocked()&&(!wantLock||!ground()||isDialog()))document.exitPointerLock();
    else if(mouseLocked()){hoverLook=false;settleUntil=performance.now()+65}
    else {wantLock=false;keys.clear()}
    updateLookUI();
  });
  document.addEventListener('pointerlockerror',()=>{
    lockPending=false;if(!hoverLook)enableHoverLook();
  });
  document.addEventListener('mousemove',e=>{
    if(!ground()||isDialog())return;
    if(mouseLocked()){
      if(performance.now()>=settleUntil)look.add(e.movementX,e.movementY);
    }else if(hoverLook){
      if(e.target!==canvas){prevMouse=null;return}
      if(prevMouse)look.add(e.clientX-prevMouse[0],e.clientY-prevMouse[1]);
      prevMouse=[e.clientX,e.clientY];
    }
  });
  const isDialog=()=>guide.open||manual.open||$('#room-dialog').open||$('#chat-dialog').open||$('#skin-dialog').open||$('#guestbook-dialog').open||$('#assistant-dialog').open||$('#hs-summary').open||$('#terr-summary').open||$('#facade-study-dialog').open||!!$('#campus-pack')?.open||!!$('#campus-radio')?.open;
  let lastMapX=NaN,lastMapZ=NaN,lastMapYaw=NaN,lastMapIndex=-1,lastMapPeers='';
  const map=(full=false)=>{
    let s=ground()?walker:orbit;
    const peers=multiplayer.getPeers();
    const overlay=hideSeek.getMapOverlay();
    const peerSig=peers.map(p=>p.id+':'+Math.round(p.x)+','+Math.round(p.z)).join('|')+'|'+(overlay?.flashZones?.length||0);
    if(!full){
      if(!overlay?.flashZones?.length&&index===lastMapIndex&&peerSig===lastMapPeers&&Math.hypot(s.x-lastMapX,s.z-lastMapZ)<.45&&Math.abs(s.yaw-lastMapYaw)<.03)return;
      lastMapX=s.x;lastMapZ=s.z;lastMapYaw=s.yaw;lastMapIndex=index;lastMapPeers=peerSig;
    }
    drawMap(full,s.x,s.z,s.yaw,index,peers,overlay);
  };
  onBakedTextureReady(key=>{
    if(key==='map-small'||key==='map-large'){
      lastMapIndex=-1;
      if(guide.open)map(true);
      else map(false);
    }
    dirty=true;
  });
  const safe=(x,z)=>{
    if(world.clear(x,z))return [x,z];
    for(let r=1;r<80;r++)for(let a=0;a<2*PI;a+=PI/20){
      const px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
      if(world.clear(px,pz))return [px,pz];
    }
    return [-4,-90];
  };
  function updateUI(){
    const foot=ground();
    document.body.classList.toggle('walking',foot);
    $('#fly').setAttribute('aria-pressed',!foot);
    $('#walk').setAttribute('aria-pressed',foot);
    $('#title').textContent=spots[index].name;

    updateSeatUI();
    $('#campus-pack-open').hidden=!foot||freeFly||landing||hideSeek.isActive()||territory.isActive();
    $('#walker-actions').hidden=!foot||!!seated&&avatar!==tafi;
    $('#walker-actions').classList.toggle('seat-view-only',!!seated&&avatar===tafi);
    updateFlightUI();
    if(!foot||seated)jump=-1;
    if(!foot&&(mouseLocked()||hoverLook||lockPending))releaseLook();
    updateLookUI();
    $('#list').querySelectorAll('button').forEach((el,i)=>el.classList.toggle('on',i===index));
    $('#tags').setAttribute('aria-pressed',showTags);
    dirty=true;
  }
  function play(value){
    tour=value;playingSince=performance.now();
    $('#play i').innerHTML=icon(tour?'pause':'play');
    $('#play span').textContent=tour?'暂停导览':'自动导览';
  }
  function cancel(){
    if(tour)play(false);
    flight=null;dirty=true;
  }
  function airAt(i){
    const [x,z,r,yaw,down]=spots[i].air;
    const factor=spots[i].galleryHeight||spots[i].fov?1:Math.min(1.64,Math.max(1,1.22/camera.aspect));
    return {x,z,r:r*factor,yaw,down};
  }
  function select(i,style=mode,animate=true,auto=false){
    if(!auto)play(false);
    if(guide.open)guide.close();
    const fromGallery=spots[index].galleryHeight&&!mapMoved;
    index=(i+spots.length)%spots.length;
    const spot=spots[index];
    if(index===1)prioritizeZone('mainGate');
    else if(index===3)prioritizeZone('main');
    else if(index===6)prioritizeZone('teaching');
    else if(index===7)loadBakedImage('floor-room');
    else if(index===8||index===18)prioritizeZone('sport');
    else if(index===10||index===11)ensureClassroom();
    else if(index===20)prioritizeZone('gate');
    const previousMode=mode;
    if(spot.indoor){returnView=style;style='walk'}
    resetFreeFlight();seated=null;beforeSeat=null;mapMoved=false;jump=-1;followDepth=0;resetMouse();
    mode=style;
    flight=null;
    if(ground()){
      let [x,z,yaw,pitch]=spot.walk;
      [x,z]=safe(x,z);walker={x,z,yaw,pitch};
    }else{
      const to=airAt(index);
      if(animate&&!reduce&&previousMode==='fly'&&!fromGallery&&!spot.galleryHeight){
        const dist=Math.hypot(to.x-orbit.x,to.z-orbit.z);
        flight={from:{...orbit},to,dist,start:performance.now(),length:900+Math.min(580,dist*3)};
      }else orbit=to;
    }
    if(auto)playingSince=performance.now();
    updateUI();
  }
  function toggleView(){
    if(hideSeek.isActive()){
      toast(hideSeek.isSpectator()?'观战期间保持航拍视角':'躲猫猫进行中，禁止切换航拍模式');
      return;
    }
    if(territory.isActive()){
      toast('操场围地博弈进行中，按 V 可切换 50° 战术视角与第三人称');
      return;
    }
    if(ground()){
      if(index===10)select(11,'fly');
      else if(index===7)select(6,'fly');
      else {
        cancel();resetFreeFlight();mode='fly';mapMoved=true;
        orbit={x:walker.x,z:walker.z,r:138,yaw:walker.yaw,down:.69};updateUI();
      }
    }else if(mapMoved){cancel();atPosition(orbit.x,orbit.z)}
    else select(index,'walk');
  }
  function atPosition(x,z){
    const a=safe(x,z);walker={x:a[0],z:a[1],yaw:orbit.yaw,pitch:.035};
    resetFreeFlight();mode='walk';mapMoved=true;nearestPlace();updateUI(); 
  }
  function nearestPlace(){
    const {x,z}=walker;
    let place;
    if(Math.hypot(x-203.5,z+172.15)<9)place=25;
    else if(x>165&&x<249&&z> -158&&z< -92)place=16;
    else if(x>123&&x<169&&z> -47)place=17;
    else if(x< -155&&z< -192)place=18;
    else if(Math.hypot(x-59,z+43.6)<10)place=19;
    else if(Math.hypot(x-entryDisplay.x,z-entryDisplay.z)<18||
      (Math.abs(x)<entryDisplay.halfLane+1&&z>=-46&&z<=-32))place=20;
    else if(x>42&&x<165&&z< -164)place=z< -205?22:21;
    else if(x>260&&z> -18)place=23;
    else if(x>173&&z<0)place=24;
    else if(x>72&&x<84&&z> -105&&z< -93)place=10;
    else if(x>52&&x<162&&z> -117&&z< -86)place=11;
    else if(x>52&&x<162&&z>=-86&&z< -43)place=13;
    else if(Math.hypot(x,z+74)<10)place=12;
    else if(x> -80&&x< -68&&z> -63.5&&z< -52)place=7;
    else if(x> -146&&x< -52&&z> -112&&z< -49)place=6;
    else if(x>=westFence&&x<=eastFence+.5&&z>=northFence&&z<=southFence)place=8;
    else if(x< -15&&x> -140&&z< -128&&z> -193)place=14;
    else if(z> -36&&Math.abs(x)<45)place=1;
    else if(Math.abs(x)<44&&z< -69&&z> -191)place=z< -150?3:2;
    else if(x>65&&x<123&&Math.abs(z+17)<13)place=9;
    else if(Math.hypot(x-57,z+143)<31)place=4;
    else if(Math.hypot(x+96,z+219)<38)place=5;
    if(place!==undefined&&place!==index){
      index=place;returnView='walk';updateUI();
    }
  }
  function seatView(){
    if(!ground()||freeFly||landing||isDialog())return;
    if(seated){
      walker={...beforeSeat,yaw:walker.yaw,pitch:walker.pitch};
      seated=null;beforeSeat=null;
    }else{
      const next=targetSeat();
      if(!next){
        if(seatRoomAt(world.seatRooms,walker.x,walker.z))toast('走近座位，把准星对准椅子再坐下');
        return;
      }
      beforeSeat={...walker};
      hideSeek.clearCrouch();
      walker={x:next.x,z:next.z,yaw:next.yaw,pitch:.04};
      seatCamera=1;seated=next;keys.clear();stopStick();stepGain=0;
    }
    vitalsEpoch++;cancel();followDepth=0;resetMouse();updateUI();
  }
  function move(sx,sz){
    if(seated)seatView()
    const px=walker.x,pz=walker.z;
    const speed=Math.sqrt(sx*sx+sz*sz),n=Math.max(1,Math.ceil(speed/.18));
    const c=Math.cos(walker.yaw),s=Math.sin(walker.yaw);
    const dx=(sx*c+sz*s)/n,dz=(sz*c-sx*s)/n;
    for(let step=0;step<n;step++){
      const clear=(x,z)=>freeFly?flightAlt>=flightFloor(x,z):world.clear(x,z)&&!campusItems.blocks(x,z);
      if(clear(walker.x+dx,walker.z))walker.x+=dx;
      if(clear(walker.x,walker.z+dz))walker.z+=dz;
    }
    if(territory?.isActive()){
      [walker.x,walker.z]=clampToArena(walker.x,walker.z,.45);
    }
    const actual=Math.hypot(walker.x-px,walker.z-pz);
    if(actual>.001&&!freeFly){
      stride+=actual*8;stepGain=Math.min(.54,actual*13+.18);
    }
    if(!freeFly)nearestPlace();
  }
  function pan(dx,dz){
    const c=Math.cos(orbit.yaw),s=Math.sin(orbit.yaw);
    if(spots[index].galleryHeight&&!mapMoved){
      const [left,right,top,bottom]=spots[index].panBounds;
      orbit.x=clamp(orbit.x+dx*c+dz*s,left,right);
      orbit.z=clamp(orbit.z+dz*c-dx*s,top,bottom);
      return;
    }
    mapMoved=true;
    orbit.x=clamp(orbit.x+dx*c+dz*s,-272,300);orbit.z=clamp(orbit.z+dz*c-dx*s,northWall+3,20);
  }
  function orient(dx,dy){
    if(ground()){
      walker.yaw-=dx*.0028;walker.pitch=clamp(walker.pitch-dy*.0014,-1.553,1.553);
    }else{
      orbit.yaw-=dx*.005;orbit.down=clamp(orbit.down+dy*.004,spots[index].galleryHeight&&!mapMoved?-1.5:.135,1.539);
    }
    dirty=true;
  }
  function resize(){
    camera.aspect=innerWidth/innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio,compact?1.28:1.65,Math.sqrt(3000000/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight,false);
    if(!ready||(!ground()&&index===0&&!flight&&!mapMoved))orbit=airAt(index);
    dirty=true;
  }
  function walkerHeight(x,z){
    let step=world.walkHeight(x,z);
    if(Math.abs(x)<11.35&&z< -181.3&&z>=-192.6)step=clamp((-181.3-z)*.17,0,1.14);
    if(Math.abs(x)<4.1&&Math.abs(z+162)<3.4)step=.55;
    const offGround=freeFly||landing;
    const inside=!offGround&&(spots[index].indoor||index===11);
    const height=offGround?flightAlt:jump<0?0:jumpHeight(jump,inside?.39:.62);
    return {step,height,offGround,inside};
  }
  const audio=createCampusAudio();
  function syncAudioBtn(){
    const on=audio.isEnabled();
    $('#audio').setAttribute('aria-pressed',String(on));
    $('#audio i').innerHTML=icon(on?'soundOn':'soundOff');
  }
  function applyTimeMode(nextMode,announce=true){
    if(hideSeek?.isActive()){
      if(announce)toast('躲猫猫期间已锁定深夜熄灯夜景');
      return;
    }
    time=((nextMode%4)+4)%4;
    const name=light.change(time,weather);
    canvas.dataset.time=['day','dusk','night','auto'][time];
    document.querySelectorAll('#options [data-time]').forEach(el=>el.setAttribute('aria-pressed',String(Number(el.dataset.time)===time)));
    audio.setMode(light.preset());
    if(announce)toast(name);
    dirty=true;
  }
  const setTime=(value,notify=true)=>applyTimeMode(value,notify);
  setInterval(()=>{
    if(time!==3||hideSeek?.isActive())return;
    const prev=light.preset();
    light.change(3,weather);
    if(light.preset()!==prev){audio.setMode(light.preset());dirty=true}
  },30000);

  const pomodoro=createPomodoro({
    panel:$('#pomodoro'),
    onComplete(nextPhase,rounds){
      audio.playBell(nextPhase);
      toast(nextPhase==='break'
        ?`叮铃铃——第 ${rounds} 节晚自习完成，休息一下吧！`
        :'叮铃铃——课间结束，准备开始下一节自习！');
    },
    onStateChange(){updateUI()},
  });
  $('#pomo-btn').onclick=()=>pomodoro.toggle();
  $('#pomo-night').onclick=()=>{
    applyTimeMode(2,false);
    audio.setEnabled(true);
    syncAudioBtn();
    toast('已开启晚自习灯光与虫鸣声景');
  };

  let campusStatusTimer=null;
  async function refreshCampusStatus(){
    if(location.protocol==='file:')return;
    try{
      const res=await fetch('/api/campus-status',{cache:'no-store'});
      if(!res.ok)return;
      const status=await res.json();
      if(world.updateLed(status))dirty=true;
    }catch{}
  }
  campusStatusTimer=setInterval(()=>{if(!document.hidden)refreshCampusStatus()},15000);

  function teleportToPeer(peer){
    if(hideSeek.isActive()||territory.isActive()){toast('对局进行中禁止传送');return}
    if(guide.open)guide.close();
    cancel();resetFreeFlight();seated=null;beforeSeat=null;mapMoved=false;jump=-1;followDepth=0;resetMouse();
    mode='walk';
    const [tx,tz]=safe(peer.x+1.6,peer.z+1.4);
    const faceYaw=Math.atan2(tx-peer.x,tz-peer.z);
    walker={x:tx,z:tz,yaw:faceYaw,pitch:.03};
    nearestPlace();updateUI();
    if(index===10||index===11)ensureClassroom();
    toast('已传送到 '+peer.name+' 身边');
    dirty=true;
  }

  const hideSeek=createHideSeek({
    scene,audio,clear:world.clear,toast,
    send:payload=>multiplayer.sendGame(payload),
    onDeepNight(on){
      if(on){skies.set('clear');snowCover.set(false);}
      else{skies.set(weather);snowCover.set(weather==='snow');}
      light.setDeepNight(on);
      audio.setMode(light.preset());
      dirty=true;
    },
    onForceMode({phase:ph,role,roleChanged}){
      for(const d of [guide,manual,skinDialog,$('#guestbook-dialog'),$('#assistant-dialog'),$('#room-dialog')])if(d?.open)d.close();
      cancel();resetFreeFlight();seated=null;beforeSeat=null;jump=-1;followDepth=0;keys.clear();stopStick();
      if(ph==='hiding'){
        if(role==='spectator'){
          select(0,'fly',false);
        }else{
          mode='walk';mapMoved=true;
          if(role==='seeker'){
            releaseLook();
            const [sx,sz]=safe(0,-34);
            walker={x:sx,z:sz,yaw:0,pitch:.04};
          }else{
            const [hx,hz]=safe((Math.random()-.5)*12,-96+(Math.random()-.5)*8);
            walker={x:hx,z:hz,yaw:Math.random()*PI*2-PI,pitch:.04};
          }
          nearestPlace();
        }
      }else if(ph==='seeking'){
        if(role==='spectator'){
          releaseLook();mode='fly';mapMoved=true;
          orbit={x:walker.x,z:walker.z,r:96,yaw:walker.yaw,down:.72};
        }else{
          mode='walk';
          if(role==='seeker'&&!roleChanged)walker.pitch=.02;
          nearestPlace();
        }
      }else{
        releaseLook();
      }
      updateUI();
      dirty=true;
    },
    onRefreshUI(){
      lastMapIndex=-1;
      updateUI();
      if(guide.open)map(true);
    },
  });

  let sprintStamina=1,sprintExhausted=false,sprintRegenWait=0,terrBoostUntil=0;
  const staminaEl=$('#sprint-stamina'),staminaFill=$('#sprint-stamina-fill');
  function resetStamina(){
    sprintStamina=1;sprintExhausted=false;sprintRegenWait=0;terrBoostUntil=0;
  }

  const territory=createTerritory({
    scene,audio,toast,
    send:payload=>multiplayer.sendGame(payload),
    onEnterMatch(){
      for(const d of [guide,manual,skinDialog,$('#guestbook-dialog'),$('#assistant-dialog'),$('#room-dialog')])if(d?.open)d.close();
      cancel();resetFreeFlight();seated=null;beforeSeat=null;jump=-1;followDepth=0;keys.clear();stopStick();
      resetStamina();
      prioritizeZone('sport');
      mode='walk';mapMoved=true;viewIndex=2;
      skies.set('clear');snowCover.set(false);
      updateUI();dirty=true;
    },
    onExitMatch(){
      resetStamina();
      skies.set(weather);snowCover.set(weather==='snow');
      releaseLook();updateUI();dirty=true;
    },
    onTeleport(x,z,yaw){
      walker={x,z,yaw,pitch:.02};
      nearestPlace();dirty=true;
    },
    onBoost(ms,staminaGain){
      terrBoostUntil=Math.max(terrBoostUntil,performance.now()+ms);
      sprintStamina=Math.min(1,sprintStamina+(staminaGain||0));
      if(sprintStamina>=.25)sprintExhausted=false;
    },
    onRefreshUI(){
      updateUI();dirty=true;
    },
  });

  const multiplayer=createMultiplayer({scene,dirty:()=>{dirty=true},canOpenChat:()=>!isDialog(),getSkin:()=>selectedSkin,
    handleLocalChat:text=>campusItems.handleLocalChat(text),
    onChatClosed(){keys.clear();canvas.focus({preventScroll:true})},
    prepare(){releaseLook();cancel();keys.clear();stopStick();touchLift=0;lastSpace=-Infinity},
    onTeleportPeer:teleportToPeer,
    onStatusChange(){refreshCampusStatus();lastMapIndex=-1;if(guide.open)map(true)},
    onGameState:payload=>{hideSeek.applyState(payload);territory.applyState(payload)},
    onGameClue:msg=>hideSeek.onClue(msg),
    onGameTagged:msg=>hideSeek.onTagged(msg),
    onTerrBoard:msg=>{territory.onBoardUpdate(msg);dirty=true},
    onTerrDelta:msg=>{territory.onDelta(msg);dirty=true},
    onTerrGolden:msg=>{territory.onGolden(msg);dirty=true},
    onTerrEvent:msg=>{territory.onEvent(msg);dirty=true},
    onDisconnected:()=>{hideSeek.reset();territory.reset();resetStamina()},
    canTeleport:()=>!hideSeek.isActive()&&!territory.isActive(),
    canSeeOnMap:id=>hideSeek.canSeePeerOnMap(id),
    canSeeNametag:id=>hideSeek.canSeePeerNametag(id),
    getGameMeta:()=>territory.isMode()?territory.getMeta():({
      phase:hideSeek.phase(),
      active:hideSeek.isActive(),
      isHost:hideSeek.isHost(),
      hostId:hideSeek.getHostId(),
      myRole:hideSeek.myRole(),
      isSpectator:hideSeek.isSpectator(),
      options:hideSeek.getOptions(),
      roles:hideSeek.getGame()?.roles||{},
    }),
    onJoined(slot,joinedMode){
      if(joinedMode==='territory'){
        prioritizeZone('sport');
        select(8,'walk',false);
        const [tx,tz]=safe(-206.8+(slot%4-1.5)*2.6,-94-Math.floor(slot/4)*3.2);
        walker={x:tx,z:tz,yaw:0,pitch:.03};dirty=true;
      }else{
        select(2,'walk',false);
        const x=spots[2].walk[0]+(slot%4)*2.3,z=spots[2].walk[1]-Math.floor(slot/4)*3.4;
        [walker.x,walker.z]=safe(x,z);dirty=true;
      }
      queueMicrotask(()=>canvas.focus());
    }
  });

  const guestbook=createGuestbook({
    dialog:$('#guestbook-dialog'),
    prepare(){releaseLook();cancel();keys.clear();stopStick();touchLift=0;lastSpace=-Infinity},
    onClosed(){keys.clear();canvas.focus({preventScroll:true})},
    getDefaultName:()=>multiplayer.getName(),
    toast,
  });
  const assistant=createAssistant({
    dialog:$('#assistant-dialog'),
    prepare(){releaseLook();cancel();keys.clear();stopStick();touchLift=0;lastSpace=-Infinity},
    onClosed(){keys.clear();canvas.focus({preventScroll:true})},
    getContext:()=>({spot:spots[index]?.name||'校园全景',timeLabel:['晴日','日落','晚自习','跟随本地时间'][time]||'晴日'}),
    canNavigate:()=>!(hideSeek.isActive()&&!hideSeek.isSpectator())&&!territory.isActive(),
    onNavigateSpot(name){
      const idx=spots.findIndex(s=>s.name===name||s.name.includes(name));
      if(idx>=0)select(idx);
    },
    toast,
  });
  const radians=2*PI;
  const compactNumber=n=>Math.round(n*1000)/1000;
  function multiplayerPose(){
    const {x,z,yaw,pitch}=walker,{step,height,offGround}=walkerHeight(x,z);
    const phase=reduce?0:((offGround?flyPhase:stride)%radians+radians)%radians;
    const body=[compactNumber(x),compactNumber(seated?seated.top-SEATED_HIP:step+.025+height),compactNumber(z),
      Math.atan2(Math.sin(seated?.yaw??yaw),Math.cos(seated?.yaw??yaw)),phase,compactNumber(offGround?flyBlend:stepGain),
      compactNumber(offGround?-1:jump),Number(offGround),Number(ground())];
    if(hideSeek.isMode()){
      body.push(seated?1:0,hideSeek.isCrouching()?1:0,compactNumber(clamp(pitch,-1.55,1.55)),hideSeek.isFlashOn()?1:0);
    }else if(seated){
      body.push(1);
    }
    return body;
  }
  function positionCamera(){
    settlingCamera=false;
    const view=cameraViews[activeViewIndex()];
    const tactCam=ground()&&territory.isTacticalCam();
    avatar.root.visible=ground()&&(tactCam||view!=='first');
    if(ground()){
      camera.fov=tactCam?52:(camera.aspect<1?75:70);camera.near=tactCam?.2:.055;
      const {x,z,yaw,pitch}=walker;
      const {step,height,offGround,inside}=walkerHeight(x,z);
      const crouched=hideSeek.isCrouching();
      const eye=step+(crouched?1.02:1.57)+height;
      if(tactCam){
        // 50 deg oblique tactical aerial follow-camera centered on player
        followDepth=0;
        const elev=50*PI/180, dist=22.5;
        const horiz=dist*Math.cos(elev), rise=dist*Math.sin(elev);
        camera.position.set(x+Math.sin(yaw)*horiz,step+1+rise,z+Math.cos(yaw)*horiz);
        camera.lookAt(x,step+.9,z);
      }else if(seated&&view==='third-front'){
        // Desks block the walking camera at floor level. Frame the seated
        // character above them, looking from the inside of the classroom.
        const room=seatRoomAt(world.seatRooms,x,z);
        const cx=clamp(x-.84*Math.sin(seated.yaw),room.x0+.25,room.x1-.25);
        const side=z<(room.z0+room.z1)/2?1:-1;
        const cz=z+side*Math.sqrt(Math.max(0,1.12**2-(cx-x)**2));
        camera.position.set(cx,seated.top+.94,cz);
        camera.lookAt(x,seated.top+.60,z);
      }else if(view==='first'){
        followDepth=0;
        camera.position.set(x,seated?seated.top+SEATED_EYE:eye,z);
        camera.rotation.set(pitch,yaw,0,'YXZ');
      }else{
        const sign=view==='third-front'?-1:1;
        // Look past the avatar's right shoulder at the entrance. Fade back
        // to the centred arm as the player turns or walks away.
        const [ex,ez,heading]=entryDisplay.walk;
        const shoulder=view==='third-back'&&!offGround&&camera.aspect>1.14
          ?(1-T.MathUtils.smoothstep(Math.hypot(x-ex,z-ez),.5,6))
            *T.MathUtils.smoothstep(Math.cos(yaw-heading),.78,.97):0;
        const arm=yaw+.43*shoulder;
        const sin=Math.sin(arm)*sign,cos=Math.cos(arm)*sign;
        // Keep this lateral shot near eye level, so the wide lens doesn't
        // stretch the character or hide the paving behind the road edge.
        const lift=shoulder*T.MathUtils.smoothstep(pitch,-.35,.34);
        const armPitch=pitch-.18*lift;
        const dy=-Math.sin(armPitch)*sign,flat=Math.cos(armPitch);
        const targetY=eye-.15+.96*lift;
        let requested=inside?2.65:3.9+1.27*shoulder;
        if(dy<-.01)requested=Math.min(requested,(targetY-step-.23)/-dy);
        if(inside&&dy>.01)requested=Math.min(requested,(step+3.46-targetY)/dy);
        const cameraClear=offGround?(xx,zz)=>{
          const y=targetY+dy*Math.hypot(xx-x,zz-z)/Math.max(flat,.02);
          const floor=flightFloor(xx,zz);
          return floor===0||y>=floor+.16;
        }:world.clear;
        const distance=Math.max(0,cameraDistance(cameraClear,x,z,sin,cos,requested*flat)/flat-.07);
        followDepth=distance<followDepth?distance:lerp(followDepth,distance,.48);
        if(followDepth<.58){
          avatar.root.visible=false;
          camera.position.set(x,eye,z);
          camera.rotation.set(pitch,yaw,0,'YXZ');
        }else{
          camera.position.set(x+sin*followDepth*flat,targetY+dy*followDepth,z+cos*followDepth*flat);
          camera.rotation.set(armPitch*sign,yaw+(sign===-1?PI:0),0,'YXZ');
        }
        settlingCamera=followDepth+.01<distance;
      }
      // Maintain the same pose across views, even while the camera hides the body.
      if(seated){
        avatar.root.position.set(seated.x,seated.top-SEATED_HIP,seated.z);
        avatar.root.rotation.y=seated.yaw;
        avatar.sitPose();
      }else{
        avatar.root.position.set(x,step+.025+height,z);
        avatar.root.rotation.y=yaw;
        if(offGround)avatar.flyPose(reduce?0:flyPhase,flyBlend);
        else if(crouched&&avatar.crouchPose)avatar.crouchPose(stride,reduce?0:stepGain);
        else{
          if(avatar.root.scale.y!==(crouched?.62:1))avatar.root.scale.set(1,crouched?.62:1,1);
          avatar.pose(stride,reduce?0:stepGain,jump,key('ShiftLeft','ShiftRight'));
        }
      }
      avatar.look?.(pitch,seated?yaw-seated.yaw:0);
      multiplayer.poseLocalHug(avatar);
    }else if(spots[index].galleryHeight&&!mapMoved){
      // Eye-level guided views pivot in place instead of orbiting the subject.
      const {galleryHeight,air,photo}=spots[index];
      followDepth=0;
      camera.position.set(orbit.x,galleryHeight,orbit.z);
      let fov=53,roll=0;
      if(photo){
        // Retain the full curb at wide aspect ratios. A narrow window needs
        // a wider lens; preserve the user's zoom relative to this starting lens.
        const tangent=Math.tan(photo.fov*PI/360)*Math.max(1,photo.aspect/camera.aspect);
        fov=Math.min(79,Math.atan(tangent)*360/PI);
        const turn=Math.hypot(2*Math.sin((orbit.yaw-photo.yaw)/2),orbit.down+photo.pitch);
        const shift=Math.hypot(orbit.x-photo.x,orbit.z-photo.z);
        roll=photo.roll*(1-T.MathUtils.smoothstep(turn+shift*.18,0,.28));
      }
      camera.rotation.set(-orbit.down,orbit.yaw,roll,'YXZ');
      camera.near=.04;
      camera.fov=clamp(fov*air[2]/orbit.r,18,79);
    }else{
      followDepth=0;camera.fov=mapMoved?47:(spots[index].fov??47);camera.near=.5;
      const {r,yaw,down,x,z}=orbit;
      const h=r*Math.cos(down),rise=r*Math.sin(down);
      const y=spots[index].targetHeight??(index===0?4:index===5?9:6.5);
      camera.position.set(x+h*Math.sin(yaw),y+rise,z+h*Math.cos(yaw));
      if(camera.position.y<31){
        const {x:cx,z:cz}=camera.position;
        for(const p of world.plans){
          if(!['building','red'].includes(p.kind))continue;
          const dist=Math.max(0,Math.abs(cx-p.x)-p.w/2,Math.abs(cz-p.z)-p.d/2);
          const minY=p.d<8?7:29;
          camera.position.y=Math.max(camera.position.y,minY-clamp(dist/5,0,1)*minY);
        }
      }
      camera.lookAt(x,y,z);
    }
    const pose=ground()?avatar.action:null;
    if(pose&&canvas.dataset.rigPose!==pose)canvas.dataset.rigPose=pose;
    if(!pose&&canvas.dataset.rigPose)delete canvas.dataset.rigPose;
    const visible=String(avatar.root.visible);
    if(canvas.dataset.avatarVisible!==visible)canvas.dataset.avatarVisible=visible;
    canvas.dataset.action=jump>=0?'jump':'idle';
    // At 350 m the original near plane quantised centimetres of depth.
    // Keep it for doors and seats, but separate grass, brick and paint
    // layers above the roofline instead of letting them stripe each other.
    if(!ground())camera.near=Math.max(camera.near,Math.min(46,(camera.position.y-52)*.18));
    else if(freeFly||landing)camera.near=Math.max(camera.near,Math.min(.34,(camera.position.y-3)*.015));
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    light.dome.position.copy(camera.position);
  }
  const buildingPlans=world.plans.filter(p=>p.kind==='building'||p.kind==='red');
  const projTmp=new T.Vector3();
  function project(){
    const taken=[];
    const origin=camera.position;
    // Low markers disappear behind buildings.
    function obscured(anchor){
      if(anchor.y>=20)return false;
      const length=origin.distanceTo(anchor);
      for(let m=4;m<length-3;m+=3){
        const t=m/length;
        if(lerp(origin.y,anchor.y,t)>20)continue;
        const x=lerp(origin.x,anchor.x,t),z=lerp(origin.z,anchor.z,t);
        for(let b=0;b<buildingPlans.length;b++){
          const p=buildingPlans[b];
          if(Math.abs(p.x-x)<p.w/2&&Math.abs(p.z-z)<p.d/2)return true;
        }
      }
      return false;
    }
    for(let pin of pins){
      const {element,anchor,i}=pin;
      let visible=false,rx=0,ry=0;
      if(!(hideSeek.isActive()||taken.length>=(innerWidth<740?3:6)||!showTags||i===index||ground()&&spots[index].indoor)&&
         !(ground()&&index===11&&i!==10&&origin.z< -86&&origin.z> -93)&&
         !(ground()&&index===12&&i===2)){
        if(i===10)anchor.set(...(ground()?[82.55,3.34,-92.6]:spots[10].pin));
        const p=projTmp.copy(anchor).project(camera);
        if(p.z<=1&&p.z>=0){
          const x=innerWidth*(p.x+1)/2, y=innerHeight*(1-p.y)/2;
          const edge=innerWidth<740?115:150;
          if(x>=55&&x<=innerWidth-55&&y>=165&&y<=innerHeight-edge&&
             !(x>innerWidth-245&&y>innerHeight-230)){
            let skip=false;
            if(i===-2||i===-3){
              if(ground()&&origin.distanceTo(anchor)>36)skip=true;
              else if(!ground()&&index!==20&&index!==1&&origin.distanceTo(anchor)>62)skip=true;
            }else if(i===10){
              if(ground()&&(origin.distanceTo(anchor)<3||origin.distanceTo(anchor)>33||origin.z< -92.8))skip=true;
            }else if(i===7){
              if(index!==6&&!(ground()&&origin.distanceTo(anchor)<20))skip=true;
            }else{
              if(ground()&&(origin.distanceTo(anchor)>82||origin.distanceTo(anchor)<32))skip=true;
              else if(obscured(anchor))skip=true;
            }
            if(!skip&&!taken.some(([a,b])=>Math.abs(a-x)<113&&Math.abs(b-y)<60)){
              taken.push([x,y]);visible=true;rx=Math.round(x);ry=Math.round(y);
            }
          }
        }
      }
      if(element.hidden!==!visible)element.hidden=!visible;
      if(visible&&(pin.rx!==rx||pin.ry!==ry)){
        pin.rx=rx;pin.ry=ry;
        element.style.transform='translate('+rx+'px,'+ry+'px) translate(-50%,-100%)';
      }
    }
  }
  for(const [i,s] of spots.entries()){
    const el=document.createElement('button');
    el.innerHTML='<b>'+indexText(i)+'</b>'+s.name;
    el.onclick=()=>{if(hideSeek.isActive()&&!hideSeek.isSpectator()){toast('躲猫猫进行中禁止传送');return}select(i)};$('#list').append(el);
    if(!s.pin&&!s.indoor)continue;
    const element=document.createElement('button');
    element.className='pin';element.innerHTML='<span>'+(i===7?'进入教室':s.name)+'</span>';
    element.onclick=()=>select(i);
    $('#markers').append(element);pins.push({element,anchor:v(...(s.pin||[-78.55,2.62,-66.26])),i});
  }
  pins.sort((a,b)=>Number(b.i===10)-Number(a.i===10));
  {
    const gbPin=document.createElement('button');
    gbPin.className='pin';gbPin.innerHTML='<span>校友留言墙</span>';
    gbPin.onclick=()=>guestbook.open();
    $('#markers').append(gbPin);
    pins.unshift({element:gbPin,anchor:v(entryDisplay.notice.x,2.35,entryDisplay.notice.z),i:-2});
    const asPin=document.createElement('button');
    asPin.className='pin';asPin.innerHTML='<span>校园咨询台</span>';
    asPin.onclick=()=>assistant.open();
    $('#markers').append(asPin);
    pins.unshift({element:asPin,anchor:v(entryDisplay.infoDesk.x,entryDisplay.infoDesk.top+.22,entryDisplay.infoDesk.z),i:-3});
  }
  const mapViewport=large.parentElement,zoomButton=$('#map-zoom');
  function centerMap(){
    const {x,z}=ground()?walker:orbit;
    const [left,top]=fromMap(0,0),[right,bottom]=fromMap(1,1);
    mapViewport.scrollLeft=(x-left)/(right-left)*large.clientWidth-mapViewport.clientWidth/2;
    mapViewport.scrollTop=(z-top)/(bottom-top)*large.clientHeight-mapViewport.clientHeight/2;
  }
  zoomButton.onclick=()=>{
    const zoomed=mapViewport.classList.toggle('zoomed');
    zoomButton.textContent=zoomed?'查看全图':'放大地图';
    zoomButton.setAttribute('aria-pressed',String(zoomed));
    centerMap();
  };
  function openMap(){
    releaseLook();cancel();map(true);guide.showModal();
    centerMap();
    const list=$('#list'),active=list.querySelector('.on');
    if(active)list.scrollTop=active.offsetTop-list.clientHeight/2;
  }
  large.onclick=e=>{
    if(hideSeek.isActive()&&!hideSeek.isSpectator()){toast('躲猫猫进行中仅可查看地图认路');return}
    const r=large.getBoundingClientRect();
    let [x,z]=fromMap((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
    const peerHit=drawMap.hitPeer(x,z,multiplayer.getPeers());
    if(peerHit){teleportToPeer(peerHit);return}
    const target=drawMap.hit(x,z);
    if(target>0){select(target);return}
    guide.close();cancel();resetFreeFlight();seated=null;beforeSeat=null;updateUI();
    x=clamp(x,-274,302);z=clamp(z,northWall+3,19);
    if(ground()){[walker.x,walker.z]=safe(x,z);walker.pitch=.04;nearestPlace()}
    else {orbit.x=x;orbit.z=z;orbit.r=135;orbit.down=.81;mapMoved=true}
    dirty=true;
  };
  const options=$('#options');
  const radioEar=new T.Vector3();
  const campusRadio=installCampusRadio({emitters:radios,camera,world,hearPosition:()=>ground()&&!review
    ?radioEar.set(avatar.root.position.x,seated?seated.top+SEATED_EYE:avatar.root.position.y+1.54,avatar.root.position.z)
    :camera.position});
  options.addEventListener('toggle',()=>{if(options.open){releaseLook();keys.clear();stopStick();touchLift=0}});
  options.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button||button.closest('[data-entry-screen-video]'))return;
    if(button.dataset.weather){
      if(hideSeek.isActive()){toast('躲猫猫期间已锁定深夜晴夜');return}
      setWeather(button.dataset.weather);
    }
    if(button.dataset.time!==undefined){setTime(Number(button.dataset.time));return;}
    if(!['walker-flight','walker-jump','walker-up','walker-down','walker-view','tags','audio'].includes(button.id)){
      options.open=false;
      if(button.dataset.weather||['seat','reset','play'].includes(button.id)) canvas.focus({preventScroll:true});
    }
  });
  document.addEventListener('pointerdown',e=>{if(options.open&&!options.contains(e.target))options.open=false});
  $('#audio').onclick=()=>{
    const on=audio.setEnabled(!audio.isEnabled());
    syncAudioBtn();
    toast(on?(light.preset()===2?'已开启晚自习虫鸣与微风声景':'已开启校园微风与鸟鸣声景'):'已关闭校园声景');
  };
  $('#guestbook-btn').onclick=()=>guestbook.open();
  $('#assistant-btn').onclick=()=>assistant.open();
  function buildShareUrl(){
    const url=new URL(location.href);url.search='';url.hash='';
    const n1=v=>String(Math.round(v*10)/10),n2=v=>String(Math.round(v*100)/100);
    if(ground()){
      url.searchParams.set('at',['w',n1(walker.x),n1(walker.z),n2(walker.yaw),n2(walker.pitch),time].join(','));
    }else{
      url.searchParams.set('at',['f',n1(orbit.x),n1(orbit.z),n2(orbit.yaw),n2(orbit.down),n1(orbit.r),time].join(','));
    }
    const activeRoom=multiplayer.getRoom();
    if(activeRoom)url.searchParams.set('room',activeRoom);
    return url.href;
  }
  $('#share').onclick=async()=>{
    const link=buildShareUrl();
    try{await navigator.clipboard.writeText(link);toast('已复制当前坐标直达短链')}
    catch{prompt('复制当前位置链接：',link)}
  };
  $('#seat').onclick=seatView;
  $('#walker-jump').onclick=startJump;
  $('#walker-flight').onclick=toggleFreeFlight;
  $('#walker-view').onclick=cycleView;
  const skinDialog=$('#skin-dialog'),skinChoices=[...skinDialog.querySelectorAll('[data-skin-choice]')];
  const avatarChoices=[...skinDialog.querySelectorAll('[data-avatar-choice]')];
  for(const button of avatarChoices)button.hidden=button.dataset.avatarChoice==='tafi'?!hasTafi:!avatars.get(button.dataset.avatarChoice);
  if(avatarChoices.some(button=>!button.hidden)){
    $('#skin-toggle').textContent='角色换装';
    $('#skin-title').textContent='角色与换装';
    $('#skin-description').textContent='永雏塔菲仅自己可见。同房玩家看到的是你选的史蒂夫装扮。';
  }
  function syncSkinButtons(){
    for(const button of skinChoices)button.setAttribute('aria-pressed',String(avatar===steve&&button.dataset.skinChoice===selectedSkin));
    for(const button of avatarChoices)button.setAttribute('aria-pressed',String(wantedAvatar===button.dataset.avatarChoice&&avatar===avatars.get(button.dataset.avatarChoice)));
  }
  $('#skin-toggle').onclick=()=>{
    releaseLook();cancel();keys.clear();stopStick();touchLift=0;lastSpace=-Infinity;
    if(hasTafi)ensureTafi();
    syncSkinButtons();skinDialog.showModal();
  };
  for(const button of skinChoices)button.onclick=()=>{
    selectedSkin=normalizeSkin(button.dataset.skinChoice);
    chooseAvatar('steve');
    steve.setSkin(selectedSkin);canvas.dataset.skin=selectedSkin;
    try{localStorage.setItem(skinKey,selectedSkin)}catch{}
    multiplayer.sendSkin();syncSkinButtons();skinDialog.close();
    if(ground()&&!seated){viewIndex=2;followDepth=0;updateLookUI()}
    dirty=true;toast('已换上'+SKIN_OPTIONS[selectedSkin]);
  };
  for(const button of avatarChoices)button.onclick=async()=>{
    if(button.hidden)return;
    const id=button.dataset.avatarChoice;
    if(id==='tafi'&&!tafi){
      toast('正在加载永雏塔菲…');
      const loaded=await ensureTafi();
      if(!loaded){toast('永雏塔菲加载失败，请稍后再试');return}
    }
    chooseAvatar(id);syncSkinButtons();skinDialog.close();
    if(ground()&&!seated){viewIndex=2;followDepth=0;updateLookUI()}
    dirty=true;toast('已切换'+button.querySelector('strong').textContent);
  };
  skinDialog.addEventListener('close',()=>{keys.clear();canvas.focus({preventScroll:true})});
  $('#mini').onclick=openMap;
  $('#walk').onclick=()=>{if(!ground())toggleView()};
  $('#fly').onclick=()=>{if(ground())toggleView()};
  $('#reset').onclick=()=>{if(!hideSeek.isActive()&&!territory.isActive())select(0,'fly')};
  $('#play').onclick=()=>{
    if(hideSeek.isActive()||territory.isActive())return;
    play(!tour);
    if(tour)select(index,'fly',false,true);
  };

  bindFacadeStudy({
    beforeOpen(){options.open=false;releaseLook();cancel();keys.clear();stopStick();touchLift=0;lastSpace=-Infinity;},
    afterClose(){keys.clear();canvas.focus({preventScroll:true});dirty=true;}
  });
  $('#help').onclick=()=>{releaseLook();cancel();manual.showModal()};
  $('#tags').onclick=()=>{showTags=!showTags;updateUI()};
  $('#full').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{toast('当前浏览器不支持全屏')}
  };
  for(const [id,dir] of [['#walker-up',1],['#walker-down',-1]]){
    const control=$(id);
    control.onpointerdown=e=>{e.preventDefault();touchLift=dir;control.setPointerCapture(e.pointerId)};
    control.onlostpointercapture=()=>{if(touchLift===dir)touchLift=0};
  }
  [guide,manual].forEach(dialog=>dialog.addEventListener('click',e=>{
    if(e.target===dialog){
      const b=dialog.getBoundingClientRect();
      if(e.clientY<b.top||e.clientY>b.bottom||e.clientX<b.left||e.clientX>b.right)dialog.close();
    }
  }));
  window.addEventListener('resize',resize);
  const pointers=new Map();
  let pinch=0;
  const distance=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    if(document.body.classList.contains('clean')&&e.pointerType==='touch')document.body.classList.remove('clean');
    if(ground()&&e.pointerType==='mouse')return;
    cancel();canvas.focus();canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,button:e.button});
    if(pointers.size===2)pinch=distance();
  };
  canvas.onpointermove=e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
    if(pointers.size===2&&!ground()){
      const d=distance();if(d>0)orbit.r=clamp(orbit.r*pinch/d,23,690);pinch=d;
      pan(-dx*orbit.r/innerHeight*.42,-dy*orbit.r/innerHeight*.42);
    }else if(!ground()&&(p.button===2||e.shiftKey)){
      const speed=orbit.r/innerHeight;pan(-dx*speed,-dy*speed);
    }else orient(dx,dy);
    dirty=true;
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  canvas.onclick=e=>{
    if(hideSeek.isSeeker()&&hideSeek.phase()==='seeking'&&hideSeek.hasTagTarget()&&(mouseLocked()||hoverLook)&&e.button===0){
      hideSeek.tryTag();return;
    }
    if(!compact&&e.button===0)captureMouse();
  };
  let wheelPixels=0,lastWheelAt=-Infinity;
  window.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||isDialog()||options.open)return;
    const fromCanvas=e.target===canvas,mounted=e.target.closest?.('#campus-hotbar');
    if(!fromCanvas&&!mounted&&!mouseLocked())return;
    if(!ground()){
      if(!fromCanvas)return;
      e.preventDefault();cancel();wheelPixels=0;
      orbit.r=clamp(orbit.r*Math.exp(clamp(e.deltaY*.00125,-.55,.55)),23,690);dirty=true;
      return;
    }
    if(seated||freeFly||landing||hideSeek.isActive()||territory.isActive()){wheelPixels=0;return;}
    const ticks=e.deltaY*(e.deltaMode===1?34:e.deltaMode===2?innerHeight:1);
    if(!Number.isFinite(ticks)||!ticks)return;
    e.preventDefault();
    const now=performance.now();
    if(now-lastWheelAt>170||wheelPixels*ticks<0)wheelPixels=0;
    lastWheelAt=now;
    wheelPixels+=ticks;
    if(Math.abs(wheelPixels)<30)return;
    const sign=Math.sign(wheelPixels);wheelPixels=0;
    campusItems.scrollSlot(sign);
  },{passive:false});
  canvas.ondblclick=e=>{
    if(ground()||hideSeek.isActive())return;
    const ray=new T.Raycaster(),out=v(0,0,0);
    ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera);
    if(ray.ray.intersectPlane(new T.Plane(v(0,1,0),0),out)&&out.x>-278&&out.x<305&&out.z>northWall+1&&out.z<22){
      cancel();atPosition(out.x,out.z);
    }else toast('请双击校园内的地面');
  };
  const stick=$('#stick');
  function dragStick(e){
    const r=stick.getBoundingClientRect();
    const x=e.clientX-r.x-r.width/2,y=e.clientY-r.y-r.height/2,n=Math.max(30,Math.hypot(x,y));
    stickX=x/n;stickY=y/n;stick.firstChild.style.transform='translate('+stickX*30+'px,'+stickY*30+'px)';
  }
  stick.onpointerdown=e=>{cancel();stick.setPointerCapture(e.pointerId);dragStick(e)};
  stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))dragStick(e)};
  function stopStick(){stickX=stickY=0;stick.firstChild.style.transform='none'}
  stick.onlostpointercapture=stopStick;
  entryVideo=createEntryScreenVideo({scene,camera,maxTextureSize:renderer.capabilities.maxTextureSize,invalidate:()=>{dirty=true},notify:toast});
  entryVideo.mountSettings(document.querySelector('#options .options-panel'));
  const campusItems=createCampusItems({scene,camera,world,models,canvas,toast,invalidate:()=>{dirty=true},pickDoor:pickClassDoor,
    onModal(){releaseLook();keys.clear();stopStick();touchLift=0;lastSpace=-Infinity;cancel();},
    onModalClose(){keys.clear();canvas.focus({preventScroll:true});},
    state:()=>({walker,avatar,ground:ground(),fly:freeFly||landing,seated:!!seated,dialog:isDialog()||options.open||hideSeek.isActive()||territory.isActive(),look:mouseLocked()||hoverLook,tour,moving:stepGain>.06})});
  $('#campus-pack-open').onclick=()=>{if(hideSeek.isActive()||territory.isActive())return;options.open=false;campusItems.openInventory()};
  const motionKeys=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowRight','ArrowDown','ArrowLeft'];
  window.addEventListener('keydown',e=>{
    if(!hideSeek.isActive()&&!territory.isActive()&&campusItems.key(e,options.open||isDialog())){e.preventDefault();return;}
    if(options.open&&e.code==='Escape'){options.open=false;options.querySelector('summary').focus();return}
    if(options.open)return;
    if(isDialog()||e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented||e.isComposing)return;
    if(e.code==='KeyF'&&!e.target.closest?.('input,textarea,select,[contenteditable]')){
      if(e.repeat||territory.isActive())return;
      // F is contextual: stand first, then doors/items, then a seat, then emerald swing, then inventory.
      if(seated){seatView();e.preventDefault();return;}
      if(hideSeek.isActive()){
        const door=pickClassDoor(camera);
        if(door&&door.distance<=2.85&&door.activate()){dirty=true;e.preventDefault();return;}
        if(targetSeat()){seatView();e.preventDefault();return;}
      }else{
        if(campusItems.interact()){e.preventDefault();return;}
        if(targetSeat()){seatView();e.preventDefault();return;}
        if(campusItems.swing()){e.preventDefault();return;}
        if(campusItems.openInventory()){e.preventDefault();return;}
      }
    }
    if(!hideSeek.isActive()&&!territory.isActive()&&!e.repeat&&e.code==='KeyR'&&!e.target.closest?.('input,textarea,select,[contenteditable]')&&campusItems.begin(true)){e.preventDefault();return}
    if(e.code==='Escape')multiplayer.declineHug();
    if(e.code==='KeyG'&&!e.repeat&&!e.target.closest?.('input,textarea,[contenteditable]')&&multiplayer.pressHug(multiplayerPose())){
      e.preventDefault();return;
    }
    if(e.code==='KeyT'&&!e.repeat&&!e.target.closest?.('input,textarea,[contenteditable]')&&multiplayer.openChat()){
      e.preventDefault();return;
    }
    if(e.code==='KeyQ'&&hideSeek.isSeeker()&&!e.repeat){
      e.preventDefault();if(hideSeek.toggleFlashlight())dirty=true;return;
    }
    if(e.code==='KeyE'&&hideSeek.isActive()&&!e.repeat){
      if(hideSeek.isSeeker()&&hideSeek.tryTag()){e.preventDefault();return}
      if(hideSeek.isHider()&&hideSeek.sendWhistle()){e.preventDefault();return}
    }
    if((e.code==='KeyC'||e.code==='ControlLeft'||e.code==='ControlRight')&&hideSeek.isHider()&&!e.repeat){
      e.preventDefault();if(hideSeek.toggleCrouch(!!seated))dirty=true;return;
    }
    if(hideSeek.isBlinded())return;
    if(ground()&&(e.code==='F5'||e.code==='KeyV')){e.preventDefault();if(!e.repeat)cycleView();return}
    if(motionKeys.includes(e.code)){e.preventDefault();cancel();keys.add(e.code)}
    if(e.code==='ShiftLeft'||e.code==='ShiftRight')keys.add(e.code);
    if(e.code==='Space'&&ground()&&!seated&&(e.target.tagName!=='BUTTON'||e.target.closest('#walker-actions')||['fly','walk'].includes(e.target.id))){
      e.preventDefault();keys.add('Space');
      if(e.repeat)return;
      const now=performance.now();
      if(!hideSeek.isActive()&&!territory.isActive()&&now-lastSpace<=280)toggleFreeFlight();
      else if(!territory.isRespawning(now)){lastSpace=now;startJump()}
      return;
    }
    if(e.repeat)return;
    if(e.code==='Space'&&seated&&e.target.tagName!=='BUTTON'){e.preventDefault();return}
    if(e.code==='Space'&&(e.target.tagName!=='BUTTON'||e.target.id==='fly'||e.target.id==='walk')){e.preventDefault();toggleView()}
    if(e.code==='KeyC'&&!e.repeat){if(!hideSeek.isActive()&&!territory.isActive())select(10)}
    if(e.code==='KeyM'&&!territory.isActive())openMap();
    if(e.code==='KeyN'&&!hideSeek.isActive())applyTimeMode(time+1,true);
    if(e.code==='KeyO')$('#audio').click();
    if(e.code==='KeyU'&&!territory.isActive())guestbook.open();
    if(e.code==='KeyK'&&!territory.isActive())assistant.open();
    if(e.code==='KeyP'&&!hideSeek.isActive()&&!territory.isActive()){pomodoro.toggle();updateUI()}
    if(e.code==='KeyL')$('#share').click();
    if(e.code==='KeyY'&&!hideSeek.isActive()&&!territory.isActive()&&campusItems.inspectToy()){e.preventDefault();return;}
    if(e.code==='BracketLeft'&&!hideSeek.isActive()&&!territory.isActive())select(index-1,spots[index].indoor?returnView:mode);
    if(e.code==='BracketRight'&&!hideSeek.isActive()&&!territory.isActive())select(index+1,spots[index].indoor?returnView:mode);
    if(e.key==='?'||(e.code==='Slash'&&e.shiftKey)){e.preventDefault();releaseLook();cancel();manual.showModal();return}
    if(e.code==='KeyH'){
      const hidden=document.body.classList.toggle('clean');
      if(hidden)toast('按 H 或 Esc 恢复界面');
    }
    if(e.code==='Escape'){releaseLook();keys.clear();document.body.classList.remove('clean');cancel()}
  });
  window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyR')campusItems.release()});
  window.addEventListener('blur',()=>{releaseLook();keys.clear();pointers.clear();stopStick();touchLift=0;lastSpace=-Infinity});
  const key=(a,b)=>+(keys.has(a)||keys.has(b));
  const flagOrigin=v(0,22,-162);
  function frame(now){
    const dt=clamp((now-lastTime)/1000,0,.1);lastTime=now;
    if(!isDialog()){
      if(ground()){
        const [dx,dp]=look.take(dt);
        if(dx||dp){walker.yaw-=dx*.0028;walker.pitch=mousePitch(walker.pitch+dp);dirty=true}
      }
      if(tour){
        if(now-playingSince>7300)select(index+1,'fly',true,true);
        else if(!flight&&!reduce){
          if(!ground())orbit.yaw+=dt*.044;
          else walker.yaw+=dt*.042;
          dirty=true;
        }
      }
      if(flight){
        const {from,to,start,length,dist}=flight;
        const u=clamp((now-start)/length,0,1),t=u*u*(3-2*u);
        for(const k of ['x','z','r','down'])orbit[k]=lerp(from[k],to[k],t);
        orbit.yaw=angle(from.yaw,to.yaw,t);
        orbit.r+=Math.sin(t*PI)*dist*.44;
        orbit.down+=Math.sin(t*PI)*.24;
        if(u===1)flight=null;
        dirty=true;
      }
      if(ground()&&freeFly){
        const lift=clamp(Number(keys.has('Space'))-key('ShiftLeft','ShiftRight')+touchLift,-1,1);
        if(lift){
          flightAlt=clamp(flightAlt+lift*dt*20,flightFloor(walker.x,walker.z),90);
          updateFlightUI();dirty=true;
        }
      }
      if(ground()&&landing){
        flightAlt=Math.max(0,flightAlt-dt*20);
        if(!flightAlt){landing=false;nearestPlace();updateUI()}
        else updateFlightUI();
        dirty=true;
      }
      const frozen=hideSeek.isBlinded()||territory.isRespawning(now);
      const x=frozen?0:key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')+stickX;
      const z=frozen?0:key('KeyS','ArrowDown')-key('KeyW','ArrowUp')+stickY;
      const useStamina=ground()&&!freeFly&&!landing&&(territory.isActive()||(hideSeek.isActive()&&!hideSeek.isSpectator()));
      const wantSprint=!!(x||z)&&key('ShiftLeft','ShiftRight')&&!hideSeek.isCrouching();
      let sprinting=false;
      if(useStamina){
        if(wantSprint&&!sprintExhausted&&sprintStamina>0){
          sprinting=true;
          sprintStamina=Math.max(0,sprintStamina-dt*.27);
          sprintRegenWait=.55;
          if(sprintStamina<=.001){sprintStamina=0;sprintExhausted=true}
        }else{
          if(sprintRegenWait>0)sprintRegenWait=Math.max(0,sprintRegenWait-dt);
          else{
            sprintStamina=Math.min(1,sprintStamina+dt*.22);
            if(sprintExhausted&&sprintStamina>=.25)sprintExhausted=false;
          }
        }
        staminaEl.hidden=false;
        staminaEl.classList.toggle('low',sprintStamina<.3&&!sprintExhausted);
        staminaEl.classList.toggle('exhausted',sprintExhausted);
        staminaFill.style.width=Math.round(sprintStamina*100)+'%';
      }else{
        staminaEl.hidden=true;
        sprinting=wantSprint;
      }
      if(x||z){
        const sprintMult=useStamina?(sprinting?1.65:1):(sprinting?2.35:1);
        const boostMult=territory.isActive()&&terrBoostUntil>now?1.18:1;
        const speed=dt*sprintMult*boostMult/Math.max(1,Math.hypot(x,z));
        if(ground()){
          if(freeFly){const pace=dt*28/Math.max(1,Math.hypot(x,z));move(x*pace,z*pace)}
          else if(!landing){
            const basePace=territory.isActive()?5.6:(index===10||index===11?2.5:5);
            const pace=basePace*hideSeek.speedMultiplier();
            move(x*speed*pace,z*speed*pace);
          }
        }
        else pan(x*speed*orbit.r*.36,z*speed*orbit.r*.36);
        dirty=true;
      }
    }
    if(ground()&&(freeFly||landing)&&!isDialog()){
      const along=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')+stickX;
      const forward=key('KeyS','ArrowDown')-key('KeyW','ArrowUp')+stickY;
      const lift=Number(keys.has('Space'))-key('ShiftLeft','ShiftRight')+touchLift;
      const motion=freeFly?Math.min(1,Math.hypot(along,forward)+Math.abs(lift)*.62):0;
      flyBlend=lerp(flyBlend,motion,1-Math.exp(-dt*9));
      flyPhase+=dt*(3.2+5.2*flyBlend);
      if(!reduce||Math.abs(flyBlend-motion)>.01)dirty=true;
    }
    if(jump>=0){jump+=dt/JUMP_TIME;if(jump>=1)jump=-1;dirty=true;}
    if(stepGain>.001){stepGain*=Math.exp(-dt*8);if(ground()&&!seated)dirty=true;}
    if(updateClassDoors(dt,walker))dirty=true;
    const footMotion=ground()?walkerHeight(walker.x,walker.z):null;
    if(campusItems.tick(dt,{
      feetY:footMotion?footMotion.step+footMotion.height:undefined,airborne:jump>=0,
      protectedMovement:!ground()||freeFly||landing||!!seated||tour||isDialog()||options.open||document.hidden,
      epoch:vitalsEpoch,
    }))dirty=true;
    if(multiplayer.tick(now,dt,multiplayerPose))dirty=true;
    if(hideSeek.tick(now,dt,{walker,walkerY:walkerHeight(walker.x,walker.z).step,camera,viewIndex:activeViewIndex(),peers:multiplayer.getRawPeers()}))dirty=true;
    if(territory.tick(now,dt,walker,multiplayer.getRawPeers()))dirty=true;
    const inClass19View=index===10||(camera.position.x>66&&camera.position.x<92&&camera.position.z>-110&&camera.position.z<-86&&camera.position.y<10);
    if(inClass19View&&!document.hidden&&world.updateClock(Date.now()))dirty=true;
    const animate=!reduce&&!document.hidden&&!isDialog()&&now-lastPaint>85&&camera.position.distanceToSquared(flagOrigin)<46000;
    const wetFrame=!hideSeek.isActive()&&!territory.isActive()&&weather!=='clear'&&!document.hidden&&!isDialog()&&skies.visible&&now-lastPaint>=(reduce?100:1000/30);
    if(dirty||animate||settlingCamera||wetFrame){
      positionCamera();if(review)applyReview(camera,review);entryVideo.tickVisibility();
      const character=avatar===tafi?'tafi':avatar===naiwa?'naiwa':'steve';
      const handFrame=campusItems.paint(firstHands.ready&&!review&&cameraViews[activeViewIndex()]==='first'&&!hideSeek.isActive()&&!territory.isActive(),character);
      updateSeatUI();world.wave(now*.001);light.dome.position.copy(camera.position);
      const cp=camera.position;
      if(!classroomRequested&&cp.y<24&&cp.x>50&&cp.x<110&&cp.z>-125&&cp.z<-70)ensureClassroom();
      world.setVisibility(cp.x,cp.y,cp.z);
      const wet=skies.update(camera,now,renderer.getPixelRatio(),innerHeight);
      if(canvas.dataset.precipitation!==wet)canvas.dataset.precipitation=wet;
      renderer.render(scene,camera);
      firstHands.draw(handFrame,{aspect:camera.aspect,skin:selectedSkin,character,reduced:reduce});
      if(dirty){map();project()}
      lastPaint=now;dirty=false;
      if(!ready){
        ready=true;loading.style.opacity=0;setTimeout(()=>loading.remove(),550);
        updateStreamBadge();
        pumpOutdoorQueue();
        if(MODELS['skydive-display'])loadSkydiveDisplay().then(m=>{if(m)campusItems.setSkydiveDisplay(m);});
        refreshCampusStatus();
      }
    }
    if(!document.hidden&&!hideSeek.isActive()&&!territory.isActive())campusRadio.update(now);
    requestAnimationFrame(frame);
  }
  function applySharedPosition(){
    const raw=new URLSearchParams(location.search).get('at');
    if(!raw)return false;
    const parts=raw.split(',');
    const style=parts[0];
    if(style==='w'&&parts.length>=5){
      const nums=parts.slice(1).map(Number);
      if(!nums.every(Number.isFinite))return false;
      const [rx,rz,ryaw,rpitch,rtime]=nums;
      const [sx,sz]=safe(clamp(rx,-274,302),clamp(rz,northWall+3,19));
      mode='walk';mapMoved=true;
      walker={x:sx,z:sz,yaw:clamp(ryaw,-PI*2,PI*2),pitch:clamp(rpitch,-1.4,1.4)};
      nearestPlace();
      if(index===10||index===11)ensureClassroom();
      if(Number.isInteger(rtime)&&rtime>=0&&rtime<=3)applyTimeMode(rtime,false);
      updateUI();
      toast('已直达分享坐标');
      return true;
    }
    if(style==='f'&&parts.length>=6){
      const nums=parts.slice(1).map(Number);
      if(!nums.every(Number.isFinite))return false;
      const [rx,rz,ryaw,rdown,rr,rtime]=nums;
      mode='fly';mapMoved=true;
      orbit={x:clamp(rx,-272,300),z:clamp(rz,northWall+3,20),yaw:clamp(ryaw,-PI*2,PI*2),down:clamp(rdown,.135,1.539),r:clamp(rr,23,690)};
      if(Number.isInteger(rtime)&&rtime>=0&&rtime<=3)applyTimeMode(rtime,false);
      updateUI();
      toast('已直达分享坐标');
      return true;
    }
    return false;
  }
  setWeather('clear');setTime(0,false);resize();
  if(!applySharedPosition())select(location.hash==='#19'?10:0,'fly',false);
  frame(performance.now());
  if(new URLSearchParams(location.search).has('room')&&location.protocol!=='file:')queueMicrotask(()=>$('#room-toggle').click());
}
start().catch(error=>{
  console.error(error);$('#loading p').textContent='三维场景未能启动。请用开启图形加速的新版 Chrome 或 Edge 打开。';
});
