/* Visual-only pose sampler. Read the existing .76 s consume phase; never start,
 * end, deduct or replenish anything here. All XYZ are camera-local metres
 * (+X screen right, +Y up, -Z forward); angles are Euler XYZ radians.
 * Vehicle/world/camera, normal actor animations and non-food items stay outside.
 */
const ZERO=Object.freeze([0,0,0,0,0,0,0,0,0]);
const NO_CUES=Object.freeze([]);
const BITE_CUES=Object.freeze([.253,.408,.564]);
const SIP_CUES=Object.freeze([.522,.597]);
// [phase, hand offset, wrist rotation, independent item rotation].
const EAT=[
 [0,ZERO],
 [.12,[-.054,.055,.040,-.05,.015,-.057,.075,-.047,-.012]],
 [.208,[-.150,.163,.091,-.074,.077,-.123,.239,-.059,.021]],
 [.253,[-.176,.192,.110,-.057,.124,-.145,.362,-.077,.039]],
 [.302,[-.152,.164,.091,-.071,.079,-.121,.232,-.054,.015]],
 [.365,[-.155,.171,.096,-.050,.106,-.137,.268,-.061,.025]],
 [.408,[-.177,.191,.113,-.055,.137,-.142,.367,-.082,.041]],
 [.466,[-.146,.161,.090,-.068,.078,-.116,.218,-.055,.013]],
 [.522,[-.151,.169,.095,-.059,.097,-.126,.262,-.068,.023]],
 [.564,[-.168,.185,.107,-.045,.131,-.142,.333,-.073,.032]],
 [.617,[-.142,.153,.084,-.056,.090,-.104,.227,-.048,.020]],
 [.78,[-.061,.067,.041,-.028,.035,-.057,.090,-.018,.008]],
 [.931,ZERO],
 [1,ZERO]
];
const DRINK=[
 [0,ZERO],
 [.135,[-.044,.046,.032,-.022,.026,-.045,.026,.009,.015]],
 [.266,[-.104,.127,.069,-.035,.068,-.088,.175,.020,.035]],
 [.390,[-.153,.172,.099,-.028,.091,-.105,.558,.029,.066]],
 [.515,[-.165,.177,.110,-.010,.103,-.110,.904,.024,.081]],
 [.613,[-.164,.175,.109,-.015,.092,-.105,.886,.034,.076]],
 [.714,[-.132,.137,.081,-.021,.072,-.088,.534,.022,.049]],
 [.816,[-.069,.063,.046,-.018,.038,-.055,.180,.014,.020]],
 [.961,ZERO],
 [1,ZERO]
];
// Reduced motion uses one steady bringing-to-mouth gesture and no loose FX.
// The animation remains recognizable and distinct without rapid pulses.
const QUIET_EAT=[
 [0,ZERO],[.27,[-.096,.119,.056,-.018,.042,-.040,.14,-.025,.02]],
 [.55,[-.1,.124,.059,-.012,.046,-.045,.18,-.025,.023]],[.925,ZERO],[1,ZERO]
];
const QUIET_DRINK=[
 [0,ZERO],[.3,[-.087,.109,.052,-.012,.034,-.047,.21,.01,.02]],
 [.55,[-.121,.135,.070,-.012,.041,-.063,.625,.014,.043]],
 [.74,[-.072,.075,.033,-.01,.023,-.035,.26,.009,.031]],[.946,ZERO],[1,ZERO]
];
function write(out,a,b,k){
 const {offset,rotation,itemRotation}=out;
 for(let i=0;i<3;i++){
   offset[i]=a[i]+(b[i]-a[i])*k;
   rotation[i]=a[i+3]+(b[i+3]-a[i+3])*k;
   itemRotation[i]=a[i+6]+(b[i+6]-a[i+6])*k;
 }
 return out;
}
export function sampleConsumePose(form,phase,reduced=false,out={offset:[0,0,0],rotation:[0,0,0],itemRotation:[0,0,0]}){
 if(!Number.isFinite(phase)||phase<=0||phase>=1||(form!=='drink'&&form!=='snack'))return write(out,ZERO,ZERO,0);
 const curve=form==='drink'?(reduced?QUIET_DRINK:DRINK):(reduced?QUIET_EAT:EAT);
 let i=1;while(i<curve.length-1&&phase>curve[i][0])i++;
 const [p,a]=curve[i-1], [q,b]=curve[i];
 const u=(phase-p)/(q-p);
 return write(out,a,b,u*u*(3-2*u)); // zero tangent at the tiny contacts and depressions
}
export function consumeCuePhases(form){
 return form==='snack'?BITE_CUES:form==='drink'?SIP_CUES:NO_CUES;
}
// Deliberately muted actual food colours. These are crumbs, never packaging or
// oversized pink 'hit' particles. Wet/soft foods leave very few fragments.
const BITES=Object.freeze({
 snack:[0xd7aa68,0xb98854,2], chips:[0xe3bf72,0xc49948,2],
 cookie:[0xb59066,0x7b5335,2], candy:[0xeacfac,0xcfa789,1],
 burger:[0xd0a168,0xb88152,2], sandwich:[0xd6b381,0xc49f63,2],
 onigiri:[0xe5dcc0,0xc9bc98,1], bread:[0xd5ae73,0xbc8a53,2],
 noodles:[0xe3c78c,0xc3a674,1], sausage:[0xcda67c,0xaa7c5e,1],
 egg:[0xdeca9c,0xbfa66b,1], corn:[0xdfc066,0xb8954b,2]
});
const DRINKS=Object.freeze({
 drink:0xb1dbe8, water:0xcde8ef, milk:0xf2eee1, yogurt:0xeee9d6,
 juice:0xe9bc73, tea:0xc5d6a0
});
const POOL=8;
function hash(kind){
 let h=2166136261;
 for(let i=0;i<kind.length;i++)h=Math.imul(h^kind.charCodeAt(i),16777619);
 return h>>>0;
}
function impulse(h,k){
 let s=(h+Math.imul(k+1,1103515245))>>>0;
 s=Math.imul(s^(s>>>16),0x45d9f3b);
 return ((s^(s>>>16))>>>0)/4294967296;
}
/**
 * Permanent overlay/root parent oriented like the camera. The particle origin
 * is a model's bite point/lip expressed in that parent's local coordinates.
 * Feed draw phase every frame (0 resets). Regressing phase, item change,
 * cancellation, reduced-motion or missing origin immediately clear the effect.
 * Release resources with .dispose() only when tearing down this viewmodel.
 */
