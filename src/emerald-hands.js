import * as T from 'three';
const V=(...xyz)=>new T.Vector3(...xyz);
const ramp=T.MathUtils.smoothstep;

// Keep the authored vertices, UVs and materials. Read bind space once so
// walking or sitting in the world cannot also rotate the view model.
function avatarArm(root,side){
  const part=new T.Group();
  const names=new Set(['UpperArm','Forearm','UpperArm_','LowerArm_','Hand_'].map(n=>n+side));
  root.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    const bones=o.skeleton.bones.map(b=>names.has(b.name));
    const g=o.geometry,{skinIndex,skinWeight,position}=g.attributes;
    if(!bones.includes(true)||!skinWeight)return;
    // Naiwa's torso and arm share a continuous skin. A thin strip of
    // the belly also carries forearm weights near the hand.
    const nai=o.skeleton.bones.some(b=>b.name==='Hand_R');
    const keep=new Uint8Array(position.count),point=V();
    for(let i=0;i<position.count;i++){
      let w=0;
      for(let j=0;j<4;j++)if(bones[skinIndex.getComponent(i,j)])w+=skinWeight.getComponent(i,j);
      if(w<=.38)continue;
      if(nai){
        point.fromBufferAttribute(position,i).applyMatrix4(o.bindMatrix);
        if(point.y<.749 && Math.abs(point.x)<.334+.195*(point.y-.55))continue;
      }
      keep[i]=1;
    }
    const index=[],remap=new Map(),ids=[];
    const at=i=>g.index?g.index.getX(i):i;
    for(let i=0;i<(g.index?.count??position.count);i+=3){
      const a=at(i),b=at(i+1),c=at(i+2);
      if(!keep[a]||!keep[b]||!keep[c])continue;
      for(const v of [a,b,c]){
        if(!remap.has(v)){remap.set(v,ids.length);ids.push(v);}
        index.push(remap.get(v));
      }
    }
    if(!index.length)return;
    const geo=new T.BufferGeometry();
    for(const name of ['position','normal','color','uv','uv1']){
      const attr=g.getAttribute(name);if(!attr)continue;
      const dst=new T.BufferAttribute(new Float32Array(ids.length*attr.itemSize),attr.itemSize);
      ids.forEach((id,i)=>{for(let j=0;j<attr.itemSize;j++)dst.setComponent(i,j,attr.getComponent(id,j));});
      geo.setAttribute(name,dst);
    }
    geo.setIndex(index);geo.applyMatrix4(o.bindMatrix);
    part.add(new T.Mesh(geo,o.material));
  });
  return part;
}

export function emeraldHands(scene,native,avatars){
  const rig=new T.Group(),pivot=new T.Group(),sets={};
  scene.add(rig);rig.add(pivot);rig.visible=false;
  rig.position.z=-.665;rig.scale.setScalar(.665*2*Math.tan(55*Math.PI/360));
  function makeArm(name,sign){
    const arm=new T.Group(),steve=name==='steve',tafi=name==='tafi';
    const mesh=steve?native.root.clone(true):avatarArm(avatars[name].root,sign>0?'R':'L');
    const palm=steve?V(0,0,-.546):tafi?V(-sign*.357,.520,0):V(sign*.41,.549,.083);
    const elbow=steve?V():tafi?V(-sign*.25,.69,0):V(sign*.406,.878,-.027);
    mesh.position.copy(palm).negate();
    if(steve){
      mesh.scale.set(sign,1,1.38);
      mesh.position.z*=mesh.scale.z;
    }
    arm.add(mesh);rig.add(arm);
    return {arm,axis:elbow.sub(palm).normalize(),scale:steve?.695:tafi?1.45:.91,depth:steve?.077:tafi?.023:.049};
  }
  for(const name of ['steve','tafi','naiwa'])if(name==='steve'||avatars[name]){
    sets[name]=[makeArm(name,1),makeArm(name,-1)];
  }
  function registerAvatar(name,av){
    if(!av||sets[name])return;
    avatars[name]=av;
    sets[name]=[makeArm(name,1),makeArm(name,-1)];
    for(const {arm} of sets[name])arm.visible=false;
  }

  function pose(object,aspect,inspection,draw,reduced,character,attack){
    if(object.parent!==pivot){pivot.clear();pivot.add(object);object.position.set(0,0,0);}
    const pair=sets[character]||sets.steve;
    for(const set of Object.values(sets))for(const {arm} of set)arm.visible=pair===set;
    const k=Math.min(1,aspect/1.31),slide=reduced?0:1-ramp(draw,0,1);
    const path=Math.min(inspection,1-inspection),show=ramp(path,0,.31);
    const turn=ramp(path,.035,.295);
    const {wind,sweep,reach}=attack;
    const gain=reduced?.32:1;
    const x=.215+.055*show+.056*slide+gain*(.077*wind-.427*sweep);
    const y=-.254+.200*show-.414*slide/k+gain*(.092*wind+.109*reach-.052*sweep);
    const [right,left]=pair;
    right.arm.position.set(x*k,-.23+(y+.23)*k,-.10*reach*gain);
    left.arm.position.set(k*(-.31-.17*show-.08*reach),-.322-.36*show-.21*slide-.073*reach,0);
    right.arm.scale.setScalar(right.scale*k);
    left.arm.scale.setScalar(left.scale*k);
    // Keep the full length of the sleeves in narrow portrait views.
    const length=character==='steve'?'z':'y';
    for(const part of pair)part.arm.scale[length]=part.scale;
    function aimArm(part,azimuth,pitch){
      // Align the long axis without the twist ambiguity of a nearly 180 degree rotation.
      const axis=part.axis;
      const twist=Math.atan2(axis.x,axis.y);
      part.arm.rotation.set(pitch-Math.atan2(axis.z,Math.hypot(axis.x,axis.y)),0,azimuth,'ZXY');
      part.arm.rotateZ(twist);
    }
    aimArm(right,.68-.28*show+.18*sweep*gain,Math.PI-.06-.22*reach*gain);
    aimArm(left,-.80,Math.PI-.16);
    // Roll the face outward while the tip arcs above the hand. The base
    // of the grip stays on the palm side, including the edge-on frame.
    const angle=3.23+4.09*turn-.17*slide+gain*(-.32*wind+1.68*sweep);
    const tilt=-.17-2.79*ramp(turn,.27,.82)-.095*show*Math.sin(path*Math.PI*4);
    pivot.position.copy(right.arm.position);
    pivot.position.x-=(.009+.017*show)*k;
    pivot.position.y+=(.005+.007*show)*k;
    pivot.position.z+=k*(right.depth+.006+.055*Math.abs(Math.sin(tilt)));
    pivot.rotation.set(tilt,0,angle,'ZXY');
    pivot.scale.setScalar(k*(1.31+.27*show));
  }
  return {rig,pose,registerAvatar};
}
