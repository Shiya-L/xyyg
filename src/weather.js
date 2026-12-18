import {marketMask,MARKET} from './indoor-market.js';
// Camera-relative world-space precipitation. A single draw call per weather type,
// no fetch or network state. The shader wraps a deterministic volume instead of
// spawning thousands of objects; the cells stay put as the camera moves.
import * as T from 'three';
import {mainRoofHeight,redRoofHeight} from './main-roof.js';

const GRID={x:-304,z:-288,w:640,d:328};
const within=(x,z,r)=>x>=r.x0&&x<=r.x1&&z>=r.z0&&z<=r.z1;
export function roofField(world,modeled=false){
  const spans=world.plans.filter(p=>p.kind==='building'||p.kind==='red')
    .map(p=>({x0:p.x-p.w/2-.22,x1:p.x+p.w/2+.22,z0:p.z-p.d/2-.22,z1:p.z+p.d/2+.22,h:p.kind==='red'?20.8:20.25}));
  spans.push({...marketMask,h:MARKET.base+MARKET.roof});
  for(const room of world.seatRooms)spans.push({...room,h:4.02});
  // Include the modeled overhang of the teaching galleries above the walkable
  // entrances. Exact main/red roof profiles take precedence over fallback boxes.
  const precise=(x,z)=>mainRoofHeight(x,z,modeled)??redRoofHeight(x,z);
  function at(x,z){
    const top=precise(x,z);if(top!==null)return top;
    let h=0;
    for(const p of spans)if(within(x,z,p))h=Math.max(h,p.h);
    return h;
  }
  const {x,z,w,d}=GRID,data=new Uint8Array(w*d);
  const save=(i,v)=>{data[i]=Math.max(data[i],Math.min(255,Math.ceil(v*4)))};
  for(const p of spans)for(let j=Math.max(0,Math.ceil(p.z0-z-.5));j<=Math.min(d-1,Math.floor(p.z1-z-.5));j++){
    for(let i=Math.max(0,Math.ceil(p.x0-x-.5));i<=Math.min(w-1,Math.floor(p.x1-x-.5));i++)save(j*w+i,p.h);
  }
  for(const [x0,x1,z0,z1] of [[-46,46,-213,-187],[-141,-50,-112,-47]]){
    for(let zz=z0;zz<=z1;zz++)for(let xx=x0;xx<=x1;xx++){
      const yy=precise(xx+.5,zz+.5);if(yy!==null)data[(zz-z)*w+xx-x]=Math.ceil(yy*4);
    }
  }
  const tex=new T.DataTexture(data,w,d,T.RedFormat);
  tex.minFilter=tex.magFilter=T.NearestFilter;tex.generateMipmaps=false;tex.needsUpdate=true;
  return {at,tex};
}
const vertex=`
attribute float tip;attribute float seed;
uniform vec3 uAnchor;uniform float uT,uSpan,uPx,uHeight,uFade;
uniform sampler2D uRoof;varying float strength;
void main(){
  float s=uSpan;
  float snow=0.;
  #ifdef SNOW
    snow=1.;
  #endif
  vec3 extent=vec3(s,s*.78,s);
  vec3 shift=vec3(uT*(.63+seed*.36),-uT*(12.+seed*6.),uT*.25);
  #ifdef SNOW
    shift=vec3(uT*.41+.54*sin(seed*31.+uT*1.06),-uT*(.78+seed*.88),uT*.16+.39*cos(seed*50.+uT*.8));
  #endif
  vec3 p=uAnchor+mod(position*extent+shift-uAnchor+extent*.5,extent)-extent*.5;
  // Streaks are real segments, with distance-scaled length for aerial shots.
  p+=vec3(-.055,.57,-.025)*tip*(.7+seed*.7)*max(1.,s/68.);
  vec2 uv=(p.xz-vec2(-304.,-288.))/vec2(640.,328.);
  float roof=0.;
  if(all(greaterThanEqual(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.))))roof=texture2D(uRoof,uv).r*63.75;
  vec4 mv=viewMatrix*vec4(p,1.);
  vec3 rel=abs((p-uAnchor)/extent)*2.;
  float fringe=1.-smoothstep(.82,1.,max(rel.x,max(rel.y,rel.z)));
  strength=fringe*smoothstep(.035,.38,p.y-roof)*uFade*(.45+.55*seed);
  gl_Position=projectionMatrix*mv;
  #ifdef SNOW
    gl_PointSize=clamp((.019+.034*seed)*uHeight*projectionMatrix[1][1]/max(.15,-mv.z)*max(1.,s/62.),1.35,6.2)*uPx;
  #endif
}`;
const frag=`
varying float strength;
void main(){
  if(strength<.018)discard;
  #ifdef SNOW
    vec2 q=(gl_PointCoord-.5)*2.;
    float a=(1.-smoothstep(.12,1.,dot(q,q)))*strength;
    if(a<.018) discard;
    gl_FragColor=vec4(.93,.96,1.,a*.85);
  #else
    gl_FragColor=vec4(.72,.83,.91,strength*.53);
  #endif
  #include <colorspace_fragment>
}`;
export function createWeather(scene,world,{compact=false,reduce=false,modeled=false}={}){
  let mode='clear',roof,active=null,visible=false;
  const draw={},forward=new T.Vector3(),anchor=new T.Vector3();
  function make(kind){
    roof??=roofField(world,modeled);
    const snow=kind==='snow',n=reduce?420:compact?(snow?730:1100):(snow?1650:2400),k=snow?1:2;
    const rnd=(()=>{let x=snow?83011:14131;return ()=>((x=Math.imul(1664525,x)+1013904223>>>0)/4294967296)})();
    const p=new Float32Array(n*k*3),r=new Float32Array(n*k),tip=new Float32Array(n*k);
    for(let i=0;i<n;i++){const x=rnd(),y=rnd(),z=rnd(),f=rnd();for(let j=0;j<k;j++){const ix=i*k+j;p.set([x,y,z],ix*3);r[ix]=f;tip[ix]=j}}
    const g=new T.BufferGeometry();
    for(const [name,arr,size] of [['position',p,3],['seed',r,1],['tip',tip,1]])g.setAttribute(name,new T.BufferAttribute(arr,size));
    const u={uT:{value:0},uSpan:{value:48},uPx:{value:1},uHeight:{value:640},uAnchor:{value:anchor},uRoof:{value:roof.tex},uFade:{value:1}};
    const m=new T.ShaderMaterial({uniforms:u,defines:snow?{SNOW:1}:{},vertexShader:vertex,fragmentShader:frag,transparent:true,depthWrite:false,depthTest:true});
    const obj=snow?new T.Points(g,m):new T.LineSegments(g,m);
    obj.name='campus-weather-'+kind;obj.frustumCulled=false;obj.visible=false;obj.renderOrder=5;scene.add(obj);return obj;
  }
  return {
    get visible(){return visible},
    set(kind){
      mode=kind;if(active)active.visible=false;
      active=kind==='clear'?null:(draw[kind]??=make(kind));
      visible=!!active;
    },
    update(camera,now,dpr,height){
      if(!active){visible=false;return 'off'}
      const pos=camera.position,cover=roof.at(pos.x,pos.z);
      visible=active.visible=!(cover>0&&pos.y<cover-.12);
      if(!visible)return 'sheltered';
      const u=active.material.uniforms;
      const span=Math.max(42,Math.min(335,42+(Math.max(pos.y-8,0)*.78)));
      camera.getWorldDirection(forward);anchor.copy(pos).addScaledVector(forward,span*.24);
      u.uSpan.value=span;u.uT.value=(now*.001)%100000;u.uPx.value=dpr;u.uHeight.value=height;
      return mode;
    }
  };
}
