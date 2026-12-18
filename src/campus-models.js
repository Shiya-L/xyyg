import {MODELS,MODEL_SIZES} from './asset-manifest.js';
import {loadGlb} from './gltf-loader.js';
import {registerChongxinWall} from './chongxin-wall.js';
import {retireBakedBin} from './campus-bin-replacements.js';
import {shiftAthleticsAsset} from './sport-shift.js';
import {athleticsShiftX} from './field-access.js';
export const ZONE_LABELS={
  main:'行政楼',teaching:'六号楼与七号楼',mainGate:'南正门',
  sport:'运动区设施',gate:'门内大屏与读报栏',classroom:'十九班内景',
  chongliPlinth:'崇礼楼南廊石柱脚',classWings:'崇礼、崇学一层教室',
  landscapeBench:'外观 · 条板休憩凳',landscapeDrain:'外观 · 铸铁雨水篦',
  plazaGinkgo:'广场黄叶银杏',plazaTreeWell:'广场透水树池铺装',
  exteriorWindows:'外立面 · 晴窗与檐面',fictionalPassage:'虚构公共雨棚廊',
  tanwei:'探微楼东端',
};

const MODEL_KEY_MAP={
  chongliPlinth:'chongli-plinth',
  mainGate:'main-gate',
  classWings:'class-wings',
  exteriorWindows:'exterior-windows',
  fictionalPassage:'fictional-passage',
  landscapeBench:'landscape-bench',
  landscapeDrain:'landscape-drain',
  plazaGinkgo:'plaza-ginkgo',
  plazaTreeWell:'tree-surround',
};
const modelKey=id=>MODEL_KEY_MAP[id]||id;

export function isLegacyModels(){
  return new URLSearchParams(location.search).get('models')==='legacy';
}

export function hasModelZone(id){
  return !isLegacyModels()&&!!MODELS[modelKey(id)];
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

// The baked Class-19 mesh contains only fine collars, strips and bronze hardware
// from the OLD pair of open half-leaves. Keep the jamb, transom, classroom AO,
// desks and chalkboard; these narrow outward sweeps alone now move with our leaf.
export function retireStaticLeafDetails(old){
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

async function fetchZone(id,onProgress){
  const key=modelKey(id);
  const url=MODELS[key];
  if(!url)return null;
  const {scene}=await loadGlb(url,onProgress,MODEL_SIZES[key]||0);
  if(!scene.getObjectByProperty('isMesh',true))throw Error('空模型');
  scene.name='实景 · '+(ZONE_LABELS[id]||id);
  if(!scene.userData.preTransformed){
    retireBakedBin(scene,id);
    if(id==='sport')shiftAthleticsAsset(scene,athleticsShiftX);
  }
  scene.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    if(id==='exteriorWindows')finishExteriorMaterial(m);
    if(m.map)m.map.anisotropy=4;
    if(m.transparent)m.depthWrite=false;
    o.castShadow=id!=='plazaTreeWell'&&id!=='plazaGinkgo'&&id!=='classroom'&&!m.transparent;
    o.receiveShadow=!m.isMeshBasicMaterial;
    if(id==='classWings'&&!m.transparent&&m.emissive){m.emissive.copy(m.color);m.emissiveIntensity=.26;}
    if(id==='classroom'&&m.emissive&&m.emissive.getHex()===0){
      m.emissive.copy(m.color);
      m.emissiveMap=m.map;
      m.emissiveIntensity=.29;
    }
  });
  if(id==='teaching')registerChongxinWall(scene);
  if(id==='classroom'&&hasModelZone('classWings')&&!scene.userData.staticLeafRetired)retireStaticLeafDetails(scene);
  return scene;
}

const zonePromises=new Map();
export function loadCampusZone(id,onProgress){
  if(!hasModelZone(id))return Promise.resolve(null);
  if(!zonePromises.has(id)){
    zonePromises.set(id,fetchZone(id,onProgress).catch(e=>{
      console.warn((ZONE_LABELS[id]||id)+'：加载失败',e);
      zonePromises.delete(id);
      return null;
    }));
  }
  return zonePromises.get(id);
}

export function loadPlinthModel(){
  return loadCampusZone('chongliPlinth');
}

export function loadClassroomModel(onProgress){
  return loadCampusZone('classroom',onProgress);
}
