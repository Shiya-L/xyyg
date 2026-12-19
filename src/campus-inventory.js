import {GROCERIES,GROCERY_WASTE} from './campus-groceries.js';
// Local session inventory. Slot selection never constructs an item.
export const ITEMS=Object.freeze({
 snack:{name:'袋装饼干',icon:'◈',tone:'orange',max:8,cost:2,stamina:22},
 drink:{name:'冰饮',icon:'◐',tone:'sky',max:8,cost:3,stamina:12},
 candy:{name:'水果糖',icon:'◈',tone:'rose',max:8,cost:1,form:'snack',tint:'#e891b4',stamina:10},
 juice:{name:'橙汁',icon:'◐',tone:'orange',max:8,cost:3,form:'drink',tint:'#f5a75e',stamina:18},
 chips:{name:'薯片',icon:'◈',tone:'orange',max:8,cost:3,form:'snack',tint:'#dda65b',stamina:24},
 cookie:{name:'可可夹心',icon:'◈',tone:'rose',max:8,cost:4,form:'snack',tint:'#946f61',stamina:30},
 tea:{name:'青柠茶',icon:'◐',tone:'sky',max:8,cost:3,form:'drink',tint:'#81b65f',stamina:13},
 milk:{name:'麦芽牛奶',icon:'◐',tone:'orange',max:8,cost:4,form:'drink',tint:'#faf0ce',stamina:25},
 ...GROCERIES, ...GROCERY_WASTE,
 wrapper:{name:'空包装',icon:'◆',tone:'orange',max:8},
 bottle:{name:'空瓶',icon:'◇',tone:'sky',max:8},
 trinket:{name:'霓虹积木玩具',icon:'✦',tone:'rose',max:1},
 skydiveDisplay:{name:'绿宝石 · 展示道具',icon:'◇',tone:'sky',category:'collectible',max:1}
});
export const HOTBAR_SLOTS=9,BACKPACK_SLOTS=27,INVENTORY_SLOTS=HOTBAR_SLOTS+BACKPACK_SLOTS;
export function createInventory(){
 let slots=Array(INVENTORY_SLOTS).fill(null),selection=0,credits=50;
 const hot=i=>Number.isInteger(i)&&i>=0&&i<HOTBAR_SLOTS;
 const valid=i=>Number.isInteger(i)&&i>=0&&i<slots.length;
 const item=k=>Object.hasOwn(ITEMS,k)?ITEMS[k]:null;
 const copy=()=>slots.map(s=>s?{...s}:null);
 function enter(target,kind){
  const meta=item(kind);if(!meta)return -1;
  let at=target.findIndex(s=>s?.kind===kind&&s.qty<meta.max);
  if(at<0)at=target[selection]?-1:selection;
  if(at<0)at=target.indexOf(null);
  if(at<0)return -1;
  if(target[at])target[at].qty++;
  else target[at]={kind,qty:1};
  return at;
 }
 function add(kind){return enter(slots,kind)}
 function take(at){
  const slot=valid(at)?slots[at]:null;if(!slot)return null;
  if(--slot.qty===0)slots[at]=null;
  return slot.kind;
 }
 function transfer(from,to,split=false){
  if(!valid(from)||!valid(to)||from===to||!slots[from])return {ok:false,reason:'请选另一个格子。'};
  const a=slots[from],b=slots[to];
  if(split&&a.qty<2)return {ok:false,reason:'至少两件才能拆分。'};
  if(!b&&!split||b&&b.kind!==a.kind&&!split){
   [slots[from],slots[to]]=[b,a];
   if(hot(from)&&hot(to)){if(selection===from)selection=to;else if(selection===to)selection=from;}
   return {ok:true,at:to,action:b?'swap':'move'};
  }
  if(b&&b.kind!==a.kind)return {ok:false,reason:'目标格里的物品不同。'};
  const n=Math.min(split?Math.ceil(a.qty/2):a.qty,item(a.kind).max-(b?.qty??0));
  if(n===0)return {ok:false,reason:'同类堆叠已满。'};
  if(b)b.qty+=n;else slots[to]={kind:a.kind,qty:n};
  a.qty-=n;
  if(!a.qty){if(a.fav)slots[to].fav=true;slots[from]=null;if(selection===from&&hot(to))selection=to;}
  return {ok:true,at:to,action:split?'split':'stack',count:n};
 }
 function sort(){
  const ids=slots.map((v,i)=>i).filter(i=>!hot(i)&&!slots[i]?.fav);
  const kindOrder=new Map(Object.keys(ITEMS).map((k,i)=>[k,i])),counts=new Map();
  for(const i of ids){const s=slots[i];if(s)counts.set(s.kind,(counts.get(s.kind)??0)+s.qty);}
  const next=[];
  for(const [kind,total] of [...counts].sort((a,b)=>kindOrder.get(a[0])-kindOrder.get(b[0]))){
   for(let n=total;n>0;n-=item(kind).max)next.push({kind,qty:Math.min(n,item(kind).max)});
  }
  ids.forEach((i,n)=>{slots[i]=next[n]??null});
 }
 function quickMove(from){
  if(!valid(from)||!slots[from])return {ok:false,reason:'请选择一个有物品的格子。'};
  const first=hot(from)?HOTBAR_SLOTS:0,last=hot(from)?INVENTORY_SLOTS:HOTBAR_SLOTS;
  const kind=slots[from].kind,limit=item(kind).max;
  let result=null,count=0;
  for(let to=first;to<last&&slots[from];to++){
   if(slots[to]?.kind!==kind||slots[to].qty>=limit)continue;
   const step=transfer(from,to);
   if(step.ok){count+=step.count;result=step}
  }
  if(slots[from]){
   const free=slots.findIndex((cell,i)=>i>=first&&i<last&&!cell);
   if(free>=0){
    count+=slots[from].qty;const step=transfer(from,free);if(step.ok)result=step;
   }
  }
  return result?{...result,count}:{ok:false,reason:hot(from)?'储物栏没有空位。':'手持栏没有空位。'};
 }
 function capacity(kind){
  const meta=item(kind);if(!meta)return 0;
  return slots.reduce((sum,s)=>sum+(!s?meta.max:s.kind===kind?meta.max-s.qty:0),0);
 }
 return {get selection(){return selection},get credits(){return credits},inspect:copy,
  kind:()=>slots[selection]?.kind||null,
  select(i){if(hot(i))selection=i;return this.kind()},
  store:add,take,
  replace(at,kind){if(!item(kind))return -1;take(at);return add(kind);},
  transfer,sort,capacity,
  quickMove,
  split(from){
   if(!valid(from)||!slots[from])return {ok:false,reason:'请选择一个有物品的格子。'};
   const nearby=slots.findIndex((slot,i)=>!slot&&hot(i)===hot(from));
   const to=nearby<0?slots.indexOf(null):nearby;
   return to<0?{ok:false,reason:'拆分需要一个空格。'}:transfer(from,to,true);
  },
  favorite(at){if(!valid(at)||!slots[at])return null;const v=!(slots[at].fav);if(v)slots[at].fav=true;else delete slots[at].fav;return v;},
  purchase(kind,qty=1){
   const price=item(kind)?.cost;if(!price)return {ok:false,reason:'不出售该物品'};
   if(!Number.isSafeInteger(qty)||qty<1)return {ok:false,reason:'购买数量无效'};
   if(qty>Math.floor(credits/price))return {ok:false,reason:'校园币不足'};
   if(capacity(kind)<qty)return {ok:false,reason:'背包空间不足'};
   const trial=copy(),placed=enter(trial,kind);
   for(let i=1;i<qty;i++)enter(trial,kind);
   slots=trial;credits-=price*qty;return {ok:true,placed,qty};
  },
  applyLocalText(text){
   // Hidden offline/local feature. Only called before the chat transport and rendering.
   if(text!=='/show me the money')return false;
   credits=Math.min(Number.MAX_SAFE_INTEGER,credits+100_000_000);
   return true;
  },
  has:kind=>slots.some(s=>s?.kind===kind)
 };
}
// Exact keyboard sequence, bounded per key and for the entire gesture. No hint.
export function createDiscovery(){
 const pattern=['KeyA','KeyK','Digit4','Digit7'];let at=0,last=0,start=0,awarded=false;
 return {reset(){at=0;},key(code,now,allowed){
   if(!allowed){at=0;return 0;}
   if(awarded)return 0;
   if(at&&(now-last>750||now-start>1850))at=0;
   if(!at&&code===pattern[0]){at=1;last=start=now;return 0;} // natural A movement is preserved
   if(at&&code===pattern[at]){at++;last=now;return at===pattern.length?2:1;}
   at=0;return 0;
 },confirm(){awarded=true;at=0}};
}
