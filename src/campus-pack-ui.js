import {ITEMS,HOTBAR_SLOTS as HOTBAR,BACKPACK_SLOTS as STORAGE,INVENTORY_SLOTS as SLOTS} from './campus-inventory.js';
import {TEXTURES} from './asset-manifest.js';

const skydiveIcon=TEXTURES['skydive-icon']||null;

const SVG={
 skydiveDisplay:'<path fill="#58c19c" d="m16 3 10 8-3 13-7 5-8-5-2-13z"/><path fill="#a1edc8" d="m16 3 4 10-4 16-5-16z"/><path d="M6 11l5 2h9l6-2"/>' ,
 snack:'<path fill="#dda872" d="M6 6h20v20H6z"/><path fill="#f6d09a" d="M6 6h20v5H6z"/><path d="M6 13h20M6 23h20m-15-6h10m-7 3h4"/>',
 drink:'<path fill="#85adc5" d="M9 7h14v20H9z"/><path fill="#e8eff1" d="M9 5h14v5H9zm0 17h14v5H9z"/><path d="M16 11v8m-4-4h8m-7-3 6 6m0-6-6 6"/>',
 candy:'<path fill="#eaa3b0" d="m4 12 7 1h11l6-3-2 12-6-3h-8l-8 3z"/><circle fill="#f6cad2" cx="16" cy="16" r="6"/><path d="M14 16q2-3 4 0"/>',
 juice:'<path fill="#e2a35a" d="M8 11h16v16H8zm0 0 4-5h9l3 5"/><path d="m14 11 3-8h5"/><circle fill="#ffdf97" cx="16" cy="19" r="4"/><path d="m16 15 2-2"/>',
 chips:'<path fill="#e4bd78" d="m7 5 18 0-2 11 2 11H7l2-11z"/><path d="M7 8h18m-18 16h18"/><ellipse fill="#fcdda0" cx="16" cy="16" rx="5" ry="3.5" transform="rotate(-21 16 16)"/>',
 cookie:'<rect fill="#cb9275" x="5" y="8" width="22" height="16" rx="3"/><path fill="#885846" d="M5 13h22v7H5z"/><path d="M10 11h2m4 0h2m4 0h1m-12 12h3m5 0h3"/>',
 tea:'<path fill="#93b29a" d="M9 9h14v18H9z"/><path fill="#e4e4bd" d="M9 9l3-5h8l3 5"/><path fill="#d7df84" d="M13 20q0-7 8-7 0 7-8 7Z"/><path d="m12 22 4-5"/>',
 milk:'<path fill="#ede0b9" d="M8 10h16v17H8zm0 0 4-5h9l3 5"/><path fill="#b98258" d="M8 15h16v6H8z"/><path d="M14 18h4"/>',
 wrapper:'<path fill="#bda88a" d="m7 8 5 2 12-1-2 6 3 9-9-2-11 2 3-8Z"/><path d="m12 10 5 7-5 4m10-6-5 2"/>',
 bottle:'<path fill="#b9d2cc" d="M13 5h6v6l4 5v11H9V16l4-5z"/><path d="M13 5h6m-6 15h6m-7 3h8"/>',
 trinket:'<path fill="#b88cba" d="m16 5 11 6v12l-11 5-11-5V11z"/><path fill="#e5bcdf" d="m16 5 11 6-11 6L5 11z"/><path d="M16 17v11"/>',
};
Object.assign(SVG,{burger:'<path fill="#dfa364" d="M4 15q1-10 12-10t12 10Z"/><path d="m10 10 2-1m5-1 2 1m3 2 1 1"/><path fill="#78a74d" d="m4 17 4-2 4 2 5-2 6 2 5-1v3H4Z"/><path fill="#96593a" d="M5 19h22v4H5Z"/><path fill="#e7b479" d="M5 23h22q0 5-6 5H11q-6 0-6-5Z"/>',yogurt:'<path fill="#fff3db" d="M7 11h18l-3 15H10Z"/><path fill="#668eab" d="m9 17 15-1-1 6H10Z"/><path fill="#a7cfe2" d="m5 8 18-2 5 4-3 3H7Z"/><ellipse fill="#d2e3ea" cx="16" cy="9" rx="4" ry="1"/>',sandwich:'<path fill="#e3ac66" d="m3 24 18-18 8 4v16H6Z"/><path fill="#f8e6bb" d="m3 23 17-16 3 2-17 17Z"/><path fill="#7d9f54" d="m7 26 16-16 2 1-15 16Z"/><path fill="#dc8364" d="m10 27 15-16 2 1-15 16Z"/>',onigiri:'<path fill="#f8f1d9" d="M4 23 13 7q3-4 6 0l9 16q1 4-4 4H8q-5 0-4-4Z"/><path fill="#334d42" d="M12 17h8v10h-8Z"/><path d="m9 18 1-1m12-1 1 1m-8-4 1-1"/>',bread:'<path fill="#e3b374" d="M3 19q0-7 8-12 8-4 13 1 8 5 3 12-4 7-15 8-8 1-9-9Z"/><path d="m9 12 4 4m2-8 4 5m2-7 3 4"/>',noodles:'<path fill="#eddbc0" d="M5 12h22l-3 15H8Z"/><path fill="#c26748" d="M6 15h20l-1 7H8Z"/><ellipse fill="#e6ad62" cx="16" cy="10" rx="12" ry="4"/><path d="m10 11 3-2 4 2 3-2"/>',sausage:'<path fill="#c96250" d="m7 23 12-17q3-3 6 0 2 2 0 5L13 27q-4 2-6-4Z"/><path d="m8 23 4 3M19 8l5 3m-13 9 6-8"/>',egg:'<path fill="#bc8860" d="M6 20C5 14 12 4 17 4c6 0 11 11 9 17-1 8-18 10-20-1Z"/><path d="m11 13 4 2-1 3 5 1 2 4m-9-1 2 2"/>',corn:'<path fill="#91a562" d="M5 28q1-10 4-12l9 6q-5 6-13 6Z"/><path fill="#e9c465" d="M10 24Q7 19 17 7q5-5 8-2 4 5-6 16-4 5-9 3Z"/><path d="m10 20 7 3m-5-7 8 3m-5-7 8 3m-4-7 5 2m-10 12 9-15"/>',water:'<path fill="#bedbe1" d="M13 5h6v5l3 4 1 11q0 3-3 3h-8q-3 0-3-3l1-11 3-4Z"/><path fill="#6998b0" d="M12 4h8v4h-8Zm-2 13h12v6H10Z"/><path d="M13 20h6"/>',cupWaste:'<path fill="#e8e4d4" d="m6 10 20-1-5 18H11Z"/><ellipse fill="#a8aeb1" cx="16" cy="10" rx="10" ry="3"/><path d="m12 17 6 1-1 5"/>',bowlWaste:'<path fill="#dfac81" d="M3 12h26l-6 14H9Z"/><ellipse fill="#b8a18b" cx="16" cy="12" rx="13" ry="4"/>',cartonWaste:'<path fill="#d4d9c3" d="m4 13 19-6 4 3-1 14-18 3Z"/><path d="m4 13 15 4 8-7m-8 6-8 10"/>',eggWaste:'<path fill="#bd997c" d="m4 16 4 3 3-5 4 5 3-4q-1 14-9 10Z"/><path fill="#d3a779" d="m15 14 5 3 3-6 5 3q0 11-7 10Z"/>',cobWaste:'<path fill="#dec9a3" d="M5 23 19 6q3-2 6 0 1 2-1 5L11 27q-5 2-6-4Z"/><path d="m8 22 7 1m-4-5 7 1m-4-5 7 1"/>'});
SVG.milk='<path fill="#f3f1de" d="M7 10l4-6h12l3 6v16l-5 3-14-3Z"/><path fill="#719db1" d="m7 15 13 2 6-3v7l-6 3-13-3Z"/><path d="m7 10 13 2 6-2m-6 2v5m0 7v4m-9-21 11 1"/><path fill="#fff5e9" d="M13.8 16c-1.3 2-2.2 3.1-2 4.1.5 2.4 3.6 2.2 4 .4.2-1.1-1-3-2-4.5Z"/>';
Object.assign(SVG,{
 tissueXiang:'<path fill="#fafbf2" d="m10 17-2-8 5 1 2-6 5 3 3-1-3 12Z"/><path d="m13 10 3 5 3-7" stroke="#aec3b8"/><path fill="#5ba78f" d="m3 17 19-3 7 3-1 8-18 3-7-4Z"/><path fill="#b3dbbd" d="m3 17 18-3 8 3-19 3Z"/><path d="m10 20 .2 7m3-4q3 2 6-2m0 0q2 1 4-1" stroke="#edf6d9"/>',
 tissueCsoft:'<path fill="#fbfaf5" d="m9 16 1-8 5 2 5-6 3 2-2 10Z"/><path d="m13 10 3 4 4-6" stroke="#b5bac7"/><rect fill="#334c78" x="3" y="15" width="26" height="12" rx="2"/><path fill="#d5c1a3" d="M4 24q6-6 13-3t11-3v3q-5 6-12 2-6-3-12 3Z" stroke="none"/><path d="M8 17h13" stroke="#ece9de"/>',
 cola:'<path fill="#674035" d="M13 6h6v4q4 2 4 6l-1 4 1 6q0 2-3 2h-8q-3 0-3-2l1-6-1-4q0-4 4-6Z"/><path fill="#c54a45" d="M12 3h8v5h-8Zm-2.5 12h13l-1 7h-11Z"/><path fill="#fff0dd" d="M10 19q4 1 7-2 3-2 5-1v1q-3 0-5 3-3 2-7 1Z" stroke="none"/><path d="M12 25h8" stroke="#946457" stroke-width="1"/>',
 lemonSoda:'<path fill="#c0df71" d="M13 6h6v4l4 5v12q-6 3-14 0V15l4-5Z"/><path fill="#f1d368" d="M12 3h8v4h-8Z"/><path fill="#7baa55" d="M9 16h14v8H9Z"/><circle fill="#ffe386" cx="16" cy="19.5" r="4.3"/><path d="m16 16 .2 3.5-3 .5m3-.5 2 2" stroke="#c99b3d" stroke-width="1"/>',
 icedTea:'<path fill="#cf8739" d="M13 7h6v3l3.5 4 .5 12q0 2-3 2h-8q-3 0-3-2l.5-12 3.5-4Z"/><path fill="#a44339" d="M12 3h8v5h-8Z"/><path fill="#f0ce84" d="m9.5 16 13-3 .3 8-13.5 3Z"/><path fill="#657629" d="M13 20q0-5 7-5-1 5-7 5Z"/><path d="m12 22 6-5" stroke="#46613c" stroke-width="1"/>'
});
const icon=kind=>kind==='skydiveDisplay'&&skydiveIcon
  ? '<i class="pack-illustration pack-skydive-icon" aria-hidden="true"><img src="'+skydiveIcon+'" alt="" draggable="false"></i>'
  : '<i class="pack-illustration" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none" stroke="#342b26" stroke-width="1.25" stroke-linejoin="round" stroke-linecap="round">'+(SVG[kind]||'')+'</svg></i>';
