import assert from 'node:assert/strict';
import {Vector3,Quaternion} from 'three';
import {createSpatialRadio,estimateSpeaker,OUTPUT_CAP} from './src/radio-spatial-audio.js';

class Param{
  constructor(value=0){this.value=value;this.calls=0;}
  get(t){const e=this.env;if(!e)return this.value;if(!e.tau)return e.target;return e.target+(e.from-e.target)*Math.exp(-Math.max(0,t-e.t)/e.tau);}
  setTargetAtTime(target,t,tau){this.env={from:this.get(t),target,t,tau};this.calls++;}
  setValueAtTime(target,t){this.env={target,t,tau:0};this.calls++;}
  cancelScheduledValues(){}
}
const p=()=>new Param();
class Node{
  constructor(type,params={}){Object.assign(this,params,{type,children:[]});}
  connect(next){this.children.push(next);return next;}
}
function fakeAudio(legacy=false){
  const state={nodes:[],rayCount:0,teleports:0,sourceCount:0};
  const mk=(type,params)=>{const n=new Node(type,params);state.nodes.push(n);return n;};
  const axes=['X','Y','Z'],listener=legacy?{sets:0,setPosition(){this.sets++;},setOrientation(){this.sets++;}}:
    Object.fromEntries(['position','forward','up'].flatMap(k=>axes.map(a=>[k+a,p()])));
  const context={currentTime:0,destination:mk('destination'),listener,
    createBiquadFilter:()=>mk('filter',{frequency:p(),Q:p(),gain:p()}),
    createGain:()=>mk('gain',{gain:p()}),
    createPanner:()=>{
      const pan=legacy?mk('pan',{setPosition(x,y,z){this.pos=[x,y,z];}}):mk('pan',{positionX:p(),positionY:p(),positionZ:p()});
      return pan;
    },
    createDynamicsCompressor:()=>mk('compressor',{threshold:p(),knee:p(),ratio:p(),attack:p(),release:p()}),
    createMediaElementSource:()=>{state.sourceCount++;return mk('source');}};
  return {state,context,listener};
}
const v=(x,y,z)=>new Vector3(x,y,z),camera={quaternion:new Quaternion()},direction=v(0,0,1);
const e=(x,y,z,acousticGroup)=>({position:v(x,y,z),direction,acousticGroup});
const graph=s=>{
  const pans=s.nodes.filter(n=>n.type==='pan'), master=s.nodes.find(n=>n.children.some(o=>o.type==='destination'));
  const rows=pans.map(p=>({pan:p,trim:s.nodes.find(n=>n.children.includes(p))}));
  return {rows,master};
};
function test150(){
 const {state,context}=fakeAudio(),em=[];
 for(let i=0;i<15;i++)for(let j=0;j<10;j++)em.push(e(i*18+j*.40,4+(j%3)*4,(i%4)*13+j*.61,'zone-'+i));
 const bus=createSpatialRadio(context,{},em),{rows,master}=graph(state);
 const pos=b=>[b.pan.positionX.value,b.pan.positionY.value,b.pan.positionZ.value];
 const group=b=>em.find(s=>s.position.toArray().every((n,i)=>n===pos(b)[i]))?.acousticGroup;
 assert.equal(rows.length,8);
 assert.equal(state.sourceCount,1);
 const world={hasClearRay(a){state.rayCount++;return a.y<8||Math.sin(a.x*.108)>.36;}};
 let maxAudible=0,maxMix=0,maxRays=0,moves=0;
 bus.setLevel(1);
 for(let frame=0;frame<400;frame++){
   context.currentTime=frame*.125;
   const before=rows.map(b=>[b.trim.gain.get(context.currentTime),pos(b)]);
   state.rayCount=0;
   const listener=frame>365?v(10000,3,10000):v(frame%120<60?frame%120*4.2:(120-frame%120)*4.2,0,Math.cos(frame/13)*42+15);
   const level=bus.update(frame*125,listener,camera,world);
   assert(level>=0&&level<=1);
   const independentlyExpectedCap=Math.min(1,level*1.08);
   const scheduled=rows.filter(r=>r.trim.gain.env?.target>0);
   assert.equal(new Set(scheduled.map(group)).size,scheduled.length,'only one steady voice per group');
   assert(scheduled.length<=4);
   const goalSum=scheduled.reduce((s,r)=>s+r.trim.gain.env.target,0);
   assert(goalSum<=independentlyExpectedCap+1e-10);
   for(let j=0;j<rows.length;j++){
     const [old,beforePos]=before[j],afterPos=pos(rows[j]);if(afterPos.some((n,i)=>n!==beforePos[i])){
       moves++;assert(old<=.0030001,'panner jumped before old slot faded');
     }
   }
   for(const offset of [0,.03,.08,.126]){
     const t=context.currentTime+offset;
     const mix=rows.reduce((s,r)=>s+r.trim.gain.get(t),0);
     assert(mix<=1+1e-10,'steady or crossfade exceeded gain budget');
     assert(master.gain.get(t)*mix<=OUTPUT_CAP+1e-10);
     maxMix=Math.max(maxMix,mix);
   }
   assert(state.rayCount<=16);
   maxRays=Math.max(maxRays,state.rayCount);maxAudible=Math.max(maxAudible,scheduled.length);
   if(frame===1)assert.equal(bus.update(frame*125+30,listener,camera,world),undefined);
 }
 assert(rows.every(r=>r.trim.gain.get(context.currentTime)<.00002),'far away should fully fade');
 assert(moves>8&&maxRays>5&&maxAudible===4);
 return {emitters:em.length,simulatedTicks:400,livePanners:rows.length,maxAudible,maxRays,maxMix:+maxMix.toFixed(4),mutedPannerReassignments:moves};
}
function testWallBalanceAndLegacy(){
 const {context,state,listener}=fakeAudio(true),near=e(0,1,0,'cluster'),alternative=e(1,1,14,'cluster');
 const bus=createSpatialRadio(context,{},[near,alternative]),g=graph(state);
 // The near emitter sits behind a wall, but an unobstructed member of the same
 // group must have a chance to win; distance alone is not a grouping criterion.
 let strength=bus.update(0,v(0,1,20),camera,{hasClearRay:a=>a.z>2},true);
 assert(strength>.88);
 assert(g.rows.some(r=>r.pan.pos?.[2]===14&&r.trim.gain.env?.target>.88));
 assert(g.rows.every(r=>r.pan.pos?.[2]!==0||!r.trim.gain.env?.target));
 assert.equal(listener.sets,2);
 assert.equal(estimateSpeaker(0,1,false).gain,1);
 const nearResp=estimateSpeaker(15,1,false),farResp=estimateSpeaker(55,1,false),wallResp=estimateSpeaker(15,1,true);
 assert(nearResp.gain>farResp.gain&&farResp.gain>wallResp.gain);
 assert(nearResp.lowpass>farResp.lowpass&&wallResp.lowpass<nearResp.lowpass);
}
function testDenseOneZone(){
 const {context,state}=fakeAudio(),emitters=Array.from({length:150},(_,i)=>e(4+Math.floor(i/15)*.19,3,i%15*.25,'one'));
 const bus=createSpatialRadio(context,{},emitters),{rows}=graph(state);
 const r=bus.update(0,v(4.5,2,5),camera,{hasClearRay:()=>true});
 assert(r>.75);
 assert.equal(rows.filter(b=>b.trim.gain.env?.target>.01).length,1);
}
const proof=test150();testWallBalanceAndLegacy();testDenseOneZone();
console.log(JSON.stringify({pass:true,...proof,checks:['listener throttling','source connected once','zone keeps one representative','blocked nearest yields to clear same-zone alternative','distance and walls reduce level/highs','legacy Panner and AudioListener methods','finite fade tails','mix cap is enforced between ticks']},null,2));
