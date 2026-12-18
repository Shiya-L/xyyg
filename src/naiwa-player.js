import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {creativeFlightPose} from './walker.js';
import localAvatarBytes from 'virtual:naiwa-local-avatar';

export async function loadNaiwa(scene){
  if(location.protocol!=='file:'||!localAvatarBytes||!globalThis.DecompressionStream)return null;
  try{
    const raw=new Blob([localAvatarBytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const {scene:model}=await new GLTFLoader().parseAsync(await new Response(raw).arrayBuffer(),'');
    return createNaiwa(scene,model);
  }catch(err){
    console.warn('奶娃角色无法载入，保留史蒂夫。',err);
    return null;
  }
}

// Rig moves only the model. Camera, player physics, seat targeting and travel
// remain the existing local walker's responsibility.
export function createNaiwa(scene,model){
  const root=new T.Group();root.name='Naiwa · Local Player';root.visible=false;
  root.add(model);
  model.rotation.y=Math.PI; // Blender -Y > glTF +Z; the campus walker faces -Z.
  root.updateMatrixWorld(true);
  const bones={},sameSpace=new T.Quaternion(),scratch=new T.Quaternion(),turn=new T.Euler();
  const seen=new WeakSet();
  let skinned=0;
  model.traverse(o=>{
    if(o.isBone){
      const basis=o.getWorldQuaternion(new T.Quaternion());
      bones[o.name]={o,rest:o.quaternion.clone(),basis,inv:basis.clone().invert()};
    }
    if(!o.isSkinnedMesh)return;
    skinned++;
    o.frustumCulled=false;
    // The campus shadow map is static between day/night switches.
    o.castShadow=false;o.receiveShadow=false;
    const mats=Array.isArray(o.material)?o.material:[o.material];
    for(const ma of mats){
      if(seen.has(ma))continue;
      seen.add(ma);ma.roughness=Math.max(.62,ma.roughness??.62);
      // Modest ambient bounce can illuminate the colour inside classrooms.
      const skin=ma.name.includes('芒果黄');
      ma.onBeforeCompile=shader=>{
        if(skin){
          // Use bind-pose coordinates, so the smooth cream marking remains
          // attached when the model is skinned. No texture or UV fetch.
          const varying='varying vec3 vNaiwaRest;\n';
          shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\n vNaiwaRest=position;');
          shader.fragmentShader=varying+shader.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            vec3 naiwap=vNaiwaRest*(280.0/0.8290009745883574);
            float nh=735.5-naiwap.y;
            float nd=-naiwap.z;
            float nx=abs(naiwap.x);
            float front=mix(-74.3,-109.5,smoothstep(324.0,385.0,nh));
            front=mix(front,-133.6,smoothstep(381.0,456.0,nh));
            front=mix(front,-127.0,smoothstep(480.0,516.0,nh));
            float rear=mix(100.0,117.6,smoothstep(323.0,461.0,nh));
            float dc=(front+rear)*0.5;
            float c=clamp((dc-nd)/((rear-front)*0.5),0.0,1.0);
            float upper=336.9+137.0*pow(1.0-c,1.23);
            float lower=505.2-43.0*pow(1.0-c,1.76);
            float nw=mix(94.5,120.0,smoothstep(331.0,463.0,nh));
            float belly=smoothstep(-3.0,3.0,nh-upper)*(1.0-smoothstep(-4.25,4.25,nh-lower))
               *smoothstep(19.0,29.0,-nd)*smoothstep(323.0,333.0,nh)*(1.0-smoothstep(510.0,520.0,nh))
               *(1.0-smoothstep(nw-3.0,nw+1.5,nx));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.847,0.780,0.635),belly);
          `);
        }
        shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.135;');
      };
      ma.customProgramCacheKey=()=> skin?'naiwa-continuous-belly-v2':'naiwa-vertex-bounce-v2';
    }
  });
  const sides=['L','R'];
  const required=['Hips','Spine','Head',...sides.flatMap(s=>['UpperArm','LowerArm','Hand','Thigh','Shin','Foot'].map(n=>n+'_'+s))];
  if(!skinned||!required.every(n=>bones[n]))throw Error('奶娃网格或骨骼不完整');
  scene.add(root);
  const sin=Math.sin,PI=Math.PI;
  function rot(name,x=0,y=0,z=0){
    const p=bones[name];
    sameSpace.setFromEuler(turn.set(x,y,z,'XYZ'));
    scratch.copy(p.inv).multiply(sameSpace).multiply(p.basis);
    p.o.quaternion.copy(p.rest).multiply(scratch);
  }
  function chain(s,arm,elbow,spread,thigh,knee,ankle=0){
    rot('UpperArm_'+s,arm,0,spread);rot('LowerArm_'+s,elbow);rot('Hand_'+s,-elbow*.21);
    rot('Thigh_'+s,thigh);rot('Shin_'+s,knee);rot('Foot_'+s,ankle);
  }
  let action='idle';
  return {root,get action(){return action},boneCount:required.length,meshCount:skinned,
    pose(phase,gain,jump=-1,sprinting=false){
      root.rotation.x=0;
      const a=jump>=0?sin(PI*jump):0;
      action=jump>=0?'jump':gain>.095?(sprinting?'run':'walk'):'idle';
      const swing=sin(phase)*gain*(sprinting?1:.71);
      model.position.y=-Math.min(.053,Math.abs(swing)*.084)*(1-a);
      rot('Hips',-.026*gain,0,0);rot('Spine',-.058*gain,0,-swing*.073);rot('Head',.049*gain-a*.035,0,swing*.039);
      for(let i=0;i<2;i++){
        const sign=i===0?-1:1,s=sides[i],t=sign*swing;
        const bend=Math.max(0,-t)*.57;
        chain(s,t*.69*(1-a)+a*.42,(.07+bend*.42)*(1-a)+a*.34,sign*(.021+a*.107),
              -t*.79*(1-a)+(i===0?.46:.24)*a,bend*(1-a)-.30*a,t*.34*(1-a)+a*.041);
      }
    },
    sitPose(){
      action='sit';
      model.position.y=.047;
      root.rotation.x=0;rot('Hips');rot('Spine',-.044);rot('Head',.037);
      for(let i=0;i<2;i++)chain(sides[i],.47,.41,(i===0?-1:1)*.105,1.38,-1.47,.075);
    },
    flyPose(phase,motion){
      action='fly';model.position.y=0;
      const f=creativeFlightPose(phase,motion);
      root.rotation.x=f.lean;
      rot('Hips');rot('Spine',.018*motion);rot('Head',-.061*motion);
      for(let i=0;i<2;i++){
        chain(sides[i],-f.arms[i]*.77,.09,(i===0?-1:1)*(.071+.06*motion),f.legs[i]*.72,-.12-.081*motion,.025);
      }
    }
  };
}
