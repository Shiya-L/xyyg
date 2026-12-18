
import * as T from 'three';
import {normalizeSkin,paintUniform} from './walker-skins.js';
export const JUMP_TIME=.66;
export const jumpHeight=(t,h=.60)=>4*h*Math.max(0,t)*Math.max(0,1-t);

const materialsByScene=new WeakMap();
export function makeWalker(scene,initialSkin='classic'){
  let currentSkin=normalizeSkin(initialSkin);
  const root=new T.Group();root.name='Blocky Steve';root.visible=false;scene.add(root);
  const skin='#b6815d',hair='#392821',shirt='#28a9b6',pants='#4b55aa',shoe='#4c5263';
  const shades=[.88,.79,1.08,.65,.76,1];
  function texture(kind,face,side,style){
    const cn=document.createElement('canvas');cn.width=cn.height=16;
    const c=cn.getContext('2d');
    const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    const tex=(x,y,w,h,color)=>fill(x*2,y*2,w*2,h*2,color);
    function base(color,mix){
      fill(0,0,16,16,color);
      for(let y=0;y<8;y++)for(let x=0;x<8;x++){
        const a=((x*37+y*59+face*23+x*y*11)%17)-8;
        tex(x,y,1,1,a>0?'rgba(255,255,255,'+(a*mix)+')':'rgba(0,0,0,'+(-a*mix)+')');
      }
    }
    if(kind==='head'){
      base(skin,.008);
      if(face===2||face===4)base(hair,.010);
      else if(face!==3){
        tex(0,0,8,face===5?2:3,hair);
        if(face!==5){tex(0,2,2,3,hair);tex(6,2,2,3,'#4b3328');}
        else{
          tex(0,2,1,2,hair);tex(7,2,1,2,hair);
          tex(1,3,2,1,'#654333');tex(5,3,2,1,'#654333');
          tex(1,4,2,1,'#f2eedf');tex(5,4,2,1,'#f2eedf');
          tex(2,4,1,1,'#4b4394');tex(5,4,1,1,'#4b4394');
          tex(3,5,2,1,'#955b43');tex(2,6,4,1,'#6b4333');
          tex(3,6,2,1,'#a96750');tex(2,7,4,1,'#6b4333');
        }
      }
    }else if(style!=='classic'){
      paintUniform(fill,base,kind,face,side,style,skin);
    }else if(kind==='body'){
      base(shirt,.009);
      tex(0,7,8,1,'#157d8c');
      if(face===5){tex(2,0,4,1,'#1b7b87');tex(3,0,2,1,skin);tex(0,2,1,5,'#228e9d');}
    }else if(kind==='arm'){
      base(skin,.008);
      if(face!==3){tex(0,0,8,2,shirt);tex(0,2,8,1,'#1b8d9a');}
      tex(0,7,8,1,'#a56e50');
    }else{
      base(pants,.009);
      if(kind!=='thigh'){tex(0,6,8,2,shoe);tex(0,7,8,1,'#3a4351');}
      if(face===5){tex(1,2,1,3,'#515db5');if(kind!=='thigh')tex(1,6,4,1,'#677080');}
      if(face===3&&kind!=='thigh')base('#353d4b',.007);
    }
    const t=new T.CanvasTexture(cn);t.colorSpace=T.SRGBColorSpace;
    t.magFilter=T.NearestFilter;t.minFilter=T.NearestMipmapNearestFilter;
    return new T.MeshBasicMaterial({map:t,color:new T.Color().setScalar(shades[face])});
  }
  let families=materialsByScene.get(scene);
  if(!families){families={};materialsByScene.set(scene,families)}
  const clothes=[];
  function material(kind,side,style){
    if(kind==='head')style='classic';
    const key=style+'/'+kind+'/'+(style==='winter'?side:0);
    return families[key]??=(shades.map((_,i)=>texture(kind,i,side,style)));
  }
  function setSkin(value){
    const style=normalizeSkin(value);
    if(currentSkin===style)return;
    currentSkin=style;
    for(const {box,kind,side} of clothes)box.material=material(kind,side,style);
  }
  function piece(kind,group,x,y,z,w,h,d,side=0){
    const box=new T.Mesh(new T.BoxGeometry(w,h,d),material(kind,side,currentSkin));
    if(kind!=='head')clothes.push({box,kind,side});
    box.position.set(x,y,z);group.add(box);return box;
  }
  function joint(x,y,z){const g=new T.Group();g.position.set(x,y,z);root.add(g);return g;}
  piece('head',root,0,1.436,0,.422,.422,.422);
  piece('body',root,0,.931,0,.422,.61,.219);
  const arms=[],legs=[],standingLegs=[],sittingLegs=[];
  for(const sign of [-1,1]){
    const arm=joint(sign*.324,1.218,0),leg=joint(sign*.107,.628,0);
    piece('arm',arm,0,-.287,0,.213,.61,.220,sign);
    standingLegs.push(piece('leg',leg,0,-.311,0,.205,.621,.220,sign));
    const bent=new T.Group();leg.add(bent);
    piece('thigh',bent,0,-.150,0,.205,.304,.220,sign);
    const shin=new T.Group();shin.position.set(0,-.299,0);shin.rotation.x=Math.PI/2;bent.add(shin);
    piece('shin',shin,0,-.150,0,.205,.315,.220,sign);bent.visible=false;
    sittingLegs.push(bent);arms.push(arm);legs.push(leg);
  }
  function bend(sitting){
    for(let i=0;i<2;i++){standingLegs[i].visible=!sitting;sittingLegs[i].visible=sitting}
  }
  return {root,setSkin,hugPose(w,spread){
    // Campus front is -Z. Lift the upper arms forward, then close the embrace.
    for(let i=0;i<2;i++){
      const a=arms[i].rotation,sign=i===0?-1:1;
      a.x+=(1.32-a.x)*w;a.y+=(sign*(.40-.58*spread)-a.y)*w;a.z+=(sign*.18-a.z)*w;
    }
  },sitPose(){
    bend(true);root.rotation.x=0;root.scale.set(1,1,1);
    for(let i=0;i<2;i++){
      arms[i].rotation.set(-.35,0,0);
      legs[i].rotation.set(-Math.PI/2,0,0);
    }
  },crouchPose(phase,gain){
    bend(false);root.rotation.x=.22;root.scale.set(1.04,.58,1.04);
    const swing=Math.sin(phase)*gain*.65;
    for(let i=0;i<2;i++){
      const side=i===0?-1:1;
      arms[i].rotation.set(side*swing-.25,0,0);
      legs[i].rotation.set(-side*swing,0,0);
    }
  },dispose(){root.removeFromParent();root.traverse(part=>part.geometry?.dispose())},pose(phase,gain,jump=-1){
    bend(false);root.rotation.x=0;root.scale.set(1,1,1);
    const swing=Math.sin(phase)*gain*1.20;
    const air=jump>=0?Math.sin(Math.PI*jump):0;
    for(let i=0;i<2;i++){
      const side=i===0?-1:1;
      arms[i].rotation.set(side*swing*(1-air)-air*.82,0,side*air*.22);
      legs[i].rotation.set(-side*swing*(1-air)+side*air*.38,0,0);
    }
  },flyPose(phase,motion){
    const {lean,arms:armPitch,legs:legPitch}=creativeFlightPose(phase,motion);
    bend(false);root.rotation.x=lean;root.scale.set(1,1,1);
    for(let i=0;i<2;i++){
      const side=i===0?-1:1;
      arms[i].rotation.set(armPitch[i],0,side*(.05+.07*motion));
      legs[i].rotation.set(legPitch[i],0,side*.026);
    }
  }};
}

// Creative flight keeps the player mostly upright, unlike an elytra glide.
export function creativeFlightPose(phase,motion){
  const mix=Math.max(0,Math.min(1,motion));
  const pulse=Math.sin(phase)*(.020+.105*mix);
  const legs=Math.sin(phase+.48)*(.028+.136*mix);
  return {lean:.055*mix,arms:[-.16-.08*mix+pulse,-.13-.08*mix-pulse],
    legs:[.10+legs,-.08-legs]};
}
export function cameraDistance(clear,x,z,sin,cos,goal){
  let open=0;
  for(let d=.12;d<=goal;d+=.12){
    if(!clear(x+d*sin,z+d*cos))return open;
    open=d;
  }
  return goal;
}
