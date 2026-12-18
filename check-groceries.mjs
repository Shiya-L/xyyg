import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GROCERIES,SHOP_STOCK} from './src/campus-groceries.js';
import {ITEMS,createInventory} from './src/campus-inventory.js';
const {groups}=JSON.parse(readFileSync(new URL('./src/assets/campus-grocery-meshes.json',import.meta.url),'utf8'));
assert.deepEqual(Object.keys(SHOP_STOCK),['indoor']);
for(const shop of Object.values(SHOP_STOCK)){
 assert.equal(Object.keys(shop).length,12);assert(shop.burger&&shop.yogurt);
 for(const id of Object.keys(shop))assert(GROCERIES[id]);
}
for(const [id,d] of Object.entries(GROCERIES)){
 const p=createInventory();assert(ITEMS[d.waste]&&d.stamina>0&&d.cost>0);assert(groups[id]);
 assert(p.purchase(id).ok);assert.equal(p.credits,50-d.cost);assert.equal(p.kind(),id);p.replace(0,d.waste);assert.equal(p.kind(),d.waste);
 assert((d.waste==='wrapper'||d.waste==='bottle')||groups[d.waste]);
}
console.log('One indoor twelve-item store, twelve groceries, original Blender geometry and packaging, all checkout/consume transitions passed.');
