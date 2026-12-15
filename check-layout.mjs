import assert from 'node:assert/strict';
import {Scene,Raycaster,Vector3} from 'three';
import {campus} from './src/campus.js';
import {createSeatPicker} from './src/seating.js';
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
scene.updateMatrixWorld(true);
// From the classroom, the front opening must lead through to the south gallery.
const throughFront=(x,y)=>new Raycaster(new Vector3(x,y,-94),new Vector3(0,0,1),0,2)
  .intersectObjects(scene.children,true);
assert.equal(throughFront(82.55,1.6).length,0,'19 班前门应能从室内直接走出');
const transom=throughFront(82.93,3.06);
assert.ok(transom.length && transom.every(hit=>hit.object.material.transparent),
  '19 班前门上方应透过玻璃看到外廊，班牌不能遮挡');
assert.ok(throughFront(82.55,3.06).some(hit=>!hit.object.material.transparent),
  '19 班前门亮窗应有中挺');
const westBridge=world.plans.find(p=>p.kind==='building'&&Math.abs(p.x+61.35)<.01&&Math.abs(p.z+164.7)<.01);
assert.ok(westBridge&&westBridge.d>26,'探微楼与致理楼之间的连廊应计入地图和飞行边界');
assert.equal(world.clear(-61.35,-164.7),false,'未确认首层通道，保留连廊基座碰撞');
const westPoint=spots.find(s=>s.name==='探微楼与致理楼');
assert.ok(westPoint.walk[0]>westBridge.x&&westPoint.walk[2]===Math.PI/2,'从广场向西看连廊');
const lookingWest=y=>new Raycaster(new Vector3(-55,y,-162.6),new Vector3(-1,0,0),0,11).intersectObjects(scene.children,true);
assert.equal(lookingWest(13.91).length,0,'上层连廊应当透空');
assert.ok(lookingWest(16.13).length>0,'上层连廊题字横梁缺失');
for(const z of [-99,-58]){
  const wing=world.plans.find(p=>p.kind==='building'&&p.x===109&&Math.abs(p.z-z-1.2)<.001);
  assert.ok(wing&&Math.abs(wing.d-14.4)<.001,'南外廊应计入地图及飞行边界');
  for(let x=58;x<146;x+=.1){
    assert.ok(world.clear(x,z+7.47),'南廊受阻 '+x);
    assert.ok(world.walkHeight(x,z+7.47)>.15,'南廊缺少地面');
  }
  assert.ok(!world.clear(84,z+8.2),'廊柱应有碰撞');
  assert.ok(world.clear(120,z-7.47),'北侧不应残留廊柱');
  // Look at actual rendered geometry from both sides on the second storey.
  // A swapped balcony would hit its parapet instead of the north window.
  const cast=(x,y,side)=>new Raycaster(new Vector3(x,y,z+side*9),
    new Vector3(0,0,-side),0,3.1).intersectObjects(scene.children,true)[0];
  const pane=cast(95.5,6.11,-1);
  assert.ok(pane?.object.material.map&&Math.abs(pane.point.z-(z-6.09))<.01,'北面应直接看见教室窗玻璃');
  const rail=cast(97.2,4.66,1);
  assert.ok(rail&&rail.point.z>z+8,'南侧应先看见走廊栏板');
}
for(const x of [73.45,82.55]){
  assert.ok(!world.clear(x+.86,-92.48),'外开的门扇应有碰撞');
  assert.ok(world.clear(x+.86,-93.61),'室内不应残留门扇碰撞');
}
assert.equal(world.obstacleHeight(118,-66.86),2.38);
assert.equal(world.obstacleHeight(102,-67.03),.53);
assert.equal(world.obstacleHeight(74,-107.55),2.7);
assert.ok(world.clear(122,-91.55),'车棚不应占用崇学楼南廊');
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
// Each modelled chair must be selectable from at least one reachable bit of aisle.
const pickSeat=createSeatPicker(world.seatRooms);
assert.deepEqual(world.seatRooms.map(r=>r.seats.length).sort((a,b)=>a-b),[48,58]);
let checkedSeats=0;
for(const room of world.seatRooms)for(const seat of room.seats){
  let approach;
  for(let radius=.48;radius<2.31&&!approach;radius+=.16)for(let a=0;a<2*Math.PI;a+=Math.PI/24){
    const x=seat.x+radius*Math.cos(a),z=seat.z+radius*Math.sin(a);
    if(x<=room.x0||x>=room.x1||z<=room.z0||z>=room.z1||!world.clear(x,z)||cells[point(x,z)]!==2)continue;
    const eye=world.walkHeight(x,z)+1.57, yaw=Math.atan2(x-seat.x,z-seat.z);
    const pitch=Math.atan2(seat.top-eye,radius);
    if(pickSeat({x,z,yaw,pitch},eye)===seat){approach={x,z,yaw,pitch};break}
  }
  assert.ok(approach,seat.id+' must be aimable from a reachable aisle');
  checkedSeats++;
}
assert.equal(pickSeat({x:0,z:0,yaw:0,pitch:0},1.57),null);
console.log('Seat aiming: '+checkedSeats+' modelled chairs checked from walkable aisles.');

world.wave(0);world.night(true);world.night(false);
scene.traverse(o=>{
  if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite));
});
console.log('通过 '+spots.length+' 个步行落脚点、校门入口、两间教室四处门洞和步行连通性检查。');
