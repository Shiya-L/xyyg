import {poseAvatarConsumable,poseFallbackConsumable} from './consume-world-pose.js';
import {campusTossPose,reboundFromLid,THROW_GRAVITY} from './throw-direction.js';
import {MARKET,inMarket,storeTargets} from './indoor-market.js';
import * as T from 'three';
import groceryMeshes from './assets/campus-grocery-meshes.json';
import restockMeshes from './assets/campus-shop-restock-meshes.json';
import {SHOP_STOCK,purchaseShelfItem} from './campus-groceries.js';
import meshData from './assets/campus-item-meshes.json';
import {ITEMS,HOTBAR_SLOTS,createInventory,createDiscovery} from './campus-inventory.js';
import {createPackUI} from './campus-pack-ui.js';
import {createVitals} from './campus-vitals.js';
import {SKYDIVE_ITEM,LOOK_TIME} from './skydive-display.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), clamp=T.MathUtils.clamp;
const form=k=>ITEMS[k]?.form||k;
const food=k=>form(k)==='snack'||form(k)==='drink';
const supply=k=>form(k)==='supply';
const names=Object.fromEntries(Object.entries(ITEMS).map(([k,d])=>[k,d.name]));
function library(skydiveDisplay){
  const mats=new Map(),assets={};
  for(const source of [meshData,groceryMeshes,restockMeshes])for(const [name,parts] of Object.entries(source.groups)){
    const g=new T.Group();
    for(const [mat,buff] of Object.entries(parts)){
      const read=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
      const geo=new T.BufferGeometry(),pos=Float32Array.from(new Int16Array(read(buff.pos)),v=>v*.0001);
      geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setIndex(new T.BufferAttribute(new Uint16Array(read(buff.idx)),1));geo.computeVertexNormals();geo.computeBoundingSphere();
      if(!mats.has(mat))mats.set(mat,new T.MeshStandardMaterial({color:'#'+source.palette[mat],roughness:mat==='water'?.3:mat==='steel'?.44:.72,metalness:mat==='steel'?.36:0,side:T.DoubleSide}));
      g.add(new T.Mesh(geo,mats.get(mat)));
    }
    assets[name]=g;
  }
  for(const [k,d] of Object.entries(ITEMS))if(d.form&&!assets[k]){
   const g=assets[d.form].clone();
   g.traverse(m=>{if(m.isMesh){m.material=m.material.clone();m.material.color.lerp(new T.Color(d.tint),.66);}});
   assets[k]=g;
  }
  if(skydiveDisplay)assets[SKYDIVE_ITEM]=skydiveDisplay;
  const make=k=>{const g=assets[k].clone();g.name='一高·'+k;return g;};
  make.setAsset=(k,obj)=>{assets[k]=obj;};
  return make;
}
// These are gameplay props, not a survey of real bin positions. Stay on open paving alongside the named stops.
export const ITEM_SITES=[
 {name:'中心广场',bin:[-6.65,-94.7]},
 {name:'新餐厅',bin:[139.95,-41.1],dock:[137.7,-40.8]},
 {name:'学生餐厅',bin:[174.4,-133.2]},
 {name:'田径场路旁',bin:[-151.8,-123.0]},
 {name:'图书馆',bin:[-83,-199.7]},
 {name:'教学区一',bin:[62,-74]},
 {name:'教学区二',bin:[87.4,-88.9]},
 {name:'教学区三',bin:[94.42,-109.4]},
 {name:'教学区四',bin:[52.18,-92]}];
