import * as T from 'three';

// Only the four vertices of the inner entrance sign. The exterior street
// display and its model are unrelated. The fallback name is opt-in.
export const ENTRY_LED_MATS = new Set(['IN01.09_LED','CAMPUS_ENTRY_LED_LEGACY']);
const legacyName='CAMPUS_ENTRY_LED_LEGACY';
const MAX_EDGE=1920,MAX_PIXELS=1920*1080,OPEN_TIMEOUT=45000;
const VIDEO_INPUT='video/*,.mp4,.webm,.ogv,.m4v,.mov';

export function chooseEntryVideoPanel(scene) {
  const selected=[];
  scene.updateMatrixWorld(true);
  scene.traverse(obj=>{
    if(!obj.isMesh || !ENTRY_LED_MATS.has(obj.material?.name))return;
    const attrs=obj.geometry?.attributes;
    if(attrs?.position?.count!==4 || attrs.uv?.count!==4 || obj.geometry.index?.count!==6
      || (obj.isInstancedMesh && obj.count!==1))return;
    selected.push(obj);
  });
  if(selected.length!==1)return null;
  const mesh=selected[0], poster=mesh.material, p=mesh.geometry.attributes.position, uv=mesh.geometry.attributes.uv;
  const m=mesh.matrixWorld.clone();
  if(mesh.isInstancedMesh){const mi=new T.Matrix4();mesh.getMatrixAt(0,mi);m.multiply(mi)}
  const points=Array.from({length:4},(_,i)=>new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(m));
  let w=0,h=0;
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){
    const du=Math.abs(uv.getX(i)-uv.getX(j)),dv=Math.abs(uv.getY(i)-uv.getY(j));
    if(du>.9&&dv<.01)w=points[i].distanceTo(points[j]);
    if(dv>.9&&du<.01)h=points[i].distanceTo(points[j]);
  }
  if(!(w>0&&h>0&&w/h>.3&&w/h<2.4))return null;
  const sphere=new T.Sphere().setFromPoints(points);
  const normal=new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.normal,0).applyNormalMatrix(new T.Matrix3().getNormalMatrix(m));
  return {mesh,poster,aspect:w/h,sphere,normal,flipY:poster.name===legacyName};
}
export function entryVideoFit(screenAspect,videoWidth,videoHeight) {
  if(!(screenAspect>0&&videoWidth>0&&videoHeight>0))return [1,1];
  const a=videoWidth/videoHeight;
  return a>=screenAspect?[1,screenAspect/a]:[a/screenAspect,1];
}

