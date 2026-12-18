import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {registerChongxinWall} from './chongxin-wall.js';
import {retireBakedBin} from './campus-bin-replacements.js';
import {shiftAthleticsAsset} from './sport-shift.js';
import {athleticsShiftX} from './field-access.js';
// Generated meshes are in metres, not local coordinates. build.mjs embeds their
// compressed bytes in the single-file application; no server or model fetch.
import gate from '../blender/gate/gate.glb';
import main from '../blender/main/main.glb';
import teaching from '../blender/teaching/teaching.glb';
import sport from '../blender/sport/sport.glb';
import classroom from '../blender/classroom/classroom.glb';
import chongliPlinth from '../blender/campus-ref-dec15/arcade/chongli-plinth.glb';
import tanwei from '../blender/site-revisions/tanwei.glb';
import classroomGuest from 'virtual:class19-private-npc';
import guestPose from './classroom-guest-placement.json' with {type:'json'};
import classWings from '../blender/classroom-wings/classroom-wings.glb';
import exteriorWindows from '../blender/exterior-windows/exterior-windows.glb';
import fictionalPassage from '../blender/fictional-passage/fictional-court-passage.glb';
import plazaTreeWell from '../blender/campus-exterior-native/tree-surround.glb';
import plazaGinkgo from '../blender/campus-exterior-native/plaza-ginkgo.glb';
import landscapeBench from '../blender/exterior-polish/landscape-bench.glb';
import landscapeDrain from '../blender/exterior-polish/landscape-drain.glb';
const assets={landscapeBench,landscapeDrain,plazaGinkgo,plazaTreeWell,classWings,gate,main,teaching,sport,classroom,chongliPlinth,tanwei,exteriorWindows,fictionalPassage};
if(classroomGuest&&location.protocol==='file:')assets.classroomGuest=classroomGuest;
const zones={
  landscapeBench:'外观 · 条板休憩凳',landscapeDrain:'外观 · 铸铁雨水篦',
  plazaGinkgo:'广场黄叶银杏',plazaTreeWell:'广场透水树池铺装',
  exteriorWindows:'外立面 · 晴窗与檐面',fictionalPassage:'虚构公共雨棚廊',
  classWings:'崇礼、崇学一层教室',gate:'门内大屏与读报栏',main:'行政楼',teaching:'六号楼与七号楼',
  sport:'运动区设施',classroom:'十九班内景',chongliPlinth:'崇礼楼南廊石柱脚',classroomGuest:'十九班本机访客',tanwei:'探微楼东端'
};


const guestMaterials=new WeakSet();
function useGuestFill(m){
  if(!m.isMeshStandardMaterial||guestMaterials.has(m))return;
  guestMaterials.add(m);
  // COLOR_0 materials (head, hair shell, trousers) have a white base *factor*,
  // not white paint. Add soft window bounce after COLOR_0 multiplies it.
  // Nothing outside this optional student-room instance uses this shader.
  m.emissive.setHex(0);
  m.emissiveIntensity=0;
  if(/short hair mass|brushed strands/.test(m.name)){
    m.roughness=Math.max(.82,m.roughness);
    if('clearcoat' in m)m.clearcoat=0;
    if('anisotropy' in m)m.anisotropy*=.27;
    if('specularIntensity' in m)m.specularIntensity*=.68;
  }
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n'+
      'vec3 classroomWindow = normalize(mat3(viewMatrix) * vec3(-0.65, 0.67, 0.34));\n'+
      'float classroomBounce = 0.19 + 0.24 * max(dot(normal, classroomWindow), 0.0);\n'+
      'totalEmissiveRadiance += diffuseColor.rgb * classroomBounce;');
  };
  m.customProgramCacheKey=()=> 'class19-local-vertex-colour-bounce-1';
  m.needsUpdate=true;
}

