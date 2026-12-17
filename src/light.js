import * as T from 'three';

const times=[
  {title:'晴日',zenith:0x608abe,haze:0xe2eaf1,sky:0xd1e3fb,ground:0xe7dcd0,skyPower:1.37,color:0xfff4e4,intensity:3.01,sun:[-422,385,245],fog:0xbfd4e3,density:.00114},
  {title:'日落',zenith:0x786fac,haze:0xffb57b,sky:0xe1d9fa,ground:0xffbfa1,skyPower:1.37,color:0xffb164,intensity:3.18,sun:[-540,170,-125],fog:0xf5be99,density:.00194},
  {title:'晚自习',zenith:0x0b1435,haze:0x516386,sky:0x94b7fb,ground:0x968eaf,skyPower:.67,color:0xb7d8ff,intensity:.4,sun:[-260,350,170],fog:0x29334f,density:.00243}
];
const DEEP_NIGHT={title:'深夜熄灯',zenith:0x050814,haze:0x11192e,sky:0x3b4d78,ground:0x1c2030,skyPower:.13,color:0x6b88c4,intensity:.09,sun:[-260,350,170],fog:0x080d1a,density:.0068};
export function localTimePreset(date=new Date()){
  const h=date.getHours()+date.getMinutes()/60;
  if(h>=6&&h<17)return 0;
  if(h>=17&&h<19.5)return 1;
  return 2;
}
export function lighting(scene,renderer,world,compact){
  const sun=new T.DirectionalLight(),sky=new T.HemisphereLight();
  sun.target.position.set(0,0,-202);
  scene.add(sky,sun,sun.target);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(compact?2048:4096);
  Object.assign(sun.shadow.camera,{left:-368,right:368,top:351,bottom:-351,near:10,far:1200});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=compact?-.000085:-.000047;sun.shadow.normalBias=compact?.12:.071;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  const uniforms={topColor:{value:new T.Color()},lowColor:{value:new T.Color()},sunDir:{value:new T.Vector3()},night:{value:0}};
  const dome=new T.Mesh(new T.SphereGeometry(1620,32,24),new T.ShaderMaterial({
    side:T.BackSide,uniforms,depthWrite:false,
    vertexShader:'varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
    varying vec3 direction;
    uniform vec3 topColor,lowColor,sunDir;
    uniform float night;
    float hash(vec2 p){return fract(sin(dot(p,vec2(125.1,352.6)))*39842.53);}
    float noise(vec2 p){
      vec2 k=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(k),hash(k+vec2(1,0)),f.x),mix(hash(k+vec2(0,1)),hash(k+vec2(1,1)),f.x),f.y);
    }
    void main(){
      vec3 dir=normalize(direction);
      float h=max(dir.y,0.);
      vec3 color=mix(lowColor,topColor,pow(smoothstep(-.02,.65,h),.57));
      vec2 p=dir.xz/(h+.025)*2.4;
      float cloud=.55*noise(p)+.26*noise(2.2*p)+.13*noise(5.*p)+.06*noise(14.*p);
      color=mix(color,vec3(1.,.98,.95),smoothstep(.36,.87,cloud)*.74*smoothstep(0.,.18,h)*(1.-night));
      float d=max(dot(dir,sunDir),0.);
      color+=vec3(1.,.84,.58)*(smoothstep(.99988,.99996,d)+.38*pow(d,19.)+.35*pow(d,640.))*(1.-night);
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`
  }));
  dome.renderOrder=100;scene.add(dome);
  let activePreset=0,lastMode=0,deepNight=false;
  function applyState(state,isNight,nightAmount){
    sky.color.setHex(state.sky);sky.groundColor.setHex(state.ground);sky.intensity=state.skyPower;
    sun.color.setHex(state.color);sun.intensity=state.intensity;
    sun.position.set(...state.sun).add(sun.target.position);
    uniforms.topColor.value.setHex(state.zenith);uniforms.lowColor.value.setHex(state.haze);
    uniforms.night.value=nightAmount;uniforms.sunDir.value.set(...state.sun).normalize();
    scene.fog=new T.FogExp2(state.fog,state.density);
    scene.background=scene.fog.color;
    world.night(isNight);
    renderer.shadowMap.needsUpdate=true;
  }
  function change(mode){
    lastMode=mode;
    const auto=mode===3;
    const i=auto?localTimePreset():mode;
    activePreset=i;
    if(deepNight){
      applyState(DEEP_NIGHT,true,1);
      return DEEP_NIGHT.title;
    }
    const state=times[i];
    applyState(state,i===2,i===2?.95:0);
    return auto?'跟随本地时间 · '+state.title:state.title;
  }
  function setDeepNight(on){
    const next=!!on;
    if(deepNight===next)return false;
    deepNight=next;
    if(deepNight)applyState(DEEP_NIGHT,true,1);
    else change(lastMode);
    return true;
  }
  return {change,setDeepNight,dome,preset:()=>deepNight?2:activePreset,isDeepNight:()=>deepNight};
}
