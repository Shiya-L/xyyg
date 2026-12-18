import * as T from 'three';

// Only the four vertices of the inner entrance sign. The exterior street
// display and its model are unrelated. The fallback name is opt-in.
export const ENTRY_LED_MATS = new Set(['IN01.09_LED','CAMPUS_ENTRY_LED_LEGACY']);
const legacyName='CAMPUS_ENTRY_LED_LEGACY';
const LIMIT_BYTES=120*1024*1024,LIMIT_EDGE=1920,LIMIT_PIXELS=1920*1080;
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

function createMaterial(target,video,fit) {
  const tex=new T.VideoTexture(video);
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

export function createEntryScreenVideo({scene,camera,invalidate=()=>{},notify=()=>{},maxDistance=74}={}) {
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
    if(!camera||!target||d.hidden)return false;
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
  function updateFrame(p) {
    if(p!==current||p.request!==null||!p.wanted||p.video.paused)return;
    const tick=(stamp,meta)=>{
      p.request=null;p.frameTimer=null;
      if(p!==current||!p.wanted||p.video.paused)return;
      if(stamp-p.lastRender>=1000/24-2&&
         (meta?.mediaTime!==undefined||p.video.currentTime!==p.lastMedia)){
        p.lastRender=stamp;p.lastMedia=p.video.currentTime;invalidate();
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
    p.tex=p.mat=null;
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
      p.hasPlayed=true;updateFrame(p);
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
    set('playing','正在本机静音循环播放。');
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
    if(file.size<=0 || file.size>LIMIT_BYTES){
      fail(null,'视频为空或超过 120 MB，已保留原画。');return false;
    }
    const e=d.createElement('video');
    e.muted=true;e.defaultMuted=true;e.volume=0;e.loop=true;e.playsInline=true;e.crossOrigin=null;
    e.setAttribute('playsinline','');e.preload='auto';e.disableRemotePlayback=true;
    let url;
    try{url=windowRef.URL.createObjectURL(file)}catch{fail(null,'无法打开本机视频，已保留原画。');return false}
    const p={video:e,url,events:new AbortController(),request:null,loadTimer:null,tex:null,mat:null,wanted:null,
             frameTimer:null,pending:false,retryWhenSettled:false,hasPlayed:false,lastRender:-Infinity,lastMedia:-1};
    current=p;
    const on=(n,f)=>e.addEventListener(n,f,{signal:p.events.signal});
    const parse=()=>{
      if(p!==current)return false;
      if(!e.videoWidth||!e.videoHeight)return false;
      if(Math.max(e.videoWidth,e.videoHeight)>LIMIT_EDGE||e.videoWidth*e.videoHeight>LIMIT_PIXELS){
        fail(p,'视频分辨率过高，已保留原画。请选择不超过 1080p 的视频。');return false;
      }
      return true;
    };
    on('loadedmetadata',parse);
    on('loadeddata',()=>{
      if(!parse()||p.mat)return;
      windowRef.clearTimeout(p.loadTimer);p.loadTimer=null;
      const fit=entryVideoFit(target.aspect,e.videoWidth,e.videoHeight);
      const {tex,mat}=createMaterial(target,e,fit);
      p.tex=tex;p.mat=mat;
      if(target.mesh.material!==target.poster){fail(p,'大屏画面已被别处修改，未覆盖。');return}
      target.mesh.material=mat;tex.needsUpdate=true;invalidate();tickVisibility();
    });
    on('error',()=>fail(p,'浏览器无法解码这段视频，已恢复原画。请试 H.264 的 MP4 或 WebM。'));
    p.loadTimer=windowRef.setTimeout(()=>fail(p,'视频读取超时，已恢复原画。'),12500);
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