const outdoorGlazing=new WeakSet();
function finishExteriorMaterial(m){
  if(!m.isMeshStandardMaterial||outdoorGlazing.has(m))return;
  outdoorGlazing.add(m);
  if(m.name.includes('反射左内深灰')){
    // This is the non-playable backing, not a second sheet of glass.
    m.transparent=false;m.opacity=1;m.depthWrite=true;m.metalness=0;m.roughness=.92;return;
  }
  if(!/实玻璃|浅灰绿玻璃/.test(m.name))return;
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      // Reflected skylight follows the existing scene's hue/intensity through dusk
      // and snow. The frame and original backing remain actual separate geometry.
      #if NUM_HEMI_LIGHTS > 0
      vec3 viewToEye=normalize(vViewPosition);
      vec3 skyRefl=inverseTransformDirection(reflect(-viewToEye,normal),viewMatrix);
      float fres=pow(1.0-clamp(abs(dot(normal,viewToEye)),0.0,1.0),3.0);
      float skyBlend=smoothstep(-.16,.5,skyRefl.y);
      float ribbons=.5+.5*sin(6.0*skyRefl.x+3.5*skyRefl.z+1.8*sin(4.0*skyRefl.y));
      vec3 surround=mix(hemisphereLights[0].groundColor*.15,hemisphereLights[0].skyColor*(.35+.13*ribbons),skyBlend);
      outgoingLight+=surround*(.14+.36*fres);
      #endif
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>'outdoor-pane-sky-v1';m.needsUpdate=true;
}
async function loadZone(id,data){
  const unpack=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
  const {scene}=await new GLTFLoader().parseAsync(await new Response(unpack).arrayBuffer(),'');
  if(!scene.getObjectByProperty('isMesh',true))throw Error('空模型');
  scene.name='实景 · '+zones[id];
  retireBakedBin(scene,id);
  if(id==='sport')shiftAthleticsAsset(scene,athleticsShiftX);
  if(id==='classroomGuest'){
    scene.position.set(...guestPose.position);
    scene.rotation.y=guestPose.rotateY;
  }
  scene.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    if(id==='exteriorWindows')finishExteriorMaterial(m);
    if(m.map)m.map.anisotropy=4;
    if(m.transparent)m.depthWrite=false;
    o.castShadow=id!=='plazaTreeWell'&&id!=='plazaGinkgo'&&id!=='classroom'&&id!=='classroomGuest'&&!m.transparent;
    o.receiveShadow=!m.isMeshBasicMaterial;
    // The classroom is shaded by two solid floors in the campus shadow map.
    // Keep the soft reflected light of the other furniture, without a dynamic lamp.
    if(id==='classroomGuest')useGuestFill(m);
    if(id==='classWings'&&!m.transparent&&m.emissive){m.emissive.copy(m.color);m.emissiveIntensity=.26;}
    if(id==='classroom'&&m.emissive&&m.emissive.getHex()===0){
      m.emissive.copy(m.color);
      m.emissiveMap=m.map;
      m.emissiveIntensity=.29;
    }
  });
  if(id==='teaching')registerChongxinWall(scene);
  return scene;
}

// The baked Class-19 mesh contains only fine collars, strips and bronze hardware
// from the OLD pair of open half-leaves. Keep the jamb, transom, classroom AO,
// desks and chalkboard; these narrow outward sweeps alone now move with our leaf.
function retireStaticLeafDetails(old){
  old?.traverse(o=>{
    if(!o.isMesh||!/^Class19_(07|14|18|19|32|33)/.test(o.name))return;
    const g=o.geometry,p=g.getAttribute('position'),idx=g.index;if(!p||!idx)return;
    const kept=[];
    for(let i=0;i<idx.count;i+=3){
      const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);
      const x=(p.getX(a)+p.getX(b)+p.getX(c))/3,y=(p.getY(a)+p.getY(b)+p.getY(c))/3,
        z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
      if(z>-93.035&&z< -92.15&&y>.15&&y<2.53&&[72.59,74.31,81.69,83.41].some(v=>Math.abs(v-x)<.22))continue;
      kept.push(a,b,c);
    }
    if(kept.length!==idx.count){o.geometry=g.clone();o.geometry.setIndex(kept)}
  });
}
export async function loadCampusModels(){
  // A failed asset should not remove the other four buildings, or stop walking.
  if(!globalThis.DecompressionStream||new URLSearchParams(location.search).get('models')==='legacy')return {};
  const entries=await Promise.all(Object.entries(assets).map(async([id,bytes])=>{
    try{return [id,await loadZone(id,bytes)]}
    catch(e){console.warn(zones[id]+'：使用简化模型',e);return [id,null]}
  }));
  const models=Object.fromEntries(entries.filter(([,scene])=>scene));
  if(models.classWings)retireStaticLeafDetails(models.classroom);
  return models;
}
