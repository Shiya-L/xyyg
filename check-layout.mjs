import assert from 'node:assert/strict';
import {Scene,Raycaster,Vector3,PerspectiveCamera} from 'three';
import {campus} from './src/campus.js';
import {createSeatPicker} from './src/seating.js';
import {spots,maps,fromMap,mapFrame} from './src/navigation.js';
import {courtGate,eastGate,northWall,halls,entryDisplay,entryPlanting,displayCeiling} from './src/site-plan.js';
import {podium19,teacherDesk19} from './src/class19.js';
import {fieldAccess,eastFence,westFence,northFence,southFence,fenceHeight,athletics,athleticsShiftX} from './src/field-access.js';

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
assert.deepEqual([fields[0].x,fields[0].z,fields[0].w,fields[0].d],
  [athletics.x,athletics.z,94,178], 'the whole oval moves without resizing');
assert.deepEqual([courts[0].x,courts[0].z,courts[0].w,courts[0].d],
  [-220,-226,102,59], 'the separate northern courts stay fixed');
assert.ok(eastFence<-154&&eastFence>-156,'fence close to the lane while leaving the road intact');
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
  // Test the same depth inside the translated track, stopping before the
  // south football goal rather than creating a pass through its net.
  for(let x=-204+athleticsShiftX;x<=-145;x+=.25){
    for(const edge of [-1.9,0,1.9])assert.ok(world.clear(x,z+edge),'open sports approach blocked at '+x+', '+(z+edge));
  }
}
for(const [x,z] of [[eastFence,-97],[westFence,-108],[-222,northFence],[-218,southFence]]){
  assert.ok(!world.clear(x,z),'a solid mesh section did not block walking');
  assert.ok(Math.abs(world.obstacleHeight(x,z)-(fenceHeight+.25))<.001,'net should not turn into a high invisible flight wall');
}
const gate=spots[1].walk;
const {x:displayX,z:displayZ,yaw:displayYaw,notice,stones,halfLane,postSpan,postOffset}=entryDisplay;
const closeTo=(p,u,v,dx,dy,label)=>{
  const [x,y,z]=p,q=new Vector3(x,y,z).project(photo);
  const screenX=(1+q.x)*853,screenY=(1-q.y)*639.5;
  assert.ok(q.z>0&&q.z<1&&Math.abs(screenX-u)<dx&&Math.abs(screenY-v)<dy,
    label+' 实拍位置偏差 '+screenX.toFixed(1)+','+screenY.toFixed(1));
  return screenX;
};
// Keep the source photo fit for the LED, but test the guide independently:
// a single photograph from the right cannot fix how far left the board is.
const guide=spots.find(s=>s.name==='入校大屏');
const {air:[cx,cz,,yaw,down],galleryHeight,photo:lens}=guide;
const review=new PerspectiveCamera(lens.fov,lens.aspect,.04,500);
review.position.set(cx,galleryHeight,cz);
review.rotation.set(-down,yaw,lens.roll,'YXZ');review.updateMatrixWorld();
const reference=entryDisplay.photo;
const photo=new PerspectiveCamera(reference.fov,reference.aspect,.04,500);
photo.position.set(reference.x,reference.y,reference.z);
photo.rotation.set(reference.pitch,reference.yaw,reference.roll,'YXZ');photo.updateMatrixWorld();
function visible(x,y,z){
  const q=new Vector3(x,y,z).project(review);
  assert.ok(q.z>0&&q.z<1&&Math.abs(q.x)<.98&&Math.abs(q.y)<.98,'入口导览未完整显示 '+[x,y,z]);
}
assert.ok(world.clear(cx,cz)&&world.clear(displayX,displayZ),'导览及双柱之间保留空间');
assert.equal(world.plans.filter(p=>p.kind==='screen').length,1,'入校大屏不能重复生成');
function screenPoint(u,h,d){
  return [displayX+u*Math.cos(displayYaw)+d*Math.sin(displayYaw),h,
    displayZ-u*Math.sin(displayYaw)+d*Math.cos(displayYaw)];
}
for(const side of [-1,1]){
  const post=screenPoint(side*postSpan/2,.146,postOffset);
  assert.ok(!world.clear(post[0],post[2]),'大屏柱脚应有碰撞');
  const top=screenPoint(side*entryDisplay.width/2,entryDisplay.top,.452);
  const lower=screenPoint(side*entryDisplay.width/2,entryDisplay.bottom,.452);
  const isLeft=side<0;
  visible(...top);visible(...post);
  closeTo(post,isLeft?1066:1350,isLeft?1076:1108,17,19,'大屏立柱');
  closeTo(top,isLeft?955:1460,isLeft?621:470,12,12,'屏框上边');
  closeTo(lower,isLeft?955:1514,938,13,10,'屏框下边');
  assert.ok(displayCeiling(displayX+side*5.1*Math.cos(displayYaw),
    displayZ-side*5.1*Math.sin(displayYaw))>entryDisplay.top,'飞行不可穿过屏幕两端');
}
assert.equal(displayCeiling(displayX,displayZ+2),0);
for(let x=-20;x<30;x+=.24)assert.ok(world.clear(x,-34.4),'入校横路应畅通');
function boardPoint(u,d=0){
  return [notice.x+u*Math.cos(notice.yaw)+d*Math.sin(notice.yaw),
    notice.z-u*Math.sin(notice.yaw)+d*Math.cos(notice.yaw)];
}
for(let u=-2*notice.step;u<=2*notice.step;u+=.1){
  assert.ok(!world.clear(...boardPoint(u)),'左侧宣传栏不可穿过');
  assert.ok(world.clear(...boardPoint(u,1.2)),'宣传栏前应留出通道');
}
// The left hedge must back the full length of the cabinets, with a
// narrow paved footing and no planting spilling into the reading aisle.
assert.equal(halfLane,8);
assert.ok(entryPlanting.every(([, ,w,d,h])=>w>0&&d>0&&h>0),'绿化宽深必须为正');
assert.ok(Math.abs(notice.yaw-Math.PI/2)<1e-6,'栏面应朝向通道');
for(const i of [-2,-1,0,1,2]){
  const [x,z]=boardPoint(i*notice.step);
  assert.ok(x<0&&z< -37&&z>=-45.8,'展板应在左侧路沿上');
  assert.ok(Math.abs(world.walkHeight(x,z)-.064)<1e-5,'柜脚应落在左侧窄砖带上');
  assert.ok(entryPlanting.some(([a,b,w,d])=>Math.abs(z-b)<d/2&&x-a-w/2>.105&&x-a-w/2<.23),
    '左边每个展板脚座背后必须紧贴绿篱');
  visible(x,notice.top,z);visible(x,.146,z);
}
const width=halfLane*2,pitch=width/6;
assert.equal(stones.length,6);
for(const [i,[x,z]] of stones.entries()){
  assert.ok(Math.abs(x-(-halfLane+pitch*(i+.5)))<1e-6&&Math.abs(z+36.32)<1e-6,
    '六球等距横跨整条路口，端部各留半格');
  assert.ok(!world.clear(x,z)&&world.walkHeight(x,z)>0&&world.obstacleHeight(x,z)<.71,
    '石墩有落地碰撞，不能形成空中墙');
  visible(x,.454,z);
}
for(let x=-19;x<=-10;x+=.2)assert.ok(world.clear(x,-35.825),'西侧旧栏原位置不留碰撞');
for(const [x,z] of [[3.16,-38.12],[5.52,-38.03],[11.45,-36.32],[13.49,-36.32]]){
  assert.ok(world.clear(x,z)&&world.obstacleHeight(x,z)===0,'旧杆、树和屏前石墩不留碰撞');
}
// One historical right-hand stone position now falls within the rounded
// collision margin of the hedge; check the bed, not an obsolete stone.
assert.equal(world.obstacleHeight(9.25,-36.32),entryPlanting.find(b=>b[5]===-1)[4]);
assert.ok(world.clear(9.25,-36.06),'右侧灌木前没有旧石墩阻挡');
for(let z=-34;z>=-48;z-=.1){
  for(const x of [-7.30,-2*pitch,-pitch,0,pitch,2*pitch,7.30])
    assert.ok(world.clear(x,z),'每个球间隙与两侧都能直接走进广场 '+[x,z]);
  if(z< -36.90)for(let x=-7.30;x<=7.30;x+=.12)
    assert.ok(world.clear(x,z),'石球后方的整条人行道不得有树、黄杆、绿篱 '+[x,z]);
}
console.log('Entry: left-edge board with 5 paved feet, six evenly pitched stones, 7 clear paths, no tree or pole.');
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
