// Optional offline-only library, generated on this Windows PC from its audio
// folder. No filenames, song bytes, paths or uploader in the public build.
const listKey='__campusRadioLibrary',trackKey='__campusRadioTrack';
const validId=/^[0-9a-f]{16}$/;
const allowedTypes=new Set(['audio/mpeg','audio/wav','audio/ogg','audio/flac','audio/mp4','audio/aac','audio/webm']);
const folder='本机曲库';
function locationFor(name){
  if(location.protocol!=='file:')return null;
  const parent=new URL('.',location.href);
  const near=decodeURIComponent(parent.pathname).split('/').filter(Boolean).at(-1)==='成品';
  return new URL((near?'../output/':'output/')+folder+'/'+name,parent);
}
function readLocal(name,key){
  const url=locationFor(name);
  if(!url)return Promise.resolve(null);
  return new Promise((resolve,reject)=>{
    const node=document.createElement('script');node.async=true;node.src=url.href;
    delete globalThis[key];
    const done=(error)=>{
      const data=globalThis[key];delete globalThis[key];node.remove();
      if(error)reject(error);else resolve(data??null);
    };
    node.onload=()=>done();
    node.onerror=()=>done(Error('本机曲库文件不可用'));
    document.head.append(node);
  });
}
let catalogue,queued=Promise.resolve();
export function readRadioCatalogue(){
  if(location.protocol!=='file:')return Promise.resolve([]);
  if(!catalogue)catalogue=readLocal('playlist.js',listKey).then(result=>{
    const seen=new Set(),clean=[];
    for(const t of Array.isArray(result?.tracks)?result.tracks:[]){
      if(!t||typeof t.id!=='string'||!validId.test(t.id)||seen.has(t.id)||t.file!=='track-'+t.id+'.js'||typeof t.name!=='string'||!t.name.trim()||!allowedTypes.has(t.type))continue;
      seen.add(t.id);clean.push({id:t.id,name:t.name.slice(0,180),type:t.type,file:t.file});
    }
    return clean;
  }).catch(()=>[]);
  return catalogue;
}
export function loadRadioTrack(track,isCurrent=()=>true){
  const work=queued.then(async()=>{
    if(!isCurrent())return null;
    if(location.protocol!=='file:'||!validId.test(track?.id)||track.file!=='track-'+track.id+'.js')throw Error('本机曲库记录无效');
    const item=await readLocal(track.file,trackKey);
    if(!isCurrent())return null;
    if(item?.id!==track.id||typeof item.data!=='string'||!item.data.length)throw Error('该曲目文件缺失');
    const raw=atob(item.data),bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    return new Blob([bytes],{type:track.type});
  });
  queued=work.catch(()=>{});
  return work;
}