export function createCampusItems({scene,camera,canvas,world,models={},skydiveDisplay=null,state,toast,invalidate,pickDoor=()=>null,onModal=()=>{},onModalClose=()=>{}}){
 const make=library(skydiveDisplay),owner=new T.Group();owner.name='校园生活 · Blender 道具';scene.add(owner);
 const solids=[],pickables=[],bins=[],shops=[],loose=[],docks=[],thrown=[],helper=V(),eye=V(),rc=new T.Raycaster();
 let held=null,target=null,towing=null,charge=null,consume=0,eaten=0,scored=0,emptied=0,manualDirty=true,touchId=null;
 const perf=()=>performance.now(),pack=createInventory(),discovery=createDiscovery();
 let toyFX=0, inspectFX=0, displayFX=0, attackFX=0, drawPhase=1, charm=null;
 const ui=createPackUI({pack,onSelect:switchSlot,onPurchase:purchase,onChange:refreshHand,onExit:()=>{onModalClose();sync();}});
 const health=document.createElement('div');health.id='campus-vitals';health.hidden=true;health.setAttribute('aria-label','角色健康与饱食');
 const badges=[
  ['health','健康','<path d="M3.9 5.7c1.9-1.8 4.8-1.5 6.1.7 1.3-2.2 4.2-2.5 6.1-.7 2 2 1.9 4.7-.2 6.8L10 17.8l-5.9-5.3c-2.1-2.1-2.2-4.8-.2-6.8Z"/>'],
  ['food','饱食','<path d="M2.6 10.2h14.8c-.4 3.8-2.8 6-6.3 6.5H8.9c-3.5-.5-5.9-2.7-6.3-6.5Z"/><path d="M6.9 18h6.2M7.2 7.7c-1.7-1.6 1.6-2.1.2-3.9m4 3.4c-1.8-1.6 1.7-2.6.4-4.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>']
 ];
 health.innerHTML=badges.map(([key,label,path])=>'<div class="vital vital-'+key+'" title="'+label+'"><svg class="vital-icon" viewBox="0 0 20 20" aria-hidden="true" fill="currentColor">'+path+'</svg><div class="vital-track"><span>'+label+'</span><meter aria-label="'+label+'" min="0" max="100" value="100"></meter></div><b aria-hidden="true">100</b></div>').join('');
 document.body.append(health);
 const vitals=createVitals(values=>{[...health.children].forEach((bar,i)=>{
  bar.querySelector('meter').value=values[i];bar.querySelector('b').textContent=values[i];bar.classList.toggle('low',values[i]<=20);
 });},()=>toast('肚子有点空了，找点吃的休息一下'));
 vitals.read();
 const hint=document.createElement('button');hint.type='button';hint.id='campus-item-hint';hint.hidden=true;
 hint.setAttribute('aria-label','附近可交互物品');
 (document.querySelector('.place')||document.body).append(hint);
 const coarse=matchMedia('(pointer:coarse)').matches;
 function place(x,z,r=.43){
   for(let ring=0;ring<=8;ring++)for(let j=0,steps=ring?12:1;j<steps;j++){
     const xx=x+Math.sin(j/steps*Math.PI*2)*ring*.34,zz=z+Math.cos(j/steps*Math.PI*2)*ring*.34;
     if([[0,0],[r,r],[r,-r],[-r,-r],[-r,r]].every(([dx,dz])=>world.clear(xx+dx,zz+dz)))return V(xx,world.walkHeight(xx,zz)+.025,zz);
   }return null;
 }
 function add(k,p,parent=owner){let o=make(k);o.position.copy(p);parent.add(o);return o;}
 function tag(root,t){root.traverse(o=>{if(o.isMesh){o.userData.campusItem=t;pickables.push(o);}});}
 function untag(root){root.traverse(o=>{const i=pickables.indexOf(o);if(i>=0)pickables.splice(i,1);});}
 {
  const obj=new T.Group();obj.name='校园超市 · 室内货架陈列';obj.position.set(MARKET.x,MARKET.base,MARKET.z);owner.add(obj);
  const t={name:MARKET.name,label:'挑选商品',type:'shop',obj,left:{...SHOP_STOCK.indoor},display:{}};shops.push(t);
  function row(sku,points,turn){const g=new T.Group();obj.add(g);t.display[sku]=g;
   for(const [x,y,z] of points){const item=add(sku,V(x,y,z),g);item.scale.setScalar(1.03);item.rotation.y=turn;}}
  const dry=['burger','sandwich','onigiri','bread','noodles','egg','sausage','corn'];
  dry.forEach((sku,i)=>{const x=[-1.86,-.32,.32,1.86][i%4],ys=i<4?[.33,.82]:[1.42];row(sku,ys.flatMap(y=>[-.15,.15].map(dx=>[x+dx,y,-2.64])),0);});
  [['tissueXiang',[-1.93,-1.59,-1.25,-.31]],['tissueCsoft',[.31,1.25,1.59,1.93]]].forEach(([s,xs])=>row(s,xs.map(x=>[x,1.92,-2.64]),0));
  ['milk','water','juice','yogurt'].forEach((s,i)=>{const z=[-1.63,-.91,-.19,.53][i];row(s,[.33,.82].flatMap(y=>[-.15,.15].map(d=>[3.52,y,z+d])),-Math.PI/2);});
  ['cola','lemonSoda','icedTea'].forEach((s,i)=>{const z=[-1.52,-.55,.42][i];row(s,[-.21,0,.21].map(d=>[3.48,1.42,z+d]),-Math.PI/2);});
 }
 const sites=[...ITEM_SITES];
 const hasTeachingGlb=!!(models.teaching||models.pending?.teaching);
 const teachBinRetired=!!(models.teaching?.userData.interactiveBinRetired||models.pending?.teaching);
 const sportBinRetired=!!(models.sport?.userData.interactiveBinRetired||models.pending?.sport);
 if(!hasTeachingGlb||teachBinRetired)sites.push({
  name:'教学楼旁',bin:hasTeachingGlb?[-53.48,-90.59]:[-51,-91]});
 if(sportBinRetired)sites.push({name:'篮球场',bin:[-169.16,-221.94]});
 canvas.dataset.retiredBins=String(Number(teachBinRetired)+Number(sportBinRetired));
 for(const site of sites){
  const bp=place(...site.bin);if(bp){
   const root=new T.Group();root.name='带轮垃圾桶·'+site.name;root.position.copy(bp);owner.add(root);
   const cart=new T.Group();root.add(cart);
   const b={name:site.name,root,cart,lid:add('lid',V(0,.94,-.25),cart),handle:add('handle',V(),cart),shell:add('bin',V(),cart),
     fill:[],drops:[],wheels:[add('wheelL',V(-.302,.13,-.195),cart),add('wheelR',V(.302,.13,-.195),cart)],open:false,load:0,angle:0,dump:0,dock:null};
   tag(b.lid,{type:'lid',bin:b});tag(b.handle,{type:'handle',bin:b});tag(b.shell,{type:'body',bin:b});bins.push(b);
  }
  if(site.dock){const p=place(...site.dock,.7);if(p){solids.push([p,.75,.51]);const d={type:'dock',obj:add('hopper',p)};tag(d.obj,d);docks.push(d);}}
 }
 const stage=new T.Group();stage.name='手持物品';scene.add(stage);
 const isActive=s=>s.ground&&!s.fly&&!s.seated&&!s.dialog;
 function sync(){
  canvas.dataset.itemHeld=held?.kind||'';canvas.dataset.itemCount=String(eaten);canvas.dataset.itemScored=String(scored);
  canvas.dataset.itemPulled=towing?.name||'';canvas.dataset.itemEmptied=String(emptied);canvas.dataset.itemBins=String(bins.length);canvas.dataset.itemBinsOpen=String(bins.filter(b=>b.open).length);canvas.dataset.itemLoose=String(loose.length);
  canvas.dataset.itemTarget=target?.type||'';
  const slots=pack.inspect();canvas.dataset.packSlots=String(slots.filter(Boolean).length);canvas.dataset.packCapacity=String(slots.length);canvas.dataset.packSelection=String(pack.selection+1);
  canvas.dataset.shops=String(shops.length);manualDirty=true;invalidate();
 }
 function refreshHand(){
  const kind=pack.kind();
  if((held?.kind||null)!==kind){stage.clear();charm=null;toyFX=inspectFX=displayFX=attackFX=0;
   drawPhase=kind===SKYDIVE_ITEM?0:1;
   if(kind){held={kind,obj:add(kind,V(),stage)};if(kind==='trinket')charm=add('toyCharm',V(0,-.073,-.157),held.obj);}
   else held=null;
  }
  ui.update();sync();
 }
 function switchSlot(i,flash=true){
  if(towing||!Number.isInteger(i)||i<0||i>=HOTBAR_SLOTS)return false;
  cancel();consume=toyFX=inspectFX=displayFX=attackFX=0;pack.select(i);refreshHand();if(flash)ui.flash();return true;
 }
 function acquire(kind){
  const i=pack.store(kind);if(i<0){toast('背包满了');return false;}
  if(!held)pack.select(i);refreshHand();return true;
 }
 function openInventory(shop=null){
  const s=state();if(!s.ground||s.fly||s.dialog||towing||consume||charge!==null)return false;
  discovery.reset();onModal();return ui.open(shop);
 }
 function purchase(shop,kind,qty=1){
  const result=purchaseShelfItem(pack,shop.left,kind,qty);
  if(!result.ok)return {ok:false,message:result.reason+'。'};
  if(shop.left[kind]===0&&shop.display?.[kind])shop.display[kind].visible=false;
  if(!held)pack.select(result.placed);refreshHand();
  return {ok:true,message:names[kind]+' ×'+qty+' 已放入背包。'};
 }
 function key(e,blocked){
  if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.defaultPrevented||e.target.closest?.('input,textarea,select,[contenteditable]')){discovery.reset();return false;}
  if(e.repeat)return ui.active&&(e.code==='KeyB'||e.code==='KeyF');
  const s=state();
  if(ui.active){
   if(e.code==='KeyB'||e.code==='KeyF'){ui.close();return true;}
   if(/^Digit[1-9]$/.test(e.code))return switchSlot(Number(e.code.at(-1))-1,false);
   return false;
  }
  const active=!blocked&&isActive(s);
  const result=discovery.key(e.code,perf(),active);
  if(result===2){
   const i=pack.store('trinket');if(i<0){discovery.reset();toast('背包满了');return true;}
   discovery.confirm();if(i<HOTBAR_SLOTS)switchSlot(i);else refreshHand();toast('找到一件霓虹积木玩具');return true;
  }
  if(result===1)return true;
  if(!active)return false;
  if(e.code==='KeyB')return openInventory();
  if(/^Digit[1-9]$/.test(e.code))return switchSlot(Number(e.code.at(-1))-1);
  return false;
 }
 function getTarget(s){
  if(!isActive(s))return null;
  const w=s.walker,feet=world.walkHeight(w.x,w.z);eye.set(w.x,feet+1.48,w.z);
  camera.updateMatrixWorld();rc.setFromCamera({x:0,y:0},camera);rc.far=camera.position.distanceTo(eye)+2.85;
  const near=p=>eye.distanceToSquared(p)<=2.7*2.7;
  const accessible=(point,stop=0)=>{const dx=point.x-w.x,dz=point.z-w.z,steps=Math.ceil(Math.hypot(dx,dz)/.22);
   for(let i=1;i<steps;i++){const f=i/steps;if((1-f)*Math.hypot(dx,dz)<stop)break;if(!world.clear(w.x+dx*f,w.z+dz*f))return false;}return true;};
  const door=pickDoor(camera,rc.far);
  let best=door&&(!door.point||near(door.point)&&(world.hasClearRay?world.hasClearRay(eye,door.point):accessible(door.point,.38)))?{type:'door',...door}:null;
  if(inMarket(w.x,w.z,.12))for(const shop of shops)for(const target of storeTargets){
   const axis=target.direction,other=axis==='z'?'x':'z',p=shop.obj.position;
   const dir=rc.ray.direction[axis];if(dir*target.sign<=.06)continue;
   const distance=(p[axis]+target.p-rc.ray.origin[axis])/dir;
   if(distance<=0||distance>=rc.far||best&&distance>=best.distance)continue;
   const at=rc.ray.at(distance,helper),cross=at[other]-p[other];
   if(cross>=target.min&&cross<=target.max&&at.y>p.y+.20&&at.y<p.y+2.28&&near(at)
    &&(world.hasClearRay?world.hasClearRay(eye,at):accessible(at,.28)))best={...shop,distance,label:target.label+' · 挑选商品'};
  }
  const hits=rc.intersectObjects(pickables,false);
  for(const h of hits){
    if(best&&h.distance>=best.distance)break;
    if(!near(h.point)||!accessible(h.point))continue;
    const t=h.object.userData.campusItem;
    if(!t||t.bin?.dump)continue;
    if(t.type==='loose'&&towing)continue;
    if(t.type==='body'){best={...t,type:'lid',distance:h.distance};break;} // The bin body opens the lid without letting players reach through to the handle.
    if(t.type==='lid'||t.type==='handle'||t.type==='dock'||t.type==='loose'||t.type==='shop'){best={...t,distance:h.distance};break;}
  }return best;
 }
 function describe(t){
  if(!t)return '';if(t.type==='door')return /^(?:F|按\s*F)/i.test(t.prompt)?t.prompt:'F · '+t.prompt;
  if(t.type==='shop')return 'F · '+t.label;
  if(t.type==='loose')return 'F · 拿起'+names[t.kind];
  if(t.type==='lid')return 'F · '+(t.bin.open?'合上':'打开')+'桶盖（'+t.bin.load+' 件）';
  if(t.type==='handle')return 'F · 拉住垃圾桶把手';
  if(t.type==='dock')return '垃圾收集点 · 把有垃圾的桶拉到此处';return '';
 }
 function closestDock(b){return docks.find(d=>Math.hypot(b.root.position.x-d.obj.position.x,b.root.position.z-d.obj.position.z)<2.05);}
 function dropTow(text){if(!towing)return;towing.cart.rotation.x=0;towing=null;if(text)toast(text);sync();}
 function interact(){
  const s=state();if(!isActive(s))return false;
  const t=getTarget(s);
  if(towing){const b=towing,d=closestDock(b);
   if(d&&b.load){dropTow();b.dump=.001;b.dock=d;b.root.rotation.y=Math.atan2(d.obj.position.x-b.root.position.x,d.obj.position.z-b.root.position.z);b.open=true;toast('倒垃圾中');sync();}
   else dropTow('已松开把手');return true;
  }
  if(!t)return false;
  if(t.type==='door'){t.activate();sync();return true;}
  if(t.type==='shop'){openInventory(t);return true;}
  if(t.type==='loose'){
   if(!acquire(t.kind))return true;
   untag(t.obj);t.obj.removeFromParent();
   const i=loose.findIndex(l=>l.obj===t.obj);if(i>=0)loose.splice(i,1);
   return true;
  }
  if(t.type==='lid'){t.bin.open=!t.bin.open;sync();return true;}
  if(t.type==='handle'){if(held){toast('先腾出拿东西的手');return true;}towing=t.bin;towing.open=false;toast('已拉住 · 新餐厅外设有垃圾收集点');sync();return true;}
  if(t.type==='dock'){toast('把有垃圾的桶拉近，再按 F 倾倒');return true;}
  return false;
 }
 function swing(){
  if(held?.kind!==SKYDIVE_ITEM||!isActive(state()))return false;
  if(!attackFX){attackFX=.001;sync();}
  return true;
 }
 function begin(viaKey=false){
  if(!held||supply(held.kind)||!isActive(state())||consume||charge!==null)return false;
  if(held.kind===SKYDIVE_ITEM){
    if(!viaKey)return swing();
    if(!displayFX&&!attackFX){displayFX=.001;sync();}
    return true;
  }
  if(held.kind==='trinket'){if(!viaKey||toyFX||inspectFX)return false;toyFX=.001;sync();return true;}
  if(food(held.kind)){consume=.001;sync();return true;}
  charge=perf();sync();return true;
 }
 function addLoose(obj,kind){
  obj.rotation.x=Math.PI*.47;const t={type:'loose',kind,obj};loose.push(t);tag(obj,t);
  while(loose.length>20){const old=loose.shift();untag(old.obj);old.obj.removeFromParent();}
  sync();
 }
 function release(){
  if(charge===null)return false;const power=clamp((perf()-charge)/850,0,1);charge=null;
  const s=state();if(!isActive(s)||!held||food(held.kind)||supply(held.kind)||held.kind==='trinket'||held.kind===SKYDIVE_ITEM){sync();return false;}
  const w=s.walker,base=world.walkHeight(w.x,w.z);
  const openMouths=bins.filter(b=>b.open&&b.angle>.85)
    .map(b=>b.root.position.clone().add(V(0,.97,0)));
  const {start:pos,velocity:vel}=campusTossPose(w,base,power,openMouths);
  const kind=pack.take(pack.selection),obj=add(kind,pos);refreshHand();thrown.push({kind,obj,vel,age:0});sync();return true;
 }
 function cancel(){if(charge!==null){charge=null;sync();}}
 function stepTow(s,dt){
   const b=towing,w=s.walker,p=b.root.position;
   if(!isActive(s)||Math.hypot(p.x-w.x,p.z-w.z)>3.8){dropTow();return;}
   const dx=w.x-p.x,dz=w.z-p.z,dist=Math.hypot(dx,dz);
   if(dist<.001)return;
   const angle=Math.atan2(-dx,-dz);b.root.rotation.y+=Math.atan2(Math.sin(angle-b.root.rotation.y),Math.cos(angle-b.root.rotation.y))*Math.min(1,dt*10);
   if(dist<.86)return;
   const move=Math.min(dist-.83,dt*8.5),n=Math.ceil(move/.1);
   for(let j=0;j<n;j++){const x=p.x+dx/dist*move/n,z=p.z+dz/dist*move/n;
    if(![[0,0],[.30,.26],[-.30,.26],[.30,-.26],[-.30,-.26]].every(([a,c])=>world.clear(x+a,z+c))||Math.abs(world.walkHeight(x,z)-p.y)>.25||solids.some(([p,w,d])=>Math.abs(x-p.x)<w+.29&&Math.abs(z-p.z)<d+.27)||bins.some(other=>other!==b&&Math.hypot(x-other.root.position.x,z-other.root.position.z)<.61)||docks.some(d=>Math.hypot(x-d.obj.position.x,z-d.obj.position.z)<.99)){break;}
    p.set(x,world.walkHeight(x,z)+.025,z);for(const wh of b.wheels)wh.rotation.x+=move/n/.128;
   }
   b.cart.rotation.x=.12;
 }
 function tick(dt,footMotion){
  const s=state();let active=manualDirty;manualDirty=false;
  const showWalkHUD=s.ground&&!s.fly&&!s.seated&&!s.dialog&&!s.tour;
  health.hidden=!showWalkHUD;ui.setWalkVisible(showWalkHUD);
  if(vitals.step(dt,isActive(s)&&s.moving&&!s.tour&&!document.hidden))active=true;
  const damage=vitals.sampleFall(footMotion);
  if(damage){toast('落地稍重 · 健康 −'+Math.ceil(damage));active=true;}
  if(!isActive(s)){cancel();discovery.reset();if(towing)dropTow();if(consume)consume=0;if(toyFX)toyFX=0;if(inspectFX)inspectFX=0;displayFX=attackFX=0;}
  if(towing){stepTow(s,dt);active=true;}
  if(consume){consume+=dt;active=true;if(consume>=.76){const was=held?.kind;if(food(was)){
   const waste=ITEMS[was].waste||(form(was)==='snack'?'wrapper':'bottle'), i=pack.replace(pack.selection,waste);eaten++;vitals.eat(ITEMS[was].stamina);
   if(i<0){const w=s.walker;addLoose(add(waste,V(w.x,world.walkHeight(w.x,w.z)+.055,w.z)),waste);toast('背包满了，包装留在脚边');}
   else {pack.select(i);toast((form(was)==='drink'?'喝完了':'吃完了')+'，留下'+names[waste]);}
   refreshHand();
  }consume=0;}}
  if(toyFX){toyFX+=dt;if(toyFX>.85)toyFX=0;active=true;}
  if(drawPhase<1){drawPhase=Math.min(1,drawPhase+dt/.39);active=true;}
  if(drawPhase===1){
    if(attackFX&&displayFX){
      // Return along the same inspection path before the first stroke.
      displayFX=Math.max(0,Math.min(displayFX,LOOK_TIME-displayFX,.98)-dt*5);
      active=true;
    }else if(attackFX){
      attackFX+=dt;if(attackFX>=.58)attackFX=0;active=true;
    }else if(displayFX){displayFX+=dt;if(displayFX>=LOOK_TIME)displayFX=0;active=true;}
  }
  if(inspectFX){inspectFX+=dt;if(inspectFX>1.35)inspectFX=0;active=true;}

  if(charge!==null)active=true;
  for(const b of bins){
   if(b.dump){b.dump+=dt;const f=Math.min(1,b.dump/1.4);b.cart.rotation.x=Math.sin(f*Math.PI)*1.5;
    if(f>.28&&b.load){
      for(const [i,o] of b.fill.entries()){
        b.cart.updateWorldMatrix(true,true);const start=b.cart.localToWorld(V((i%3-1)*.08,.95,.19));
        owner.attach(o);o.position.copy(start);
        b.drops.push({o,start,end:b.dock.obj.position.clone().add(V((i%3-1)*.16,.27,-.10+(i%2)*.15)),wait:(i%4)*.045});
      }
      b.fill.length=0;emptied+=b.load;b.load=0;sync();
    }
    for(const drop of b.drops){const t=clamp((f-.28-drop.wait)*1.90,0,1);drop.o.position.lerpVectors(drop.start,drop.end,t);drop.o.position.y+=Math.sin(t*Math.PI)*.32;drop.o.rotation.z=t*2.9;}
    if(f===1){for(const {o} of b.drops)o.removeFromParent();b.drops.length=0;b.dump=0;b.open=false;b.cart.rotation.x=0;toast('已倒入收集箱');}active=true;}
   const goal=b.open?1.74:0;if(Math.abs(goal-b.angle)>.001){const old=b.angle;b.angle+=Math.sign(goal-old)*Math.min(Math.abs(goal-old),dt*4);b.lid.rotation.x=-b.angle;active=true;}
  }
  for(let i=thrown.length-1;i>=0;i--){
   const a=thrown[i],p=a.obj.position;a.age+=dt;active=true;let done=false;
   const steps=Math.max(1,Math.ceil(dt/.015));
   for(let j=0;j<steps&&!done;j++){
    const h=dt/steps,pre=p.clone();a.vel.y-=THROW_GRAVITY*h;p.addScaledVector(a.vel,h);a.obj.rotation.x+=h*5;a.obj.rotation.z+=h*1.5;
    for(const b of bins){const q=b.root.position,lip=q.y+.94; if(pre.y>=lip&&p.y<=lip){const k=(pre.y-lip)/(pre.y-p.y||1),xx=pre.x+(p.x-pre.x)*k,zz=pre.z+(p.z-pre.z)*k;
     helper.set(xx,lip,zz);b.root.worldToLocal(helper);
     if(Math.abs(helper.x)<.31&&Math.abs(helper.z)<.26){
      if(b.open&&b.angle>.85){b.load++;scored++;
       if(b.fill.length<8){b.cart.add(a.obj);const i=b.fill.length;a.obj.position.set(((i*7)%5-2)*.061,.23+Math.floor(i/3)*.063,((i*5)%7-3)*.038);a.obj.rotation.set(.98,i*.83,.25);b.fill.push(a.obj);}else a.obj.removeFromParent();
       done=true;sync();toast('投进垃圾桶了（'+b.load+' 件）');}
      else reboundFromLid(p,pre,a.vel,lip);
      break;
     }}
    }
    if(!done&&world.obstacleHeight(p.x,p.z)>p.y+.03&&world.clear(pre.x,pre.z)){p.x=pre.x;p.z=pre.z;a.vel.x*=-.27;a.vel.z*=-.27;}
    if(!done&&(p.y<=world.walkHeight(p.x,p.z)+.055||a.age>5)){p.y=world.walkHeight(p.x,p.z)+.055;addLoose(a.obj,a.kind);done=true;}
   }if(done)thrown.splice(i,1);
  }return active;
 }
 const handCache=new WeakMap();
 function paint(nativeFirst=false,character='steve'){
   const s=state(),w=s.walker;
   const display=held?.kind===SKYDIVE_ITEM;
   const inspection=display?Math.min(1,displayFX/LOOK_TIME):0;
   const hit=display&&!displayFX&&drawPhase===1?attackFX/.58:0;
   const ramp=T.MathUtils.smoothstep;
   const wind=ramp(hit,0,.21)*(1-ramp(hit,.21,.45));
   const sweep=ramp(hit,.21,.54)*(1-ramp(hit,.57,1));
   const reach=ramp(hit,.15,.45)*(1-ramp(hit,.51,.93));
   const lift=Math.sin(Math.PI*inspection),tilt=Math.sin(2*Math.PI*inspection)*lift;
   const nativeHand=nativeFirst&&isActive(s)&&!s.tour&&!s.avatar.root.visible
     &&!(s.avatar.root.userData.hugWeight>.10)&&(display||(character==='steve'&&(!held||food(held.kind)||supply(held.kind))));
   stage.visible=!nativeHand&&!!held&&s.ground&&!s.dialog&&!(s.avatar.root.userData.hugWeight>.10);
   if(held&&stage.visible){const use=consume?Math.sin(Math.min(1,consume/.76)*Math.PI):0;
    if(s.avatar.root.visible){let anchor=handCache.get(s.avatar.root);
      if(!anchor){
        const root=s.avatar.root,steve=root.children.find(g=>g.isGroup&&Math.abs(g.position.x-.324)<.012&&g.position.y>1.1);
        const wrist=root.getObjectByName('HandR')||root.getObjectByName('Hand_R')||root.getObjectByName('ForearmR')||steve;
        const arm=root.getObjectByName('UpperArmR')||root.getObjectByName('UpperArm_R')||steve;
        if(arm&&wrist){
          const tip=wrist===steve?V(0,-.55,-.025):wrist.name==='ForearmR'?V(0,-.17,0):V();
          const palm=wrist===steve?V(.078,-.596,-.018):wrist.name==='ForearmR'?V(-.024,-.186,.007):V(-.023,-.045,.012);
          const gripTurn=new T.Quaternion().setFromEuler(new T.Euler(...(character==='steve'?[1.09,.04,Math.PI+.19]:[.10,Math.PI+.08,-.06]),'YXZ'));
          anchor={arm,wrist,forearm:root.getObjectByName('ForearmR')||root.getObjectByName('LowerArm_R'),tip,palm,gripTurn};handCache.set(root,anchor);
        }
      }
      if(food(held.kind))poseAvatarConsumable(s.avatar.root,anchor,stage,held.obj,form(held.kind),consume/.76);
      else{
      const mouth=s.avatar.root.localToWorld(V(.12,1.49,-.24)),hold=s.avatar.root.localToWorld(V(.31,1.04,-.31)),goal=hold.lerp(mouth,use);
      if(display&&anchor){
        const h=anchor.arm.getWorldPosition(V());
        const f=V(-.027-lift*.09+.18*wind-.36*sweep,-.30+lift*.26+.12*wind+.16*reach-.18*(1-drawPhase),-.29-lift*.05-.16*reach).applyQuaternion(s.avatar.root.getWorldQuaternion(new T.Quaternion()));
        goal.copy(h).add(f);
      }
      if(anchor){const {arm,wrist,tip}=anchor;
        const joint=arm.getWorldPosition(V()),vec=wrist.localToWorld(tip.clone()).sub(joint).normalize(),to=goal.clone().sub(joint).normalize();
        const delta=new T.Quaternion().setFromUnitVectors(vec,to),qw=arm.getWorldQuaternion(new T.Quaternion());
        arm.quaternion.copy(arm.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(delta).multiply(qw));arm.updateWorldMatrix(false,true);
        stage.position.copy(wrist.localToWorld((display?anchor.palm:tip).clone()));
      }else stage.position.copy(goal);
      if(display&&anchor){
        stage.quaternion.copy(anchor.wrist.getWorldQuaternion(new T.Quaternion())).multiply(anchor.gripTurn);
        stage.scale.setScalar(character==='naiwa'?.82:character==='tafi'?.88:.92);
        canvas.dataset.displayMount='palm:'+character;
      }else{stage.rotation.set(-use*.85,w.yaw,0,'YXZ');stage.scale.setScalar(1);}
      }
    }else if(food(held.kind))poseFallbackConsumable(camera,stage,held.obj,form(held.kind),consume/.76);
    else{
      stage.position.set(.215-use*.10,-.205+use*.09,-.48+use*.09).applyQuaternion(camera.quaternion).add(camera.position);stage.quaternion.copy(camera.quaternion);stage.rotateX(-use*.9);stage.rotateZ(-.10);stage.scale.setScalar(.73);
    }
   }
   canvas.dataset.displayAttack=hit?hit.toFixed(3):'0';
   canvas.dataset.displayInspect=inspection?inspection.toFixed(3):'0';
   if(!display||(!nativeHand&&!stage.visible))canvas.dataset.displayMount='';
   if(nativeHand&&display)canvas.dataset.displayMount='first:'+character;
   if(stage.visible&&display&&!s.avatar.root.visible){
      canvas.dataset.displayMount='camera-fallback:'+character;
      const d=.81, h=d*Math.tan(camera.fov*Math.PI/360),w=h*camera.aspect;
      stage.scale.setScalar(Math.min(.84,w*1.08));
      stage.position.set(w*(.52-.29*lift-.67*sweep),h*(-.48+.34*lift+.15*reach),-d).applyQuaternion(camera.quaternion).add(camera.position);
      stage.quaternion.copy(camera.quaternion);stage.rotateY(.24+tilt*.5);stage.rotateZ(-.48+lift*.56);
   }
   if(stage.visible&&held.kind==='trinket'){
    const wave=Math.sin(Math.min(1,toyFX/.85)*Math.PI);
    const f=Math.min(1,inspectFX/1.35),arc=Math.sin(Math.PI*f),turn=Math.sin(2*Math.PI*f)*arc;
    if(!s.avatar.root.visible){
      // Show the block toy in profile like a collectible; frame in camera space
      // so an upright phone or looking up/down doesn't clip the charm.
      const d=.90, halfH=d*Math.tan(camera.fov*Math.PI/360),halfW=halfH*camera.aspect;
      const scale=Math.min(halfW*.91,halfH*.68)/.655;
      stage.scale.setScalar(scale);
      stage.quaternion.copy(camera.quaternion);
      stage.rotateZ(-.18+.13*arc);stage.rotateY(1.33+.65*turn);stage.rotateX(-.09+.13*wave);
      stage.position.set(halfW*(.54-.05*arc),halfH*(-.39+.10*arc),-d).applyQuaternion(camera.quaternion).add(camera.position);
      stage.position.sub(helper.set(0,.008,-.119).multiplyScalar(scale).applyQuaternion(stage.quaternion));
    }else{
      stage.rotateX(-.46+.19*wave);stage.rotateZ(.42);
      if(inspectFX){stage.position.y+=.20*arc;stage.rotateY(turn*1.10);stage.rotateZ(arc*.55);}
    }
    charm.position.set(0,-.073-wave*.115,-.157);charm.rotation.set(wave*.6,wave*Math.PI*1.25,0);
  }
  target=getTarget(s);const aim=target?.type||'';if(canvas.dataset.itemTarget!==aim)canvas.dataset.itemTarget=aim;
   let txt='';
   if(isActive(s)){
     if(towing)txt=closestDock(towing)&&towing.load?'F · 倾倒垃圾':'F · 松开把手';
     else if(consume)txt=(form(held.kind)==='snack'?'正在吃':'正在喝')+names[held.kind]+'…';
     else if(charge!==null)txt='松开投掷 · '+Math.round(clamp((perf()-charge)/850,0,1)*100)+'%';
     else {const line=describe(target);
      const action=held?.kind===SKYDIVE_ITEM?'检视展示道具':held&&!supply(held.kind)?(food(held.kind)?(form(held.kind)==='snack'?'吃':'喝')+names[held.kind]:held.kind==='trinket'?'换彩块 · Y 检视':'长按投掷'):'';
      txt=[line,action?(coarse?action:held.kind===SKYDIVE_ITEM?'左键 / F · 挥刀   R · '+action:held.kind==='trinket'?'R · '+action:'左键 / R · '+action):''].filter(Boolean).join('　|　');
     }
   }
   hint.hidden=!txt||document.body.classList.contains('clean');if(hint.textContent!==txt)hint.textContent=txt;
   return nativeHand?{kind:held?.kind||'',form:held?form(held.kind):'',consumePhase:consume?Math.min(1,consume/.76):0,inspection,drawPhase,attack:{wind,sweep,reach},make}:null;
 }
 hint.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();if(towing||target){interact();return;}if(begin(true)){touchId=e.pointerId;hint.setPointerCapture(touchId);}});
 hint.addEventListener('pointerup',e=>{if(e.pointerId===touchId){touchId=null;release();}});
 hint.addEventListener('pointercancel',()=>{touchId=null;cancel();});
 canvas.addEventListener('pointerdown',e=>{if(e.button===0&&e.pointerType==='mouse'&&state().look&&begin())e.preventDefault();});
 window.addEventListener('pointerup',e=>{if(e.button===0&&e.pointerType==='mouse')release();});
 window.addEventListener('blur',()=>{cancel();discovery.reset();});document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
 function blocks(x,z){
  if(bins.some(b=>Math.hypot(x-b.root.position.x,z-b.root.position.z)<.49))return true;
  return solids.some(([p,w,d])=>Math.abs(x-p.x)<w+.13&&Math.abs(z-p.z)<d+.13);
 }
 function setSkydiveDisplay(model){
  if(!model||pack.has(SKYDIVE_ITEM))return false;
  make.setAsset(SKYDIVE_ITEM,model);
  const prev=pack.selection;
  if(!pack.inspect()[2]){pack.select(2);pack.store(SKYDIVE_ITEM);pack.select(prev);}
  else pack.store(SKYDIVE_ITEM);
  refreshHand();
  return true;
 }
 if(skydiveDisplay){pack.select(2);pack.store(SKYDIVE_ITEM);pack.select(0);refreshHand();}
 sync();return {interact,begin,swing,release,cancel,tick,paint,blocks,key,openInventory,setSkydiveDisplay,
 scrollSlot(dir){
   if(!isActive(state())||towing||ui.active)return false;
   return switchSlot((pack.selection+(dir>0?1:HOTBAR_SLOTS-1))%HOTBAR_SLOTS);
 },inspectToy(){
   if(!isActive(state())||held?.kind!=='trinket')return false;
   if(!inspectFX&&!toyFX){inspectFX=.001;sync();}return true;
 },handleLocalChat(text){
   if(!pack.applyLocalText(text))return false;
   ui.update();sync();toast('校园币余额已更新');return true;
 }};
}
