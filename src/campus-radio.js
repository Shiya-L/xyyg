import {readRadioCatalogue,loadRadioTrack} from './radio-local-library.js';
import {createSpatialRadio,estimateSpeaker,OUTPUT_CAP} from './radio-spatial-audio.js';

// Local campus FM. Scores, synthesis and UI are self-contained; no music service, microphones or room messages.
const STATIONS=[
  {name:'晨读前的操场',meta:'电钢琴 · 晨曲',bpm:92,meter:4,
   chords:[[50,57,61,66],[47,54,59,62],[43,55,59,62],[45,52,57,61],[50,57,62,66],[54,57,61,66],[43,55,59,62],[45,55,57,61]],
   lines:[[66,-1,69,71,69,-1,66,64],[62,-1,66,-1,69,66,-1,62],[67,-1,71,69,67,66,62,-1],[64,-1,61,64,69,-1,-1,-1],[66,69,74,-1,73,69,66,-1],[69,-1,66,64,61,-1,66,-1],[67,71,69,-1,67,62,64,-1],[61,64,66,-1,62,-1,-1,-1]]},
  {name:'晚自习的窗',meta:'拨弦 · 圆舞曲',bpm:85,meter:3,
   chords:[[48,55,60,64],[45,52,57,60],[41,53,57,60],[43,55,59,62],[48,55,60,64],[40,52,55,59],[41,53,57,60],[43,53,59,62]],
   lines:[[67,-1,64,62,60,-1],[64,-1,69,-1,67,64],[65,-1,69,72,69,-1],[71,-1,67,-1,62,-1],[72,-1,67,64,67,-1],[71,67,64,-1,62,-1],[65,69,72,69,-1,65],[67,62,59,-1,60,-1]]}
];
const SAMPLE=22050,TAU=Math.PI*2;
export function composeCampusChime(which=0) {
  const d=STATIONS[which===1?1:0], beat=60/d.bpm, len=Math.round(SAMPLE*beat*d.chords.length*d.meter);
  const L=new Float32Array(len),R=new Float32Array(len);
  function note(midi,t,sustain,amp,pan,kind){
    const at=Math.round(t*SAMPLE),f=440*2**((midi-69)/12),tail=kind==='bass'?.19:.35,N=Math.ceil((sustain+tail)*SAMPLE);
    const attack=kind==='pad'?.11:kind==='bass'?.026:.009,decay=kind==='pad'?.35:kind==='bass'?1.5:2.6;
    const left=amp*Math.sqrt((1-pan)/2),right=amp*Math.sqrt((1+pan)/2);
    const step=f*TAU/SAMPLE;
    for(let i=0;i<N;i++){
      const sec=i/SAMPLE,phase=i*step,k=(at+i)%len;
      const e=(1-Math.exp(-sec/attack))*Math.exp(-sec*decay)*(sec<=sustain?1:Math.max(0,1-(sec-sustain)/tail)**2);
      const wave=kind==='pad'?Math.sin(phase)+.13*Math.sin(phase*2.001):
        kind==='bass'?Math.sin(phase)+.18*Math.sin(phase*2):Math.sin(phase)+(.26*Math.sin(phase*2)+.12*Math.sin(phase*3)+.075*Math.sin(phase*4))*Math.exp(-sec*3.4);
      L[k]+=left*e*wave;R[k]+=right*e*wave;
    }
  }
  d.chords.forEach((chord,bar)=>{
    const t=bar*d.meter*beat;
    note(chord[0]-12,t,d.meter*beat*.74,.175,-.08,'bass');
    chord.slice(1).forEach((n,j)=>note(n,t+.022*j,d.meter*beat*.72,.05,(j-1)*.42,'pad'));
    for(let j=0;j<d.meter*2;j++){
      const n=d.lines[bar][j],next=d.lines[bar].slice(j+1).findIndex(q=>q>=0);
      if(n>=0)note(n+(which===1?12:0),t+j*.5*beat,Math.min(next<0?2:next+1,3)*beat*.48,.14,which===1?-.19:.16,'keys');
      if(j%2===(which===1?1:0))note(chord[1+(j+bar)%3],t+(j*.5+.035)*beat,beat*.42,.08,which===1?.32:-.31,'keys');
    }
  });
  const out=new ArrayBuffer(44+len*4),v=new DataView(out),tag=(i,s)=>{for(let k=0;k<s.length;k++)v.setUint8(i+k,s.charCodeAt(k))};
  tag(0,'RIFF');v.setUint32(4,out.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);
  v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,SAMPLE,true);v.setUint32(28,SAMPLE*4,true);
  v.setUint16(32,4,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,len*4,true);
  for(let i=0;i<len;i++){v.setInt16(44+4*i,Math.round(Math.tanh(1.5*L[i])*32767),true);v.setInt16(46+4*i,Math.round(Math.tanh(1.5*R[i])*32767),true)}
  return out;
}
const glyph=(paths)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>';
const speaker=glyph('<path d="M4 9v6h4l5 4V5L8 9H4zM16 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12"/>');
const logo=glyph('<rect x="2.5" y="8" width="19" height="12.5" rx="2"/><path d="M5 8l12-5M6.5 12h5m-5 3.5h3"/><circle cx="16.6" cy="14.1" r="2.35"/>');
const buttonPlay=glyph('<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>');
const buttonPause=glyph('<path d="M8.5 5.5v13m7-13v13" stroke-width="3.5"/>');
const sheet=`
#campus-radio-open svg{width:1.12em;height:1.12em;flex:none}
#campus-radio{color:#edf3ee;color-scheme:dark;font:15px/1.4 system-ui,"Microsoft YaHei",sans-serif;width:min(410px,calc(100vw - 28px));max-height:calc(100dvh - 32px);padding:0;border:1px solid #637b76;border-radius:21px;background:linear-gradient(151deg,#263f43 0%,#14292b 64%,#142427);box-shadow:0 18px 68px #061213aa;overflow:auto}
#campus-radio *{box-sizing:border-box}#campus-radio .cr-inner{padding:22px}#campus-radio button{color:inherit;font:inherit;border:0;margin:0;cursor:pointer;background:transparent}#campus-radio svg{width:20px;height:20px;display:block}
#campus-radio .cr-head,#campus-radio .cr-name,#campus-radio .cr-transport,#campus-radio .cr-volume{display:flex;align-items:center;gap:9px}#campus-radio .cr-head{justify-content:space-between}#campus-radio .cr-kicker{color:#b4d3ca;letter-spacing:.17em;font-size:10px;font-weight:700}#campus-radio h2{font:650 24px/1.32 system-ui,"Microsoft YaHei",sans-serif;letter-spacing:.06em;color:#fafbf5;margin:4px 0 0}#campus-radio .cr-close{align-self:flex-start;width:34px;height:34px;border:1px solid #718a8377;border-radius:50%;display:grid;place-items:center}
#campus-radio .cr-plate{position:relative;overflow:hidden;border:1px solid #d1d9ab66;border-radius:12px;background:linear-gradient(108deg,#c1cfa8,#9eb6a0);color:#18332b;margin:17px 0 12px;padding:15px 14px;display:flex;align-items:center;gap:12px}#campus-radio .cr-disc{position:relative;flex:none;width:43px;height:43px;border-radius:50%;background:repeating-radial-gradient(circle at 50% 50%,#203e37 0 2px,#3e5c4f 2px 3px);border:2px solid #28463b;display:grid;place-items:center}#campus-radio .cr-disc:after{content:"";width:13px;height:13px;border-radius:50%;background:radial-gradient(circle,#2e4436 0 2px,#c8d9aa 2px)}
#campus-radio .cr-info{min-width:0}#campus-radio .cr-title{font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:16px}#campus-radio .cr-status{font-size:12px;margin-top:3px;color:#2a4739;line-height:1.4}#campus-radio .cr-list{display:grid;gap:5px}#campus-radio .cr-track,#campus-radio .cr-file{display:flex;align-items:center;text-align:left;gap:10px;border:1px solid transparent;border-radius:8px;padding:8px 10px;min-height:39px}
#campus-radio .cr-track[aria-pressed=true],#campus-radio .cr-file[data-active=true]{background:#99c6b51a;border-color:#95b8ab59}#campus-radio .cr-idx{color:#97b2a6;min-width:20px;font:11px ui-monospace,monospace}#campus-radio .cr-meta{margin-left:auto;color:#aabab3;font-size:11px}#campus-radio .cr-file small{margin-left:auto;color:#aabab3;font-size:11px}#campus-radio .cr-transport{margin-top:15px;padding-top:14px;border-top:1px solid #a5bdad3b;justify-content:space-between}
#campus-radio .cr-play{display:flex;align-items:center;justify-content:center;gap:5px;border-radius:22px;min-height:38px;min-width:92px;padding:6px 12px;background:#d6e7c6;color:#1c342c;font-weight:650}#campus-radio .cr-volume{font-size:12px;color:#d4dfd7;gap:6px}#campus-radio .cr-volume svg{width:17px}#campus-radio .cr-volume input{width:clamp(49px,17vw,88px);accent-color:#b7d9bf}
#campus-radio .cr-footnote{font-size:11px;color:#adc0b9;margin:11px 0 0}
#campus-radio .cr-collection{border-bottom:1px solid #a5bdad3b;padding:0 0 8px;margin-bottom:8px}
#campus-radio .cr-collection-label{color:#b4d3ca;font-size:12px;font-weight:650;padding:1px 10px 6px;display:block}
#campus-radio .cr-library-track{width:100%;display:flex;align-items:center;text-align:left;gap:9px;padding:6px 10px;min-height:36px;border-radius:8px}
#campus-radio .cr-library-track span:last-child{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#campus-radio .cr-library-track[aria-pressed=true]{background:#99c6b52e}
#campus-radio .cr-library-tracks{max-height:min(265px,42dvh);overflow:auto;scrollbar-width:thin}
#campus-radio output{min-width:34px;text-align:right;font-variant-numeric:tabular-nums}#campus-radio button:focus-visible,#campus-radio input:focus-visible{outline:2px solid #dbeeb5;outline-offset:2px}#campus-radio button:hover{filter:brightness(1.12)}#campus-radio [hidden]{display:none!important}
@media(max-width:355px){#campus-radio .cr-inner{padding:16px}#campus-radio .cr-meta{font-size:10px}}
`;
export function installCampusRadio({emitters=[],camera,world,hearPosition}={}){
  const options=document.querySelector('#options'),group=options?.querySelector('#campus-pack-open')?.parentElement||options?.querySelector('.menu-grid');
  if(!group||document.querySelector('#campus-radio'))return {update(){}};
  const style=document.createElement('style');style.textContent=sheet;document.head.append(style);
  const launch=document.createElement('button');launch.type='button';launch.id='campus-radio-open';launch.setAttribute('aria-haspopup','dialog');
  launch.innerHTML=logo+'<span>校园广播</span>';group.append(launch);
  const box=document.createElement('dialog');box.id='campus-radio';box.setAttribute('aria-labelledby','cr-heading');
  box.innerHTML=`<div class="cr-inner"><div class="cr-head"><div><div class="cr-kicker">CAMPUS FM</div><h2 id="cr-heading">校园广播</h2></div>
  <button class="cr-close" aria-label="关闭校园广播">${glyph('<path d="m6 6 12 12M18 6 6 18"/>')}</button></div>
  <div class="cr-plate"><span class="cr-disc" aria-hidden="true"></span><div class="cr-info"><div class="cr-title"></div><div class="cr-status" role="status"></div></div></div>
  <div class="cr-collection" aria-label="本机曲库" hidden><b class="cr-collection-label"></b><div class="cr-library-tracks"></div></div>
  <div class="cr-list" role="group" aria-label="内置曲目和音乐文件">${STATIONS.map((s,i)=>'<button class="cr-track" data-station="'+i+'"><span class="cr-idx">0'+(i+1)+'</span><span>'+s.name+'</span><span class="cr-meta">'+s.meta+'</span></button>').join('')}
  <button class="cr-file"><span class="cr-idx">＋</span><span>选择本地音乐</span><small>不上传</small></button><input class="cr-input" type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac" aria-label="本地音乐文件" hidden></div>
  <div class="cr-transport"><button class="cr-play" type="button"></button><label class="cr-volume">${speaker}<input type="range" min="0" max="100" value="40" step="1" aria-label="广播音量"><output>40%</output></label></div><p class="cr-footnote">校园内共 ${emitters.filter(s=>s.art).length} 个广播点。音乐仅在你的设备播放。</p></div>`;
  document.body.append(box);
  const get=s=>box.querySelector(s),tracks=[...box.querySelectorAll('.cr-track')],play=get('.cr-play'),status=get('.cr-status'),local=get('.cr-input'),vol=get('.cr-volume input');
  const audio=new Audio();audio.loop=true;audio.preload='none';let selected=0,localFile=null,libraryTrack=null,libraryStarted=false,libraryButtons=[],srcKey=null,currentUrl='',pending=false,stopped=false,issue='',seq=0,ctx=null,spatial=null,graphTried=false,zone='',tickAt=-Infinity,readyOutput=false;
  const buffers=new Map();
  const name=()=>selected<2?STATIONS[selected].name:selected===3?libraryTrack?.name||'本机曲库':localFile?.name||'本地音乐';
  const volume=()=>Math.max(0,Math.min(1,Number(vol.value)/100));
  function applyVolume(){const x=volume();if(spatial){spatial.setLevel(x);audio.volume=1}
    else if(!readyOutput)audio.volume=0;
    get('output').textContent=Math.round(x*100)+'%'}
  function update(now,force=false){
    if(!camera||!emitters.length||(!force&&(audio.paused||now-tickAt<104)))return;
    tickAt=now;
    const listener=hearPosition?.()??camera.position;
    let strength=spatial?.update(now,listener,camera,world,force);
    if(!spatial&&readyOutput){
      strength=0;
      for(const e of emitters)strength=Math.max(strength,estimateSpeaker(e.position.distanceTo(listener),1,false).gain);
      audio.volume=volume()*strength*OUTPUT_CAP;
    }
    const near=strength>.46?'附近的喇叭':strength>.045?'远处的喇叭':'已走出主要扩声范围';
    if(zone!==near){zone=near;render();}
  }
  function openOutput(){
    if(!graphTried){graphTried=true;const AC=window.AudioContext||window.webkitAudioContext;
      if(AC&&emitters.length){
        try{ctx=new AC();spatial=createSpatialRadio(ctx,audio,emitters);}
        catch{spatial=null;if(ctx){ctx.close().catch(()=>{});ctx=null}}
      }
    }
    readyOutput=true;applyVolume();update(performance.now(),true);
    return ctx?.state==='suspended'?ctx.resume():null;
  }
  function render(){
    const running=!audio.paused&&!issue;get('.cr-title').textContent=name();
    status.textContent=issue|| (pending?'正在准备…':running?'正在广播 · '+(zone||'走近喇叭收听'):stopped?'已暂停 · 可继续播放':'未播放 · 仅自己可听');
    play.innerHTML=(running?buttonPause:buttonPlay)+'<span>'+(running?'暂停':stopped?'继续':'播放')+'</span>';play.setAttribute('aria-label',running?'暂停广播':stopped?'继续播放':'播放广播');
    tracks.forEach((el,i)=>el.setAttribute('aria-pressed',String(selected===i)));get('.cr-file').dataset.active=String(selected===2);
    for(const btn of libraryButtons)btn.setAttribute('aria-pressed',String(selected===3&&btn.dataset.id===libraryTrack?.id));
  }
  function releaseSource(){
    ++seq;audio.pause();if(audio.hasAttribute('src')){audio.removeAttribute('src');audio.load()}
    if(currentUrl){URL.revokeObjectURL(currentUrl);currentUrl=''}srcKey=null;pending=false;stopped=false;issue='';
  }
  function select(i){if(i===selected)return;releaseSource();selected=i;render()}
  async function setSource(serial){
    const key=selected===3?'collection:'+libraryTrack?.id:selected;
    if(srcKey===key&&currentUrl&&!audio.error)return true;
    if(currentUrl){URL.revokeObjectURL(currentUrl);currentUrl=''}
    let data;
    if(selected===3)data=await loadRadioTrack(libraryTrack,()=>serial===seq);
    else if(selected===2){data=localFile;if(!data)throw Error('no-file');}
    else{
      if(!buffers.has(selected))buffers.set(selected,new Blob([composeCampusChime(selected)],{type:'audio/wav'}));
      data=buffers.get(selected);
    }
    if(serial!==seq||!data)return false;
    currentUrl=URL.createObjectURL(data);srcKey=key;audio.src=currentUrl;audio.loop=true;return true;
  }
  function loadCollection(){
    if(libraryStarted)return;
    libraryStarted=true;
    readRadioCatalogue().then(collection=>{
      if(!collection.length)return;
      get('.cr-collection-label').textContent='本机曲库 · '+collection.length+' 首';
      collection.forEach((t,i)=>{
        const button=document.createElement('button'),num=document.createElement('span'),title=document.createElement('span');
        button.type='button';button.className='cr-library-track';button.dataset.id=t.id;button.title=t.name;
        num.className='cr-idx';num.textContent=String(i+1).padStart(2,'0');
        title.textContent=t.name;button.append(num,title);
        button.onclick=()=>{if(selected===3&&libraryTrack?.id===t.id){if(audio.paused&&!pending)toggle();return;}
          releaseSource();selected=3;libraryTrack=t;toggle();};
        libraryButtons.push(button);get('.cr-library-tracks').append(button);
      });
      get('.cr-collection').hidden=false;render();
    });
  }
  async function toggle(){
    if(pending||!audio.paused){++seq;pending=false;audio.pause();stopped=true;issue='';render();return}
    const serial=++seq;issue='';pending=true;render();
    try{const resumed=Promise.resolve(openOutput());resumed.catch(()=>{});
      if(!await setSource(serial))return;
      await Promise.all([resumed,audio.play()]);if(serial!==seq)return;pending=false;stopped=false}
    catch(error){if(serial!==seq)return;audio.pause();pending=false;stopped=false;
      issue=error?.name==='NotAllowedError'?'浏览器未开启声音，请再点一次播放。':'无法播放这首音乐，请换一首或选择 MP3 / WAV。'}
    render();
  }
  play.onclick=toggle;tracks.forEach((el,i)=>{el.onclick=()=>select(i)});
  get('.cr-file').onclick=()=>{local.value='';local.click()};local.onchange=()=>{const f=local.files?.[0];if(!f)return;
    releaseSource();localFile=f;selected=2;render()};
  vol.oninput=()=>{applyVolume();update(performance.now(),true)};applyVolume();audio.addEventListener('error',()=>{if(!audio.error||!audio.hasAttribute('src'))return;
    ++seq;audio.pause();pending=false;stopped=false;issue='无法播放这首音乐，请换一首或选择 MP3 / WAV。';render()});
  audio.addEventListener('pause',render);audio.addEventListener('playing',render);
  launch.onclick=()=>{options.open=false;if(document.pointerLockElement)document.exitPointerLock?.();box.showModal();loadCollection();render();play.focus({preventScroll:true})};
  get('.cr-close').onclick=()=>box.close();
  box.addEventListener('click',e=>{if(e.target!==box)return;const r=box.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)box.close()});
  box.addEventListener('close',()=>{options.querySelector('summary')?.focus({preventScroll:true})});
  window.addEventListener('pagehide',ev=>{if(!ev.persisted){releaseSource();ctx?.close().catch(()=>{});}else{++seq;audio.pause();pending=false;stopped=!!currentUrl;}render()});
  render();
  return {update};
}
