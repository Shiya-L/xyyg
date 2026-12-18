import {Vector3} from 'three';

const clamp01=v=>Math.max(0,Math.min(1,v));
const smooth=(v,lo,hi)=>{const t=clamp01((v-lo)/(hi-lo));return t*t*(3-2*t);};
export const SPEAKER_RANGE=132,OUTPUT_CAP=.52;
const MAX_AUDIBLE=4,MAX_VOICES=8,MAX_RAYS=16;
const GAIN_TAU=.105, RELEASED=.003, GROUP_SWITCH_BIAS=1.13;
const MIN_GAIN=.001;

export function estimateSpeaker(distance,facing,blocked){
  // Horns throw sound down the plaza. In the back lobe some midrange remains
  // audible, but roofing/walls and distance progressively remove the highs.
  const rear=smooth(facing,-.7,.74);
  const gain=(1-smooth(distance,77,SPEAKER_RANGE))/(1+(Math.max(0,distance-7)/40)**1.48)
    *(.65+.35*rear)*(blocked?.36:1);
  const lowpass=Math.max(520,(4050-2100*smooth(distance,12,100))*(.65+.35*rear)*(blocked?.47:1));
  return {gain,lowpass};
}
const smoothParam=(param,value,time,tau=.08)=>param?.setTargetAtTime(value,time,tau);
export function createSpatialRadio(context,audio,emitters){
  const input=context.createGain();input.channelCount=1;input.channelCountMode='explicit';
  const high=context.createBiquadFilter();high.type='highpass';high.frequency.value=240;high.Q.value=.60;
  const mid=context.createBiquadFilter();mid.type='peaking';mid.frequency.value=1240;mid.Q.value=1.18;mid.gain.value=4.1;
  const compressor=context.createDynamicsCompressor();
  compressor.threshold.value=-22;compressor.knee.value=20;compressor.ratio.value=3.2;
  compressor.attack.value=.007;compressor.release.value=.16;
  const master=context.createGain();master.gain.value=0;master.connect(context.destination);
  input.connect(high);high.connect(mid);mid.connect(compressor);
  // The model emits many decorative speakers but shares one synchronous feed.
  // Keep only four audible zone representatives; the remaining slots are tails
  // during handovers. The graph does not scale with mesh/prefab count.
  const voices=Array.from({length:Math.min(MAX_VOICES,emitters.length)},()=>{
    const filter=context.createBiquadFilter(),trim=context.createGain(),pan=context.createPanner();
    filter.type='lowpass';filter.frequency.value=4000;filter.Q.value=.65;trim.gain.value=0;
    pan.panningModel='equalpower';pan.rolloffFactor=0;
    compressor.connect(filter);filter.connect(trim);trim.connect(pan);pan.connect(master);
    return {emitter:null,filter,trim,pan,level:0,goal:0,t:context.currentTime};
  });
  // Create this only after the complete graph is available; never a dry copy.
  const source=typeof audio?.connect==='function'?audio:context.createMediaElementSource(audio);source.connect(input);
  const forward=new Vector3(),up=new Vector3(),toward=new Vector3(),occlusionStart=new Vector3();
  const groupOf=new Map(emitters.map(e=>[e,e.acousticGroup||e]));
  const gainNow=(branch,t)=>branch.goal+(branch.level-branch.goal)*Math.exp(-Math.max(0,t-branch.t)/GAIN_TAU);
  let lastAt=-Infinity;
  function setLevel(percent){smoothParam(master.gain,clamp01(percent)*OUTPUT_CAP,context.currentTime,.025);}
  function update(now,position,camera,world,force=false){
    if(!force&&now-lastAt<104)return;
    lastAt=now;
    const t=context.currentTime,listener=context.listener;
    forward.set(0,0,-1).applyQuaternion(camera.quaternion);
    up.set(0,1,0).applyQuaternion(camera.quaternion);
    if(listener.positionX){
      for(const [k,vec] of [['position',position],['forward',forward],['up',up]])
        for(const axis of ['x','y','z'])smoothParam(listener[k+axis.toUpperCase()],vec[axis],t,.042);
    }else{
      listener.setPosition(position.x,position.y,position.z);
      listener.setOrientation(forward.x,forward.y,forward.z,up.x,up.y,up.z);
    }

    const incumbents=new Set(voices.filter(b=>b.emitter&&b.goal>0).map(b=>b.emitter)),groups=new Map();
    for(const emitter of emitters){
      toward.subVectors(position,emitter.position);
      const dist2=toward.lengthSq();
      if(dist2>=SPEAKER_RANGE*SPEAKER_RANGE)continue;
      const distance=Math.sqrt(dist2),facing=distance<.001?1:toward.dot(emitter.direction)/distance;
      const {gain,lowpass}=estimateSpeaker(distance,facing,false);
      if(gain<MIN_GAIN)continue;
      const key=groupOf.get(emitter),candidate={emitter,distance,facing,gain,lowpass};
      candidate.bias=incumbents.has(emitter)?GROUP_SWITCH_BIAS:1;
      candidate.rank=gain*candidate.bias;
      if(groups.has(key))groups.get(key).push(candidate);
      else groups.set(key,[candidate]);
    }
    for(const candidates of groups.values())candidates.sort((a,b)=>b.rank-a.rank);
    const ranked=[...groups.values()].sort((a,b)=>b[0].rank-a[0].rank);
    const bestByGroup=new Map(), inspected=new Set();
    let rays=0;
    function evaluate(group,c){
      const {emitter,distance,facing}=c;
      let blocked=false;
      if(distance>3&&world?.hasClearRay){
        if(rays>=MAX_RAYS)return;
        toward.subVectors(position,emitter.position).multiplyScalar(1/distance);
        occlusionStart.copy(emitter.position).addScaledVector(toward,.32);
        rays++;
        blocked=!world.hasClearRay(occlusionStart,position);
      }
      inspected.add(c);
      const result=blocked?estimateSpeaker(distance,facing,true):c;
      const best=bestByGroup.get(group),rank=result.gain*c.bias;
      if(!best||rank>best.rank)bestByGroup.set(group,{emitter,...result,rank});
    }
    // Examine leaders of distinct groups first to avoid starving another
    // building when the listener happens to stand beside a dense shared feed.
    for(const group of ranked.slice(0,MAX_RAYS/2))evaluate(group,group[0]);
    const alternatives=ranked.flatMap(group=>group.slice(0,4).map(c=>({c,group}))).sort((a,b)=>b.c.rank-a.c.rank);
    for(const {c,group} of alternatives){
      if(inspected.has(c)||rays>=MAX_RAYS||c.rank<=(bestByGroup.get(group)?.rank??0))continue;
      evaluate(group,c);
    }
    const selected=[...bestByGroup.values()].filter(c=>c.gain>=MIN_GAIN)
      .sort((a,b)=>b.rank-a.rank).slice(0,MAX_AUDIBLE);
    let max=0;const available=new Set(voices);const mix=new Map();
    for(const c of selected){
      max=Math.max(max,c.gain);
      const slot=voices.find(b=>available.has(b)&&b.emitter===c.emitter);
      if(slot){available.delete(slot);mix.set(slot,c);}
    }
    for(const c of selected){
      if([...mix.values()].includes(c))continue;
      const slot=[...available].find(b=>!b.emitter||(b.goal===0&&gainNow(b,t)<=RELEASED));
      if(!slot)continue;
      available.delete(slot);mix.set(slot,c);
      const {x,y,z}=c.emitter.position,pan=slot.pan;
      // A panner never moves while its old contribution is audible. In-flight
      // tails stay where they belonged, and the new source fades up separately.
      if(pan.positionX){pan.positionX.value=x;pan.positionY.value=y;pan.positionZ.value=z;}
      else pan.setPosition(x,y,z);
      slot.emitter=c.emitter;
      const cutoff=slot.filter.frequency;
      cutoff.cancelScheduledValues?.(t);
      if(cutoff.setValueAtTime)cutoff.setValueAtTime(c.lowpass,t);
      else cutoff.value=c.lowpass;
    }
    const sum=[...mix.values()].reduce((total,c)=>total+c.gain,0);
    // Coherent feeds should never add up linearly with emitter count. A common
    // time constant makes the total of actual mix gains a convex blend during
    // fades as well as bounded at both endpoints. Master retains the .52 cap.
    const scale=sum>0?Math.min(1,Math.min(1,max*1.08)/sum):1;
    for(const branch of voices){
      const c=mix.get(branch),gain=(c?.gain??0)*scale;
      if(c)smoothParam(branch.filter.frequency,c.lowpass,t,.15);
      if(gain!==branch.goal){
        branch.level=gainNow(branch,t);branch.goal=gain;branch.t=t;
        smoothParam(branch.trim.gain,gain,t,GAIN_TAU);
      }
    }
    return max;
  }
  return {setLevel,update};
}
