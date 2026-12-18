import {Vector3} from 'three';

const clamp01=v=>Math.max(0,Math.min(1,v));
const smooth=(v,lo,hi)=>{const t=clamp01((v-lo)/(hi-lo));return t*t*(3-2*t);};
export const SPEAKER_RANGE=132,OUTPUT_CAP=.52;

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
  const voices=emitters.map(emitter=>{
    const filter=context.createBiquadFilter(),trim=context.createGain(),pan=context.createPanner();
    filter.type='lowpass';filter.frequency.value=4000;filter.Q.value=.65;trim.gain.value=0;
    // Distance is handled only once, by estimateSpeaker. Panner supplies L/R.
    pan.panningModel='equalpower';pan.rolloffFactor=0;
    const {x,y,z}=emitter.position;
    if(pan.positionX){pan.positionX.value=x;pan.positionY.value=y;pan.positionZ.value=z;}
    else pan.setPosition(x,y,z);
    compressor.connect(filter);filter.connect(trim);trim.connect(pan);pan.connect(master);
    return {emitter,filter,trim,current:0};
  });
  // Create this only after the complete graph is available. The media element
  // must never accidentally run alongside an unfiltered dry copy.
  const source=typeof audio?.connect==='function'?audio:context.createMediaElementSource(audio);source.connect(input);
  let lastAt=-Infinity;
  const forward=new Vector3(),up=new Vector3(),toward=new Vector3(),occlusionStart=new Vector3();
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
    let sum=0,max=0;
    for(const branch of voices){
      const {emitter,filter}=branch;
      toward.subVectors(position,emitter.position);
      const d=toward.length();
      const facing=d<.001?1:toward.multiplyScalar(1/d).dot(emitter.direction);
      occlusionStart.copy(emitter.position).addScaledVector(toward,.32);
      const blocked=d>3&&d<SPEAKER_RANGE&&world?.hasClearRay&&!world.hasClearRay(occlusionStart,position);
      const response=estimateSpeaker(d,facing,blocked);
      sum+=response.gain;max=Math.max(max,response.gain);
      branch.current=response.gain;
      smoothParam(filter.frequency,response.lowpass,t,.15);
    }
    // Adjacent horns carry one synchronous feed; don't double the loudness in
    // their overlap or abruptly hand off when the user crosses a boundary.
    const scale=sum>0?Math.min(1,(max*1.08)/sum):1;
    for(const branch of voices)smoothParam(branch.trim.gain,branch.current*scale,t,.17);
    return max;
  }
  return {setLevel,update};
}