const n=value=>value.toLocaleString('zh-CN');
const storageIndex=i=>i>=HOTBAR;
const slotName=i=>storageIndex(i)?'收纳 '+(i-HOTBAR+1)+'号':'快捷栏 '+(i+1)+'号';
const itemType=kind=>ITEMS[kind].category||((ITEMS[kind].form||kind)==='drink'?'drink':'snack');
const operation={move:'已移动物品。',swap:'已交换两个格子。',stack:'已合并同类物品。',split:'已拆出一部分。'};
export function createPackUI({pack,onSelect,onPurchase,onExit,onChange=()=>{}}){
 const dialog=document.createElement('dialog');dialog.id='campus-pack';dialog.setAttribute('aria-labelledby','campus-pack-title');
 dialog.innerHTML=`
  <header class="pack-head"><div><p class="pack-eyebrow">新野一高 · 校园生活</p><h2 id="campus-pack-title"></h2><p class="pack-note"></p></div><button class="pack-close" type="button" autofocus aria-label="关闭">×</button></header>
  <nav class="pack-mobile-tabs" aria-label="商店与背包"><button type="button" data-panel="shop" aria-pressed="true">逛小卖部</button><button type="button" data-panel="bag" aria-pressed="false">我的背包</button></nav>
  <div class="pack-panels">
   <section class="pack-shop" aria-label="小卖部商品" hidden>
     <header class="pack-subhead"><h3>今日货架</h3><span class="pack-wallet" aria-label="余额"></span></header>
     <div class="pack-filters" role="group" aria-label="商品分类"><button type="button" data-filter="all" aria-pressed="true">全部</button><button type="button" data-filter="meal" aria-pressed="false">主食</button><button type="button" data-filter="snack" aria-pressed="false">零食</button><button type="button" data-filter="drink" aria-pressed="false">饮品</button><button type="button" data-filter="supply" aria-pressed="false">日用品</button></div>
     <div class="pack-goods" aria-label="商品"></div>
     <div class="pack-checkout">
       <div class="pack-order"><strong>兑换数量</strong><small class="pack-order-note"></small></div>
       <div class="pack-stepper" role="group" aria-label="兑换数量"><button type="button" class="pack-minus" aria-label="减少数量">−</button><output class="pack-quantity" aria-label="当前数量">1</output><button type="button" class="pack-plus" aria-label="增加数量">+</button></div>
       <button type="button" class="pack-submit"></button>
     </div>
   </section>
   <section class="pack-bag" aria-label="我的背包">
     <div class="mc-item" aria-live="polite"><div class="mc-item-picture" aria-hidden="true"></div><div class="mc-item-text"><small>当前手持</small><strong></strong><span></span></div></div>
     <header class="pack-subhead"><h3>背包</h3><span class="pack-summary" aria-label="收纳使用情况"></span></header>
     <div class="pack-grid" role="group" aria-label="背包收纳，27 格"></div>
     <header class="pack-subhead pack-belt-head"><h3>快捷栏 <span>1–9</span></h3><span class="pack-belt-summary" aria-label="快捷栏使用情况"></span></header>
     <div class="pack-belt-grid" role="group" aria-label="快捷栏，9 格"></div>
     <div class="pack-equipped"></div>
     <div class="pack-bag-actions" aria-label="背包操作"><button type="button" class="pack-move" aria-pressed="false">移动</button><button type="button" class="pack-split">拆半</button><button type="button" class="pack-favorite" aria-pressed="false">收藏</button><button type="button" class="pack-sort">整理</button></div>
     <p class="pack-instructions">点收纳里的物品后再点目标格，也可拖动。点快捷栏或按 1–9 切换手持；右键拆半，Shift + 点击在两区快移。</p>
   </section>
  </div>
  <footer class="pack-feedback" aria-live="polite" role="status"></footer>`;
 document.body.append(dialog);
 const $=s=>dialog.querySelector(s),grid=$('.pack-grid'),belt=$('.pack-belt-grid'),goods=$('.pack-goods'),feedback=$('.pack-feedback');
 const bagSlots=[];
 const strip=document.createElement('div');strip.id='campus-hotbar';strip.hidden=true;strip.setAttribute('aria-label','物品快捷栏');document.body.append(strip);
 const cards=new Map();
 let shop=null,walking=false,filter='all',picked=null,qty=1,moveFrom=null,dragFrom=null,hoverTarget=null,bagFocus=pack.selection;
 const contents=(i,s)=>(storageIndex(i)?'':'<kbd aria-hidden="true">'+(i+1)+'</kbd>')+
  (s?icon(s.kind)+'<b aria-hidden="true">'+s.qty+'</b>'+(s.fav?'<span class="pack-star" aria-hidden="true">★</span>':''):'');
 const emptyHand='<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M7 15h3v-5h3V6h4v6h2V8h4v7h2v-4h3v13l-6 5H12l-5-6-4-5v-3z" fill="#b5b5ad" stroke="#3d3c39" stroke-width="1.5" stroke-linejoin="round"/><path d="M13 12v6m5-5v5m5-3v5" stroke="#696861" stroke-width="1.4"/></svg>';
 function say(message=''){feedback.textContent=message}
 function setPanel(name){
  dialog.dataset.panel=name;
  for(const b of dialog.querySelectorAll('[data-panel]'))b.setAttribute('aria-pressed',String(b.dataset.panel===name));
 }
 function shopInfo(){
  if(!shop||!picked)return {limit:0,cost:0,problem:'请选择商品'};
  const stock=shop.left[picked],unit=ITEMS[picked].cost,capacity=pack.capacity(picked),afford=Math.floor(pack.credits/unit);
  const limit=Math.min(stock,capacity,afford);
  const problem=stock===0?'已售完':capacity===0?'背包没有空间':afford===0?'校园币不足':'';
  return {limit,cost:unit*qty,problem};
 }
 function updateShop(){
  if(!shop)return;
  $('.pack-wallet').textContent=n(pack.credits)+' 校园币';
  for(const [kind,card] of cards){
   const shown=filter==='all'||itemType(kind)===filter,left=shop.left[kind];
   card.hidden=!shown;
   card.setAttribute('aria-pressed',String(picked===kind));
   card.dataset.sold=String(left===0);
   card.querySelector('.pack-stock').textContent=left===Infinity?'不限量':left?'剩 '+left:'已售完';
  }
  const {limit,problem}=shopInfo();qty=Math.max(1,Math.min(qty,limit));
  const cost=picked?ITEMS[picked].cost*qty:0;
  $('.pack-order-note').textContent=problem||(limit===1?'还可兑换 1 件':'最多可选 '+limit+' 件');
  $('.pack-quantity').value=qty;
  $('.pack-minus').disabled=qty<=1;$('.pack-plus').disabled=qty>=limit;
  const buy=$('.pack-submit');buy.textContent=problem||('兑换 · '+n(cost)+' 币');
  buy.setAttribute('aria-disabled',String(!!problem));
 }
 function actionButtons(slots){
  const item=slots[moveFrom??bagFocus],move=$('.pack-move'),star=$('.pack-favorite');
  move.textContent=moveFrom===null?'移动':'取消移动';
  move.setAttribute('aria-pressed',String(moveFrom!==null));move.disabled=!item&&moveFrom===null;
  $('.pack-split').disabled=!(item?.qty>1);star.disabled=!item;
  star.setAttribute('aria-pressed',String(!!item?.fav));star.textContent=item?.fav?'取消收藏':'收藏';
 }
 function rememberFocus(i){
   bagSlots[bagFocus].tabIndex=-1;bagFocus=i;bagSlots[i].tabIndex=0;
   actionButtons(pack.inspect());
 }
 function update(){
  drawStrip();if(!dialog.open)return;
  const slots=pack.inspect();
  $('.pack-summary').textContent=slots.slice(HOTBAR).filter(Boolean).length+' / '+STORAGE+' 格';
  $('.pack-belt-summary').textContent=slots.slice(0,HOTBAR).filter(Boolean).length+' / '+HOTBAR+' 格';
  for(let i=0;i<SLOTS;i++){
   const slot=slots[i],el=bagSlots[i],html=contents(i,slot),source=moveFrom===i;
   if(el.renderedContents!==html){el.innerHTML=html;el.renderedContents=html;}
   el.draggable=!!slot;el.dataset.occupied=String(!!slot);
   el.classList.toggle('pack-source',source);
   const label=slotName(i)+(slot?'：'+ITEMS[slot.kind].name+' ×'+slot.qty+(slot.fav?'，已收藏':''):'：空');
   el.setAttribute('aria-label',label);el.title=label;
   el.setAttribute('aria-pressed',String(storageIndex(i)?source:i===pack.selection));
  }
  const current=slots[pack.selection];
  if(!shop){
   const hand=$('.mc-item-picture'),asset=current?current.kind:'';
   if(hand.dataset.kind!==asset){hand.innerHTML=current?icon(asset):emptyHand;hand.dataset.kind=asset;}
   $('.mc-item-text strong').textContent=current?ITEMS[current.kind].name:'空手';
   $('.mc-item-text span').textContent='快捷栏 '+(pack.selection+1)+'号'+(current?' · 数量 '+current.qty+(current.fav?' · 已收藏':''):' · 未放置物品');
  }
  $('.pack-equipped').textContent=moveFrom!==null?slotName(moveFrom)+'已选，点另一格放下':current?'手持  ·  '+ITEMS[current.kind].name+' ×'+current.qty:'手持  ·  空手';
  actionButtons(slots);updateShop();
 }
 function apply(result){
  if(result.ok){onChange();say(operation[result.action]||'已更新背包。');}
  else say(result.reason);
  update();
 }
 function removeHighlight(){if(hoverTarget!==null)bagSlots[hoverTarget].classList.remove('pack-target');hoverTarget=null;}
 for(let i=0;i<SLOTS;i++){
  const b=document.createElement('button');b.className='pack-slot';b.type='button';b.dataset.slot=String(i);
  b.tabIndex=i===bagFocus?0:-1;
  b.onfocus=()=>rememberFocus(i);
  b.onclick=e=>{
   rememberFocus(i);
   if(e.shiftKey){moveFrom=null;apply(pack.quickMove(i));return;}
   if(moveFrom!==null){const from=moveFrom;moveFrom=null;if(i!==from)apply(pack.transfer(from,i));else {say('已取消移动。');update();}return;}
   if(storageIndex(i)){if(pack.inspect()[i]){moveFrom=i;say('点目标格放下物品。');}else say();update();return;}
   onSelect(i,false);say();update();
  };
  b.oncontextmenu=e=>{e.preventDefault();rememberFocus(i);moveFrom=null;apply(pack.split(i));};
  b.ondragstart=e=>{
   if(!pack.inspect()[i]){e.preventDefault();return;}
   rememberFocus(i);dragFrom=i;moveFrom=i;
   e.dataTransfer.setData('text/plain',String(i));e.dataTransfer.effectAllowed='move';
   requestAnimationFrame(update);
  };
  b.ondragover=e=>{
   if(dragFrom===null||dragFrom===i)return;
   e.preventDefault();e.dataTransfer.dropEffect='move';
   if(hoverTarget!==i){removeHighlight();hoverTarget=i;b.classList.add('pack-target');}
  };
  b.ondragleave=()=>{if(hoverTarget===i)removeHighlight();};
  b.ondrop=e=>{
   e.preventDefault();const from=dragFrom;dragFrom=moveFrom=null;removeHighlight();
   if(from!==null){rememberFocus(i);apply(pack.transfer(from,i));}
  };
  b.ondragend=()=>{dragFrom=moveFrom=null;removeHighlight();update();};
  b.onkeydown=e=>{
   const d={ArrowUp:-HOTBAR,ArrowDown:HOTBAR,ArrowLeft:-1,ArrowRight:1}[e.key];
   if(d){
    e.preventDefault();e.stopPropagation();
    // On-screen order: storage rows, then the shortcut row. Slot IDs stay unchanged.
    const displayIndex=storageIndex(i)?i-HOTBAR:i+STORAGE,k=(displayIndex+d+SLOTS)%SLOTS;
    bagSlots[k<STORAGE?k+HOTBAR:k-STORAGE].focus();
   }
  };
  bagSlots.push(b);(storageIndex(i)?grid:belt).append(b);
 }
 $('.pack-move').onclick=()=>{
  moveFrom=moveFrom===null?bagFocus:null;
  say(moveFrom===null?'已取消移动。':'选择目标格来移动、交换或叠放。');update();bagSlots[bagFocus].focus();
 };
 $('.pack-split').onclick=()=>{const from=moveFrom??bagFocus;moveFrom=null;apply(pack.split(from));};
 $('.pack-favorite').onclick=()=>{
  const from=moveFrom??bagFocus;moveFrom=null;
  const v=pack.favorite(from);if(v!==null)say(v?'已收藏。整理会保留原位。':'已取消收藏。');update();
 };
 $('.pack-sort').onclick=()=>{moveFrom=null;pack.sort();onChange();say('已整理收纳，快捷栏和收藏格保持不变。');update()};
 for(const btn of dialog.querySelectorAll('[data-panel]'))btn.onclick=()=>setPanel(btn.dataset.panel);
 for(const btn of dialog.querySelectorAll('[data-filter]'))btn.onclick=()=>{
  filter=btn.dataset.filter;
  for(const b of dialog.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(b===btn));
  const shown=[...cards.keys()].filter(k=>filter==='all'||itemType(k)===filter);
  if(!shown.includes(picked)){picked=shown.find(k=>shop.left[k]>0)??shown[0]??null;qty=1;}
  say();updateShop();
 };
 $('.pack-minus').onclick=()=>{qty--;updateShop()};
 $('.pack-plus').onclick=()=>{qty++;updateShop()};
 $('.pack-submit').onclick=()=>{
  const {problem}=shopInfo();
  if(problem){say(problem+'。');return}
  const result=onPurchase(shop,picked,qty);say(result.message);if(result.ok)qty=1;update();
 };
 function open(which){
  if(dialog.open)return false;
  shop=which;
  rememberFocus(pack.selection);
  goods.replaceChildren();cards.clear();say();moveFrom=dragFrom=null;filter='all';qty=1;
  dialog.classList.toggle('has-shop',!!shop);$('.pack-shop').hidden=!shop;setPanel(shop?'shop':'bag');
  $('#campus-pack-title').textContent=shop?shop.name.split(' · ')[0]:'我的背包';
  $('.pack-note').textContent=shop?'本局校园币兑换，不涉及真实支付。':'收纳 27 格，快捷栏 9 格。';
  for(const btn of dialog.querySelectorAll('[data-filter]'))btn.setAttribute('aria-pressed',String(btn.dataset.filter==='all'));
  picked=shop?Object.keys(shop.left).find(k=>shop.left[k]>0)??Object.keys(shop.left)[0]??null:null;
  if(shop)for(const kind of Object.keys(shop.left)){
   const m=ITEMS[kind],b=document.createElement('button');b.className='pack-product';b.type='button';b.dataset.kind=kind;
   b.innerHTML=icon(kind)+'<span class="pack-product-copy"><strong>'+m.name+'</strong><small><span class="pack-price">'+m.cost+' 币</span><span class="pack-stock"></span></small></span>';
   b.onclick=()=>{picked=kind;qty=1;say();updateShop()};cards.set(kind,b);goods.append(b);
  }
  dialog.showModal();update();return true;
 }
 // Reuse the nine controls: selecting or eating doesn't discard keyboard focus.
 const hotSlots=[];
 for(let i=0;i<HOTBAR;i++){
   const c=document.createElement('button');c.type='button';c.className='pack-hot-slot';c.dataset.slot=String(i);
   c.onclick=()=>{onSelect(i,false);flash();document.querySelector('#campus')?.focus({preventScroll:true});};
   strip.append(c);hotSlots.push(c);
 }
 function drawStrip(){
  for(const [i,s] of pack.inspect().slice(0,HOTBAR).entries()){
   const c=hotSlots[i],selected=i===pack.selection,entry=s?s.kind+':'+s.qty:'';
   if(c.renderedEntry!==entry){
    c.innerHTML='<kbd aria-hidden="true">'+(i+1)+'</kbd>'+(s?icon(s.kind)+'<b aria-hidden="true">'+s.qty+'</b>':'<i class="pack-notch" aria-hidden="true"></i>');
    const label=(i+1)+'号：'+(s?ITEMS[s.kind].name+' ×'+s.qty:'空格');
    c.title=label;c.setAttribute('aria-label',label);c.dataset.occupied=String(!!s);c.renderedEntry=entry;
   }
   c.classList.toggle('current',selected);c.setAttribute('aria-pressed',String(selected));
  }
 }
 function setWalkVisible(on){
  on=!!on&&!dialog.open;
  if(walking===on)return;
  walking=on;strip.hidden=!on;if(on)drawStrip();
 }
 function flash(){drawStrip();if(walking&&!dialog.open)strip.hidden=false;}
 $('.pack-close').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();}});
 dialog.addEventListener('keydown',e=>{
  if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
  if(e.code==='KeyZ'){e.preventDefault();e.stopPropagation();$('.pack-sort').click();}
  else if(e.code==='Escape'&&moveFrom!==null){e.preventDefault();e.stopPropagation();moveFrom=null;say('已取消移动。');update();}
  else if(/^Digit[1-9]$/.test(e.code)){moveFrom=null;rememberFocus(Number(e.code.at(-1))-1);update();}
 });
 dialog.addEventListener('close',()=>{if(dialog.open)return;shop=null;moveFrom=dragFrom=null;removeHighlight();onExit();});
 return {open,update,flash,setWalkVisible,get active(){return dialog.open},close(){if(dialog.open)dialog.close();}};
}
