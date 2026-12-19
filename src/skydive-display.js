import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import propBytes from 'virtual:skydive-display';

function polish(m){
  if(!m?.isMeshStandardMaterial||!m.name.startsWith('Emerald'))return;
  // The GLB supplies the pigment. This narrow reflection moves with the turn.
  m.emissiveMap=m.map;m.emissive.setRGB(.18,.63,.34);
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float glint=exp(-10.*abs(reflected.x-.26*reflected.y+.13));
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      outgoingLight+=vec3(.42,1.,.66)*(.71*glint+.25*rim);
      #include <opaque_fragment>`);
  };
}
export async function loadSkydiveDisplay(){
  if(!propBytes)return null;
  try{
    const bytes=await new Response(new Blob([propBytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const {scene:model}=await new GLTFLoader().parseAsync(bytes,'');
    const box=new T.Box3().setFromObject(model);
    const size=box.getSize(new T.Vector3());
    if(box.isEmpty()||!Number.isFinite(size.length())||size.length()<1e-5)throw Error('empty display asset');
    const root=new T.Group(),holder=new T.Group();
    // Exported black handle is the attachment anchor; overall mesh bounds
    // include the decoration that extends past the avatar's palm.
    const gripPart=model.getObjectByName('PR_Emerald_Grip_LOD0');
    if(!gripPart)throw Error('Missing display grip anchor');
    const palmAnchor=new T.Vector3(163,262,0).multiplyScalar(.36/1104);
    model.position.copy(palmAnchor).multiplyScalar(-1);
    holder.scale.setScalar(.36/Math.max(size.x,size.y,size.z));
    holder.add(model);root.add(holder);
    const ring=new T.Vector3(413,95,0).multiplyScalar(.36/1104);
    root.userData.ring=ring.sub(palmAnchor).multiplyScalar(holder.scale.x).toArray();
    const seen=new Set();
    model.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;
      for(const mat of (Array.isArray(o.material)?o.material:[o.material]))if(!seen.has(mat)){seen.add(mat);polish(mat);}
    }});
    return root;
  }catch(error){console.warn('Skydive 展示道具未载入',error);return null;}
}
export const SKYDIVE_ITEM='skydiveDisplay';
export const LOOK_TIME=3.15;