// Limit only the small GPU upload surface, not the file selected by the player.
export function entryVideoTextureSize(width,height,maxTextureSize=MAX_EDGE) {
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1)return [0,0];
  const edge=Number.isFinite(maxTextureSize)&&maxTextureSize>=1?Math.min(MAX_EDGE,Math.floor(maxTextureSize)):MAX_EDGE;
  const scale=Math.min(1,edge/Math.max(width,height),Math.sqrt(MAX_PIXELS/(width*height)));
  return [Math.max(1,Math.floor(width*scale)),Math.max(1,Math.floor(height*scale))];
}
function createMaterial(target,canvas,fit) {
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.flipY=target.flipY;
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.generateMipmaps=false;
  const mat=new T.MeshBasicMaterial({map:tex,color:0xffffff,toneMapped:false,side:T.FrontSide});
  mat.name='校门内原大屏 · 本机视频';
  mat.onBeforeCompile=(shader)=>{
    shader.uniforms.uEntryVideoFit={value:new T.Vector2(...fit)};
    shader.fragmentShader='uniform vec2 uEntryVideoFit;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec2 localVideoUv = (vMapUv - vec2(0.5)) / uEntryVideoFit + vec2(0.5);
        if (localVideoUv.x < 0.0 || localVideoUv.x > 1.0 || localVideoUv.y < 0.0 || localVideoUv.y > 1.0) {
          diffuseColor.rgb = vec3(0.006, 0.008, 0.010);
        } else {
          vec4 localVideoSample = texture2D(map, localVideoUv);
          #ifdef DECODE_VIDEO_TEXTURE
            localVideoSample = sRGBTransferEOTF(localVideoSample);
          #endif
          diffuseColor *= localVideoSample;
        }
      #endif
    `);
  };
  mat.customProgramCacheKey=()=> 'campus-entry-video-fit-v1';
  return {tex,mat};
}

export function createEntryScreenVideo({scene,camera,invalidate=()=>{},notify=()=>{},maxDistance=74,maxTextureSize=MAX_EDGE}={}) {
  let target=scene?chooseEntryVideoPanel(scene):null;
  const cam=new T.Vector3(),proj=new T.Matrix4(),fr=new T.Frustum(),now=()=>performance.now();
  const d=typeof document==='undefined'?null:document;
  const windowRef=d?.defaultView;
  const listeners=new Set();
  let current=null,disposed=false,pausedByUser=false;
  let state={state:target?'idle':'unsupported',message:target?'本机视频，不上传。':'大屏模型加载中…'};
  const set=(kind,message)=>{
    if(state.state===kind&&state.message===message)return;
    state={state:kind,message};
    for(const f of listeners)f({...state});
  };
  function refreshTarget(){
    if(disposed||!scene)return target;
    const next=chooseEntryVideoPanel(scene);
    if(!next)return target;
    if(target&&target.mesh===next.mesh)return target;
    if(current)stop();
    target=next;
    set('idle','本机视频，不上传。');
    return target;
  }
  function visible(){
    if(!camera||!target||!d||d.hidden)return false;
    camera.updateWorldMatrix(true,false);
    cam.setFromMatrixPosition(camera.matrixWorld).sub(target.sphere.center);
    if(cam.lengthSq()>maxDistance*maxDistance||cam.dot(target.normal)<=0)return false;
    proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    return fr.setFromProjectionMatrix(proj,camera.coordinateSystem,camera.reversedDepth).intersectsSphere(target.sphere);
  }
  function cancelFrame(p){
    if(p.request===null)return;
    if(p.frameTimer==='video')p.video.cancelVideoFrameCallback?.(p.request);
    else if(p.frameTimer==='raf')windowRef.cancelAnimationFrame(p.request);
    p.request=null;p.frameTimer=null;
  }
  function drawFrame(p) {
    if(p!==current||!p.ctx||p.video.readyState<2)return false;
    try {
      p.ctx.drawImage(p.video,0,0,p.canvas.width,p.canvas.height);
      if(p.tex)p.tex.needsUpdate=true;
      return true;
    } catch {
      fail(p,'无法绘制视频画面，已恢复原画。请试 H.264 编码的 MP4。');
      return false;
    }
  }
  function updateFrame(p) {
    if(p!==current||p.request!==null||!p.wanted||p.video.paused)return;
    const tick=(stamp,meta)=>{
      p.request=null;p.frameTimer=null;
      if(p!==current||!p.wanted||p.video.paused)return;
      if(stamp-p.lastRender>=1000/24-2&&
         (meta?.mediaTime!==undefined||p.video.currentTime!==p.lastMedia)){
        if(drawFrame(p)){p.lastRender=stamp;p.lastMedia=p.video.currentTime;invalidate()}
      }
      updateFrame(p);
    };
    if(typeof p.video.requestVideoFrameCallback==='function'){
      p.frameTimer='video';p.request=p.video.requestVideoFrameCallback(tick);
    } else {
      p.frameTimer='raf';p.request=windowRef.requestAnimationFrame(tick);
    }
  }
  function clear(p){
    if(!p)return;
    if(p.loadTimer!==null)windowRef.clearTimeout(p.loadTimer);
    p.loadTimer=null;
    p.wanted=false;cancelFrame(p);
    p.events.abort();
    if(target?.mesh.material===p.mat)target.mesh.material=target.poster;
    p.video.pause();
    p.video.removeAttribute('src');
    p.video.load();
    if(p.url)windowRef.URL.revokeObjectURL(p.url);
    p.url=null;
    p.tex?.dispose();p.mat?.dispose();
    if(p.canvas){p.canvas.width=0;p.canvas.height=0}
    p.tex=p.mat=p.ctx=p.canvas=null;
  }
  function stop(){
    if(disposed||!target)return;
    const p=current;current=null;pausedByUser=false;clear(p);
    set('idle','本机视频，不上传。');if(p)invalidate();
  }
  function fail(p,message) {
    if(p && p!==current)return;
    stop();set('error',message);notify(message);
  }
  function tryPlay(p){
    if(!p.video.paused)return;
    if(p.pending){p.retryWhenSettled=true;return}
    p.pending=true;
    Promise.resolve(p.video.play()).then(()=>{
      if(p!==current||!p.wanted){p.video.pause();return}
      updateFrame(p);
    },error=>{
      if(p!==current||!p.wanted||error?.name==='AbortError')return;
      if(error?.name==='NotAllowedError'){
        pausedByUser=true;tickVisibility();set('paused','浏览器暂未允许播放，点「继续」重试。');
      }else fail(p,'无法播放这个视频，已恢复原画。请试 H.264 的 MP4 或 WebM。');
    }).finally(()=>{
      p.pending=false;
      const retry=p.retryWhenSettled;p.retryWhenSettled=false;
      if(retry&&p===current&&p.wanted)tryPlay(p);
    });
  }
  function tickVisibility(){
    const p=current;if(!p||!p.mat||disposed)return;
    const near=visible();
    const want=near&&!pausedByUser;
    if(p.wanted===want)return;
    p.wanted=want;
    if(!want){
      p.retryWhenSettled=false;p.video.pause();cancelFrame(p);
      if(!pausedByUser)set('ready','已选本机视频，靠近大屏自动播放。');
      return;
    }
    const v=p.video,c=p.canvas;
    set('playing',c.width===v.videoWidth&&c.height===v.videoHeight?
      '正在本机静音循环播放。':
      '本机静音循环｜原片 '+v.videoWidth+'×'+v.videoHeight+'，大屏 '+c.width+'×'+c.height+'。');
    tryPlay(p);updateFrame(p);invalidate();
  }
  function pause(){
    if(!current||!current.mat)return;
    pausedByUser=true;tickVisibility();set('paused','已暂停。');
  }
  function resume(){
    if(!current||!current.mat)return;
    pausedByUser=false;tickVisibility();
    if(!current.wanted)set('ready','已选本机视频，靠近大屏自动播放。');
    // A previously rejected play() may still be settling on this user click.
    // Only a genuine click should ask again; frame loops do not auto retry.
    else tryPlay(current);
  }
  function load(file){
    if(disposed||!target||!windowRef||!file)return false;
    if(!(file instanceof windowRef.File))return false;
    stop();
    if(file.size<=0){
      fail(null,'视频是空文件，已保留原画。');return false;
    }
    const e=d.createElement('video');
    e.muted=true;e.defaultMuted=true;e.volume=0;e.loop=true;e.playsInline=true;
    // HTMLMediaElement streams this local object URL. Do not copy or cache source bytes in JS.
    e.setAttribute('playsinline','');e.preload='auto';e.disableRemotePlayback=true;
    let url;
    try{url=windowRef.URL.createObjectURL(file)}catch{fail(null,'无法打开本机视频，已保留原画。');return false}
    const p={video:e,url,events:new AbortController(),request:null,loadTimer:null,tex:null,mat:null,canvas:null,ctx:null,wanted:null,
             frameTimer:null,pending:false,retryWhenSettled:false,lastRender:-Infinity,lastMedia:-1};
    current=p;
    const on=(n,f)=>e.addEventListener(n,f,{signal:p.events.signal});
    const timeout=(message)=>{
      windowRef.clearTimeout(p.loadTimer);
      p.loadTimer=windowRef.setTimeout(()=>fail(p,message),OPEN_TIMEOUT);
    };
    timeout('读取视频信息超时，已恢复原画。');
    on('loadedmetadata',()=>{
      if(p===current&&!p.mat)timeout('视频首帧解码超时，已恢复原画。请试 H.264 编码的 MP4。');
    });
    const firstFrame=()=>{
      if(p!==current||p.mat||e.readyState<2)return;
      const [width,height]=entryVideoTextureSize(e.videoWidth,e.videoHeight,maxTextureSize);
      if(!width||!height)return;
      if(target.mesh.material!==target.poster){fail(p,'大屏画面已被别处修改，未覆盖。');return}
      const canvas=d.createElement('canvas');canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d',{alpha:false});
      if(!ctx){fail(p,'无法创建视频画布，已恢复原画。');return}
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium';
      p.canvas=canvas;p.ctx=ctx;
      if(!drawFrame(p))return;
      windowRef.clearTimeout(p.loadTimer);p.loadTimer=null;
      const fit=entryVideoFit(target.aspect,e.videoWidth,e.videoHeight);
      const {tex,mat}=createMaterial(target,canvas,fit);
      p.tex=tex;p.mat=mat;
      target.mesh.material=mat;invalidate();tickVisibility();
    };
    on('loadeddata',firstFrame);on('canplay',firstFrame);
    on('error',()=>fail(p,e.error?.code===2?
      '读取本地视频失败，已恢复原画。请确认文件仍在，然后重选。':
      '当前浏览器或设备无法解码这段视频，已恢复原画。请试 H.264 编码的 MP4 或 WebM。'));
    set('loading','正在读取本机视频…');
    e.src=p.url;e.load();
    return true;
  }
  function mountSettings(host){
    if(!host||disposed)return ()=>{};
    const ac=new AbortController(),sig={signal:ac.signal};
    const group=d.createElement('div');group.className='menu-group';group.dataset.entryScreenVideo='1';
    const title=d.createElement('h3');title.textContent='校门大屏';
    const box=d.createElement('div');box.className='menu-grid';
    const input=d.createElement('input');input.type='file';input.accept=VIDEO_INPUT;input.hidden=true;
    const button=(text)=>{const b=d.createElement('button');b.type='button';b.textContent=text;box.append(b);return b};
    const open=button('选择本地视频'),play=button('暂停'),end=button('停止并恢复');
    const hint=d.createElement('p');hint.className='entry-screen-video-status';hint.setAttribute('role','status');
    group.append(title,box,input,hint);host.append(group);
    open.addEventListener('click',()=>{refreshTarget();if(target)input.click()},sig);
    input.addEventListener('change',()=>{if(input.files[0])load(input.files[0]);input.value=''},sig);
    end.addEventListener('click',stop,sig);
    play.addEventListener('click',()=>state.state==='paused'?resume():pause(),sig);
    const show=(q)=>{
      hint.textContent=q.message;
      open.disabled=q.state==='unsupported';
      const ready=['ready','playing','paused'].includes(q.state);
      play.hidden=!ready;end.hidden=!ready&&q.state!=='loading';
      play.textContent=q.state==='paused'?'继续':'暂停';
    };
    listeners.add(show);show(state);
    return ()=>{listeners.delete(show);ac.abort();group.remove()};
  }
  if(d){d.addEventListener('visibilitychange',tickVisibility);windowRef.addEventListener('pagehide',stop)}
  function dispose(){
    if(disposed)return;stop();disposed=true;
    if(d){d.removeEventListener('visibilitychange',tickVisibility);windowRef.removeEventListener('pagehide',stop)}
    listeners.clear();
  }
  return {get target(){return target},refreshTarget,load,stop,pause,resume,tickVisibility,mountSettings,dispose,getState:()=>({...state})};
}