export function createConsumeParticles({THREE:T,parent,duration=.76}){
 if(!T?.InstancedMesh||!parent?.add)throw new TypeError('consume effect needs Three.js and an overlay parent');
 const seconds=Number.isFinite(duration)&&duration>0?duration:.76;
 const group=new T.Group();group.name='食品消费 · 限量视觉粒子';group.visible=false;
 const crumbsGeometry=new T.IcosahedronGeometry(1,0);
 const dropsGeometry=new T.IcosahedronGeometry(1,1);
 // Irregular crumbs and elongated drops intentionally do not share a model.
 crumbsGeometry.scale(1,.70,.61);
 dropsGeometry.scale(.52,1,.54);
 const cm=new T.MeshStandardMaterial({color:0xffffff,roughness:.86,fog:false});
 const dm=new T.MeshStandardMaterial({color:0xffffff,roughness:.21,metalness:.08,fog:false,
                                     transparent:true,opacity:.82,depthWrite:false});
 const crumbs=new T.InstancedMesh(crumbsGeometry,cm,POOL);
 const drops=new T.InstancedMesh(dropsGeometry,dm,POOL);
 for(const m of [crumbs,drops]){
  m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(m);
 }
 crumbs.name='食品 · 少量实体碎屑';drops.name='饮料 · 短寿命小液滴';
 parent.add(group);
 const p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),e=new T.Euler(),
       matrix=new T.Matrix4(),color=new T.Color();
 const origins=Array.from({length:3},()=>({x:0,y:0,z:0,valid:false}));
 let priorForm='',priorKind='',priorPhase=0,seed=0,disposed=false;
 function clear(){
  for(const k of origins)k.valid=false;
  crumbs.count=0;drops.count=0;group.visible=false;priorPhase=0;
 }
 function reset(){
  clear();priorForm='';priorKind='';
 }
 function update(form,kind,phase,origin,reduced=false){
  if(disposed)return 0;
  const isDrink=form==='drink',isSolid=form==='snack';
  const safe=typeof kind==='string'&&(isDrink?Object.hasOwn(DRINKS,kind):isSolid&&Object.hasOwn(BITES,kind));
  const ox=origin?.x??origin?.[0],oy=origin?.y??origin?.[1],oz=origin?.z??origin?.[2];
  if(reduced||!safe||!Number.isFinite(phase)||phase<=0||phase>=1||
     !Number.isFinite(ox)||!Number.isFinite(oy)||!Number.isFinite(oz)){
    reset();return 0;
  }
  if(form!==priorForm||kind!==priorKind||phase+1e-5<priorPhase){
    reset();priorForm=form;priorKind=kind;seed=hash(kind);
  }
  priorPhase=phase;
  const cues=isDrink?SIP_CUES:BITE_CUES;
  const node=isDrink?drops:crumbs,other=isDrink?crumbs:drops;
  const recipe=isSolid?BITES[kind]:null;
  let count=0;
  for(let j=0;j<cues.length;j++){
    const age=(phase-cues[j])*seconds, life=isDrink?.128:.147;
    if(age<0||age>life)continue;
    const originSlot=origins[j];
    if(!originSlot.valid){originSlot.x=ox;originSlot.y=oy;originSlot.z=oz;originSlot.valid=true;}
    const total=isDrink?(j===0?2:1):(recipe[2]===1&&j===0?0:recipe[2]);
    for(let i=0;i<total&&count<POOL;i++){
      const kid=j*13+i*5;
      const r=impulse(seed,kid), rr=impulse(seed,kid+1), rr2=impulse(seed,kid+2), rr3=impulse(seed,kid+3);
      const startX=originSlot.x+(.006+r*.010)*(i%2===0?-1:1);
      const startY=originSlot.y+(isDrink?-.012:-.006)+rr*.011;
      const startZ=originSlot.z-.008-rr3*.012;
      // Drops bead down from the rim; solids separate sideways first.
      // No cloud or crosshair-directed bursts.
      const vx=(r-.47)*(isDrink?.10:.37);
      const vy=isDrink?-.09-rr*.16:.060+rr*.20;
      const vz=isDrink?-.025-rr3*.09:-.045-rr3*.16;
      const gravity=isDrink?5.3:4.7;
      p.set(startX+vx*age,startY+vy*age-.5*gravity*age*age,startZ+vz*age);
      const fade=Math.min(1,age/.015+.16)*Math.min(1,(life-age)/.029);
      if(fade<.015)continue;
      const radius=(isDrink?.0063:.0076)*(rr2*.53+.63)*fade;
      e.set(isDrink?.12+rr*.22:rr*2.3+age*10,
            rr3*4+age*(isDrink?.4:8),
            isDrink?(r-.5)*.35:r*4-age*5);
      q.setFromEuler(e);
      s.setScalar(radius);
      if(isDrink)s.y*=1.1+age*2.8;
      matrix.compose(p,q,s);
      node.setMatrixAt(count,matrix);
      color.setHex(isDrink?DRINKS[kind]:recipe[i%2]);
      node.setColorAt(count,color);
      count++;
    }
  }
  node.count=count;other.count=0;group.visible=count>0;
  if(count){node.instanceMatrix.needsUpdate=true;node.instanceColor.needsUpdate=true;}
  return count;
 }
 function dispose(){
  if(disposed)return;
  reset();group.removeFromParent();crumbs.dispose?.();drops.dispose?.();
  crumbsGeometry.dispose();dropsGeometry.dispose();cm.dispose();dm.dispose();disposed=true;
 }
 return {group,update,reset,dispose};
}
