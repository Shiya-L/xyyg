import assert from 'node:assert/strict';
import {Scene} from 'three';
import {campus} from './src/campus.js';
import {spots} from './src/navigation.js';
import {podium19,teacherDesk19} from './src/class19.js';
import {fieldAccess,eastFence,westFence,northFence,southFence,fenceHeight} from './src/field-access.js';

// Geometry-only smoke test. Texture drawing is covered by a real browser.
const noop=()=>{};
const gradient=()=>({addColorStop:noop});
const pen=new Proxy({
  createRadialGradient:gradient,createLinearGradient:gradient,
  getImageData:()=>({data:new Uint8ClampedArray(0)})
},{get:(o,k)=>o[k]??noop});
globalThis.window={matchMedia:()=>({matches:false})};
globalThis.document={createElement:()=>({getContext:()=>pen})};
const scene=new Scene();
const world=campus(scene);
const fields=world.plans.filter(p=>p.kind==='field');
const courts=world.plans.filter(p=>p.kind==='court');
assert.equal(fields.length,1,'small map must show exactly one track');
assert.equal(courts.length,1,'hard courts must be shown as one group');
assert.ok(fields[0].x<0&&courts[0].z<fields[0].z,'west track and northern hard courts');
const sportNames=[];
scene.traverse(o=>{if(/操场|田径场|篮球场/.test(o.name))sportNames.push(o.name)});
assert.deepEqual(sportNames.sort(),['田径场','篮球场'].sort(),'3D scene sports grounds must match the map');
for(const spot of spots){
  assert.ok(world.clear(...spot.walk),spot.name+' 的步行起点受阻');
}
for(const doorX of [-78.55,-69.45]){
  for(let z=-68;z< -54;z+=.1)assert.ok(world.clear(doorX,z),'教室门口或过道受阻 '+doorX+', '+z);
}
for(const x of [73.45,82.55]){
  assert.ok(!world.clear(x,-104.9), "19 north wall should be closed");
  for(let z=-99.1;z< -90;z+=.05)assert.ok(world.clear(x,z),'19 班门口受阻 '+x+', '+z);
}
const deskX=84-teacherDesk19.x,deskZ=-99-teacherDesk19.z*12/11.5;
assert.ok(!world.clear(deskX,deskZ),'19 teacher desk must be solid');
assert.ok(world.clear(deskX,-98.9),'19 platform centre remains walkable');
assert.ok(Math.abs(world.walkHeight(deskX,-98.9)-(.145+podium19.rise))<.001,'walk up to the 19 platform surface');
assert.ok(Math.abs(world.walkHeight(81,-98.85)-.142)<.001,'19 floor remains below the platform');
assert.ok(world.walkHeight(82.55,-106)===0,'desk step must not spill into the corridor');
for(let x=48;x<83;x+=.1)assert.ok(world.clear(x,-106.4),'崇学楼走廊受阻 '+x);
const net=scene.getObjectByName('绿色菱形围网');
assert.ok(net?.isInstancedMesh&&net.count>100,'weather-resistant mesh should be drawn around the field');
assert.ok(world.plans.some(p=>p.kind==='fence'),'outline is drawn on the map');
for(const {z} of fieldAccess){
  for(let x=-204;x<=-145;x+=.25){
    for(const edge of [-1.9,0,1.9])assert.ok(world.clear(x,z+edge),'open sports approach blocked at '+x+', '+(z+edge));
  }
}
for(const [x,z] of [[eastFence,-97],[westFence,-108],[-222,northFence],[-218,southFence]]){
  assert.ok(!world.clear(x,z),'a solid mesh section did not block walking');
  assert.ok(Math.abs(world.obstacleHeight(x,z)-(fenceHeight+.25))<.001,'net should not turn into a high invisible flight wall');
}
const gate=spots[1].walk;
for(let s=0;s<29;s+=.1){
  assert.ok(world.clear(gate[0]-s*Math.sin(gate[2]),gate[1]-s*Math.cos(gate[2])),'校门入口受阻');
}
// Four-direction flood fill at 25 cm resolution. Each target is tested from
// the same entrance, so a changed wall cannot silently seal a courtyard.
const scale=4, W=610*scale,H=480*scale,count=W*H;
const cells=new Uint8Array(count),queue=new Int32Array(count);
const point=(x,z)=>Math.round((x+290)*scale)+W*Math.round((z+450)*scale);
let head=0,tail=0;
function visit(i){
  if(i<0||i>=count||cells[i])return;
  cells[i]=1;
  if(world.clear((i%W)/scale-290,Math.floor(i/W)/scale-450)){
    queue[tail++]=i;cells[i]=2;
  }
}
visit(point(...gate));
while(head<tail){
  const i=queue[head++];visit(i+1);visit(i-1);visit(i+W);visit(i-W);
}
for(const spot of spots)assert.equal(cells[point(...spot.walk)],2,spot.name+' 与校门不连通');
world.wave(0);world.night(true);world.night(false);
scene.traverse(o=>{
  if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite));
});
console.log('通过 '+spots.length+' 个步行落脚点、校门入口、两间教室四处门洞和步行连通性检查。');
