import assert from 'node:assert/strict';
import {Scene,Raycaster,Vector3,PerspectiveCamera} from 'three';
import {campus} from './src/campus.js';
import {createSeatPicker} from './src/seating.js';
import {spots,maps,fromMap,mapFrame} from './src/navigation.js';
import {courtGate,eastGate,northWall,halls,entryDisplay,displayCeiling} from './src/site-plan.js';
import {podium19,teacherDesk19} from './src/class19.js';
import {fieldAccess,eastFence,westFence,northFence,southFence,fenceHeight} from './src/field-access.js';

// Geometry-only smoke test. Texture drawing is covered by a real browser.
const noop=()=>{};
const gradient=()=>({addColorStop:noop});
const pen=new Proxy({
  createRadialGradient:gradient,createLinearGradient:gradient,
  measureText:text=>({width:[...text].length*9.6}),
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
// Shared boundary, labels and pedestrian approaches from the annotated plan.
const canvas=document.createElement('canvas');
const renderMap=maps(world.plans,canvas,canvas);
renderMap(false,0,-90,0,0);renderMap(true,0,-90,0,0);
for(const [x,z,name] of [[146,-17.5,'千喜鹤新餐厅'],[218,-125,'学生餐厅'],[eastGate,6,'东大门'],
  [-220,courtGate,'篮球场'],[109,-225,'崇新楼'],[72,-99,'高三（19）班']]){
  const point=fromMap((x-mapFrame.x)/mapFrame.w,(z-mapFrame.z)/mapFrame.d);
  assert.equal(spots[renderMap.hit(...point)]?.name,name);
}
for(const p of world.plans.filter(p=>['building','red'].includes(p.kind))){
  assert.ok(p.z-p.d/2>northWall,'校舍不应越过北墙');
}
for(const {x,z,w,d} of Object.values(halls)){
  assert.ok(world.plans.some(p=>p.kind==='building'&&p.x===x&&p.z===z&&p.w===w&&p.d===d));
  assert.ok(world.obstacleHeight(x,z)>12);
}
assert.equal(world.obstacleHeight(0,northWall),Infinity);
assert.ok(world.obstacleHeight(59,-43.6)>=2.7);
for(let z=12;z>=-86;z-=.25)assert.ok(world.clear(eastGate,z),'东大门主路应畅通');
for(let x=-154;x>=-175;x-=.25)for(const t of [-1,0,1])
  assert.ok(world.clear(x,courtGate+t),'篮球场门扇间留出步行通道');
assert.ok(!world.clear(-168,courtGate+4));
for(const [x,z] of [[190.5,-125],[146,-29.5],[55,-142]]){
  assert.ok(world.clear(x,z)&&world.walkHeight(x,z)>.4,'台阶缺少可走的顶面');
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
// The four glyphs must remain in front of the irregular face of the stone.
const normal=new Vector3(Math.sin(-.49),0,Math.cos(-.49));
for(const y of [.72,1.22,1.71,2.2]){
  const eye=new Vector3(59,y,-43.6).addScaledVector(normal,2);
  const hit=new Raycaster(eye,normal.clone().negate(),0,2).intersectObjects(scene.children,true)[0];
  assert.ok(hit&&Math.abs(hit.distance-1.30)<.005,'百年树人题字不能被石面遮挡');
}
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
// A camera-documented staircase and waist-high stone screens, not
// a wall across the actual colonnade. Each bay can still be reached.
for(const x of [63,81,99,117,135,153]){
  for(let z=-50.8;z< -46.6;z+=.10)assert.ok(world.clear(x,z),'崇礼楼台阶可通行 '+x);
  assert.ok(world.walkHeight(x,-49.608)>.1,'台阶地面缺少高度');
}
assert.ok(!world.clear(69,-49.8),'photo-documented masonry bays alternate with steps');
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
const {x:displayX,z:displayZ,yaw:displayYaw}=entryDisplay;
assert.ok(world.clear(displayX,displayZ),'双柱之间保留步行空间');
for(const side of [-1,1]){
  const px=displayX+side*2.72*Math.cos(displayYaw);
  const pz=displayZ-side*2.72*Math.sin(displayYaw);
  assert.ok(!world.clear(px,pz),'大屏柱脚应有碰撞');
  assert.ok(displayCeiling(displayX+side*5.1*Math.cos(displayYaw),
    displayZ-side*5.1*Math.sin(displayYaw))>entryDisplay.top,'飞行不可穿过屏幕两端');
}
assert.equal(displayCeiling(displayX,displayZ+2),0);
for(let x=2;x<30;x+=.24)assert.ok(world.clear(x,-34.4),'入校横路应畅通');
const {notice,stones,pole,walk:[cx,cz,yaw,pitch]}=entryDisplay;
const photo=new PerspectiveCamera(70,1706/1278,.055,500);
photo.position.set(cx,1.57,cz);
photo.rotation.set(pitch,yaw,0,'YXZ');photo.updateMatrixWorld();
function pixelX(x,y,z){return (new Vector3(x,y,z).project(photo).x+1)*853}
function boardPoint(u,d=0){
  return [notice.x+u*Math.cos(notice.yaw)+d*Math.sin(notice.yaw),
    notice.z-u*Math.sin(notice.yaw)+d*Math.cos(notice.yaw)];
}
for(let u=-2*notice.step;u<=2*notice.step;u+=.1){
  assert.ok(!world.clear(...boardPoint(u)),'左侧宣传栏不可穿过');
  assert.ok(world.clear(...boardPoint(u,1.2)),'宣传栏前应留出通道');
}
for(let x=2.5;x<16.5;x+=.1)assert.ok(world.clear(x,-36.895),'石球后方留通道 x='+x);
assert.ok(!world.clear(...pole));
assert.equal(stones.length,6);
// DS01: the row of cases recedes behind the granite balls, with its
// near projected end overlapping the edge of the screen, not a second island.
assert.ok(Math.abs((notice.yaw-entryDisplay.yaw)-Math.PI/2)<.07,'展板沿同一灌木近垂直于大屏');
const edge=Array.from({length:5},(_,i)=>boardPoint((i-2)*notice.step));
for(const [x,z] of edge){
  assert.ok(x>8&&x<11.5&&z< -37&&z>=-45.80,'四联告示牌在大屏同侧且位于石球之后');
  assert.ok(world.walkHeight(x,z)>0,'牌脚落在窄砖带上');
}
for(let x=-19;x<=-10;x+=.2)assert.ok(world.clear(x,-35.825),'西侧旧栏原位置不留碰撞');
for(let z=-34;z>=-48;z-=.25){
  for(const x of [-5,0,1.5,6.3])assert.ok(world.clear(x,z),'中轴通路畅通 '+x+','+z);
}
// Original photo remains the registration for the stones.
for(const [i,[x,z]] of stones.entries()){
  assert.ok(!world.clear(x,z)&&world.walkHeight(x,z)>0,'石球应落在铺砖上并有碰撞');
  assert.ok(world.clear(x-1,z),'相邻石球之间可步行');
  const u=pixelX(x,.45,z);
  assert.ok(Math.abs(u-[632,662,695,738,791,844][i])<13,'石球沿路缘排列');
}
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
