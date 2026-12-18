import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GROCERIES,SHOP_STOCK,purchaseShelfItem} from './src/campus-groceries.js';
import {ITEMS,createInventory,INVENTORY_SLOTS} from './src/campus-inventory.js';
const data=name=>JSON.parse(readFileSync(new URL('./src/assets/'+name,import.meta.url),'utf8'));
const {groups}=data('campus-grocery-meshes.json'),restock=data('campus-shop-restock-meshes.json');
const add=['tissueXiang','tissueCsoft','cola','lemonSoda','icedTea'],supplies=add.slice(0,2),drink=add.slice(2);
assert.deepEqual(Object.keys(SHOP_STOCK),['indoor']);
const shelf=SHOP_STOCK.indoor;
assert.equal(Object.keys(shelf).length,17);
assert.equal(GROCERIES.water.name,'瓶装矿泉水');
assert.equal(GROCERIES.lemonSoda.name,'雪碧');
for(const item of ['burger','yogurt','water','juice',...add])assert.ok(shelf[item]>0);
for(const id of Object.keys(shelf)){assert.ok(GROCERIES[id]);assert.equal(shelf[id],Infinity);}
for(const id of add){
 const parts=Object.entries(restock.groups[id]);
 assert.ok(parts.length>=3,id+' missing actual model materials');
 for(const [mat,{pos,idx}] of parts){
  assert.match(restock.palette[mat],/^[0-9a-f]{6}$/i);
  const p=Buffer.from(pos,'base64'),i=Buffer.from(idx,'base64');
  assert.ok(p.length>=18&&p.length%6===0&&i.length>=6&&i.length%6===0);
  for(let n=0;n<i.length;n+=2) assert.ok(i.readUInt16LE(n)<p.length/6);
 }
}
for(const [id,d] of Object.entries(GROCERIES)){
 const p=createInventory();
 assert.ok(d.cost>0&&shelf[id]>0);
 assert.ok(groups[id]||restock.groups[id]);
 assert.ok(p.purchase(id).ok);
 assert.equal(p.credits,50-d.cost);
 assert.equal(p.kind(),id);
 if(supplies.includes(id)){
  assert.equal(d.form,'supply');assert.equal(d.category,'supply');
  assert.equal(d.stamina,0);assert.equal(d.waste,null);
  const dest=12;assert.ok(p.transfer(0,dest).ok);
  assert.equal(p.inspect()[dest].kind,id);assert.equal(p.credits,50-d.cost);
 }else{
  assert.ok(d.stamina>0&&ITEMS[d.waste]);
  p.replace(0,d.waste);assert.equal(p.kind(),d.waste);
  assert.ok(['wrapper','bottle'].includes(d.waste)||groups[d.waste]);
  if(drink.includes(id)){assert.equal(d.form,'drink');assert.equal(d.waste,'bottle');}
 }
}
console.log('17 store items, 5 Blender model groups, 2 non-consumable supplies, and all purchases, slot transfers and drink packaging passed.');
const player=createInventory(),peer=createInventory(),left={...shelf},playerStock={...shelf};
assert.ok(purchaseShelfItem(player,left,'water',9).ok);
assert.deepEqual(player.inspect().filter(Boolean),[{kind:'water',qty:8},{kind:'water',qty:1}]);
assert.equal(player.credits,32);assert.equal(peer.credits,50);assert.equal(left.water,Infinity);assert.equal(playerStock.water,Infinity);
assert.ok(purchaseShelfItem(player,left,'water',16).ok);assert.equal(player.credits,0);
assert.deepEqual(player.inspect().filter(Boolean).map(s=>s.qty),[8,8,8,1]);
const state=player.inspect();for(const qty of [1,0,NaN,Infinity,1.2,Number.MAX_SAFE_INTEGER])assert.ok(!purchaseShelfItem(player,left,'water',qty).ok);
assert.deepEqual(player.inspect(),state);assert.equal(left.water,Infinity);
const full=createInventory(),finite={water:2};full.applyLocalText('/show me the money');
assert.ok(!purchaseShelfItem(full,finite,'water',3).ok);assert.equal(finite.water,2);
assert.ok(!purchaseShelfItem(full,finite,'notAnItem',1).ok);
assert.ok(purchaseShelfItem(full,finite,'water',2).ok);assert.equal(finite.water,0);
assert.ok(!purchaseShelfItem(full,finite,'water',1).ok);
assert.ok(purchaseShelfItem(full,left,'water',INVENTORY_SLOTS*8-2).ok);
assert.deepEqual(full.inspect().map(s=>s.qty),Array(INVENTORY_SLOTS).fill(8));
const bal=full.credits;assert.ok(!purchaseShelfItem(full,left,'water',1).ok);assert.equal(full.credits,bal);assert.equal(left.water,Infinity);
assert.equal(ITEMS.trinket.max,1);
console.log('Unlimited and finite stock, atomic checkout, scoped wallets, and the 288-item capacity with eight per slot passed.');
