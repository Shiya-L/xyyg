import {furnish19} from './class19.js';
import * as T from 'three';
import { kit, canvasMap, v, PI } from './kit.js';
import detail from './assets/campus-classroom-detail-meshes.json' with {type:'json'};

// Illustrative interior. The origin is the middle of the front wall at floor
// level. Rows run along +X and the entrance corridor is on the negative Z side.
const H = 3.71;
const south = [2.1, 6, 9.9];
const paper = 0xfbf2dc, metal = 0x617c80, oak = 0xd09558;
const walls = 0xfff8ea, wallBase = 0xb4d4c9, trim = 0x70978e;
const covers = [0x4c9495, 0xda724a, 0xf9db91, 0x7395b6, 0xd59294, 0xf9f5df];
function seeded() {
  let s = 1907;
  return () => ((s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296);
}

function woodTexture(c) {
  const r = seeded();
  c.fillStyle = '#fffef9'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 680; i++) {
    const x = 256 * r(), y = 256 * r();
    c.strokeStyle = 'rgba(121,66,21,' + r() * .115 + ')';
    c.beginPath(); c.moveTo(x, y);
    c.quadraticCurveTo(x + 38, y + r() * 6 - 3, x + 93, y); c.stroke();
  }
}

function floorTexture(c,arrange,modeled) {
  const r = seeded();
  c.fillStyle = '#a9a89e'; c.fillRect(0, 0, 1152, 1104);
  for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) {
    c.fillStyle = ['#dcd8c9','#e3ddcd','#e2dccf','#dfdbce'][r() * 4 | 0];
    c.fillRect(i * 57.6, j * 57.6, 56.9, 56.9);
  }
  for (let i = 0; i < 25000; i++) {
    c.fillStyle = i % 2 ? '#635f5728' : '#ffffff55';
    c.fillRect(r() * 1152, r() * 1104, 2 * r(), 1.7 * r());
  }
  c.scale(96, 96); c.translate(0, 5.75);
  const light = c.createLinearGradient(0, 5.75, 0, -1);
  light.addColorStop(0, '#fffdeac0'); light.addColorStop(1, '#ffebbc00');
  c.fillStyle = light;
  for (const x of south) for (let i = -1; i <= 1; i++) {
    const a = x + i * 1.04;
    c.beginPath(); c.moveTo(a - .35, 5.18); c.lineTo(a + .61, 5.18);
    c.lineTo(a + 2.2, -.5); c.lineTo(a + 1.25, -.5); c.fill();
  }
  function shade(x, z, a, b, alpha) {
    c.save(); c.translate(x, z); c.scale(a, b);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(81,56,38,' + alpha + ')'); g.addColorStop(1, 'rgba(81,56,38,0)');
    c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
  }
  arrange((x, z) => {
    shade(x, z, .83, .67, modeled?.57:.48); shade(x + .53, z, .54, .48, modeled?.43:.33);
    if(modeled){
      for(const side of [-1,1]){
        shade(x,z+.312*side,.37,.105,.56);
        shade(x+.51,z+.156*side,.32,.078,.32);
        for(const d of [-1,1])shade(x+.218*d,z+.312*side,.087,.063,.76);
      }
    }
    for (const a of [-.19,.19,.39,.69]) for (const b of [-1,1])
      shade(x + a, z + b * (a < .3 ? .29 : .18), .095, .09, .52);
  });
  for (let i = 0; i <= 12; i += .25) {
    shade(i, -5.65, .53, .49, .16); shade(i, 5.65, .53, .49, .16);
    shade(.09, i - 5.75, .54, .57, .16); shade(11.91, i - 5.75, .75, .57, .25);
  }
  shade(1, 0, 1.1, 4, .5);
}

function text(c, str, x, y, size, color, align = 'left', font = 'KaiTi, STKaiti, SimSun, serif') {
  c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle';
  c.font = 'bold ' + size + 'px ' + font;
  c.fillText(str, x, y);
}

// Reused by all generic rooms. Nothing here is read from the photo/video:
// only the subdued erase texture and the board/screen material contrast are references.
let teachingDisplay;
function chalkWing(c, w, h, practice) {
  const r=seeded(), ash='#e5e9d9', header='#d7d2aa';
  const bg=c.createLinearGradient(0,0,w,h);
  bg.addColorStop(0,'#354d43'); bg.addColorStop(.53,'#2c463d'); bg.addColorStop(1,'#243c34');
  c.fillStyle=bg; c.fillRect(0,0,w,h);
  for(let i=0;i<58;i++){
    c.save(); c.translate(w*r(),h*r()); c.rotate(.18*(r()-.5));
    c.scale(23+r()*88,5+r()*17);
    const wipe=c.createRadialGradient(0,0,0,0,0,1);
    wipe.addColorStop(0,'rgba(224,230,203,.06)'); wipe.addColorStop(1,'rgba(224,230,203,0)');
    c.fillStyle=wipe; c.fillRect(-1,-1,2,2); c.restore();
  }
  const lines=practice?['随堂练习','y = −x² + 4x + 5','①  求函数的最大值','②  写出它的单调区间']:
    ['二次函数的图象与性质','y = x² − 2x − 3','= (x − 1)² − 4','对称轴  x = 1','顶点坐标  (1, −4)'];
  lines.forEach((line,i)=>text(c,line,48,84+i*63,i?37:43,i?ash:header));
  if(practice){
    c.lineWidth=2.5; c.strokeStyle='#d7d3b7';
    c.beginPath(); c.moveTo(90,407); c.lineTo(448,407); c.moveTo(257,486); c.lineTo(257,320); c.stroke();
    c.strokeStyle='#ebdb99'; c.beginPath();
    for(let x=125;x<=407;x+=3){const y=356+.0048*(x-265)**2; if(x===125)c.moveTo(x,y);else c.lineTo(x,y);}
    c.stroke();
  }
  for(let i=0;i<3800;i++){
    c.fillStyle=i%3?'#24413833':'#f0ecd71a'; c.fillRect(w*r(),h*r(),r()*2.7,1.75);
  }
}
function genericTeachingDisplay() {
  if(teachingDisplay)return teachingDisplay;
  const wings=[false,true].map(practice=>new T.MeshBasicMaterial({
    map:canvasMap(640,512,(c,w,h)=>chalkWing(c,w,h,practice))
  }));
  const screen=new T.MeshBasicMaterial({color:0x292e31});
  screen.customProgramCacheKey=()=> 'teaching-display-soft-satin-v1';
  // A subtle camera-responsive highlight. No extra light, environment cube map,
  // reflection render pass, or animation state for the inactive classroom screen.
  screen.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`
      #include <common>
      varying vec2 teachUv;
      varying vec3 teachView;
    `).replace('#include <project_vertex>',`
      #include <project_vertex>
      mat4 teachTransform=modelMatrix;
      vec3 teachEye=cameraPosition-(teachTransform*vec4(position,1.0)).xyz;
      teachView=vec3(dot(teachEye,normalize(-teachTransform[2].xyz)),
        dot(teachEye,normalize(teachTransform[1].xyz)),dot(teachEye,normalize(teachTransform[0].xyz)));
      teachUv=uv;
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
      #include <common>
      varying vec2 teachUv;
      varying vec3 teachView;
    `).replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 teachAngle=clamp(teachView.xy/max(abs(teachView.z),1.3),vec2(-1.0),vec2(1.0));
      float teachDx=teachUv.x-(.35-.20*teachAngle.x)+.22*(teachUv.y-.65);
      float teachDy=teachUv.y-(.66-.11*teachAngle.y);
      float teachGlare=exp(-24.0*teachDx*teachDx-6.0*teachDy*teachDy);
      diffuseColor.rgb=diffuseColor.rgb*(.88+.25*teachUv.y)+vec3(.049,.057,.061)*teachGlare;
    `);
  };
  // Four drawables shared in every room. The positions, normals, UVs and
  // triangle indices come from the artist-editable Blender scene.
  const materialByPart={
    structure:new T.MeshBasicMaterial({vertexColors:true}),
    chalkLeft:wings[0],chalkRight:wings[1],screen
  };
  const unpack=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
  teachingDisplay=Object.entries(detail.parts).map(([name,src])=>{
    const geo=new T.BufferGeometry();
    const verts=Float32Array.from(new Int16Array(unpack(src.pos)),x=>x*detail.quantization);
    const normals=Float32Array.from(new Int8Array(unpack(src.normal)),x=>x/127);
    geo.setAttribute('position',new T.BufferAttribute(verts,3));
    geo.setAttribute('normal',new T.BufferAttribute(normals,3));
    geo.setIndex(new T.BufferAttribute(new Uint16Array(unpack(src.idx)),1));
    if(src.uv)geo.setAttribute('uv',new T.BufferAttribute(new Uint16Array(unpack(src.uv)),2,true));
    if(src.rgb){
      const rgb=new Uint8Array(unpack(src.rgb)),colour=new T.Color(),out=new Float32Array(rgb.length);
      for(let i=0;i<rgb.length;i+=3){
        colour.setRGB(rgb[i]/255,rgb[i+1]/255,rgb[i+2]/255,T.SRGBColorSpace);
        const light=.74+normals[i+1]*.21+normals[i]*.085+normals[i+2]*.055;
        out[i]=colour.r*light;out[i+1]=colour.g*light;out[i+2]=colour.b*light;
      }
      geo.setAttribute('color',new T.BufferAttribute(out,3));
    }
    geo.computeBoundingSphere();
    return {name,geo,mat:materialByPart[name]};
  });
  return teachingDisplay;
}
function mountGenericTeachingDisplay(group){
  const local=new T.Group();
  local.name='DETAIL_CLASS · Blender';
  for(const {name,geo,mat} of genericTeachingDisplay()){
    const mesh=new T.Mesh(geo,mat);mesh.name=name;local.add(mesh);
  }
  group.add(local);
}

function timetable(c, w, h) {
  c.fillStyle = '#fff7e3'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#31766f'; c.fillRect(0, 0, w, 94);
  text(c, '课 程 表', w / 2, 50, 51, '#ffffff', 'center');
  const rows = ['一二三四五','语数英化物','数英物生语','英体语数化','物语数英生','化生数语英','生英体物数','数物化英语','读写读写班'];
  rows.forEach((row, j) => {
    c.fillStyle = j % 2 ? '#e6eee6' : '#faf4e5'; c.fillRect(10, 105 + j * 58, w - 20, 58);
    [...row].forEach((s, i) => text(c, s, (i + .5) * w / 5, 134 + j * 58, 33, j ? '#31544f' : '#bf5535', 'center'));
  });
}

function clock(c) {
  c.translate(128, 128);
  c.fillStyle = '#384948'; c.beginPath(); c.arc(0,0,127,0,PI*2); c.fill();
  c.fillStyle = '#fff9ee'; c.beginPath(); c.arc(0,0,114,0,PI*2); c.fill();
  for (let i = 1; i <= 12; i++)
    text(c, String(i), 91 * Math.sin(i * PI/6), -91 * Math.cos(i * PI/6), 25, '#293e3e', 'center', 'Arial');
  for (const [a,d] of [[-1,58],[1.05,82],[2.6,93]]) {
    c.save(); c.rotate(a); c.fillStyle = d < 90 ? '#1c393a' : '#cf4023';
    c.fillRect(-3, -d, d < 90 ? 7 : 3, d + 12); c.restore();
  }
}

function notice(c, w, h) {
  const r = seeded();
  c.fillStyle = '#335e58'; c.fillRect(0, 0, w, h);
  text(c, '班  级  园  地', w / 2, 70, 64, '#ffde89', 'center');
  const notices = [
    ['好书推荐','乡土中国','红楼梦','平凡的世界','边城'],
    ['学习园地','课前预习','课中思考','课后复习','温故知新'],
    ['班级公约','守时有礼','友爱互助','勤学善问','爱护公物'],
    ['每日一诗','白日依山尽','黄河入海流','欲穷千里目','更上一层楼'],
    ['运动天地','晨跑热身','课间操','午后散步','操场慢跑'],
    ['值日安排','一组  讲台','二组  地面','三组  门窗','四组  走廊']
  ];
  notices.forEach(([item,...lines],i) => {
    c.save(); c.translate(141 + i * 252, 314); c.rotate((r()-.5)*.14);
    c.fillStyle = i % 2 ? '#fae9c2' : '#f5f5df'; c.fillRect(-105,-152,210,304);
    text(c, item, 0, -94, 34, '#b44e2f', 'center');
    c.fillStyle = '#bd6542'; c.beginPath(); c.arc(0,-140,8,0,2*PI); c.fill();
    c.fillStyle = '#bcae91'; c.fillRect(-77,-61,154,2);
    lines.forEach((line,j)=>text(c,line,0,-31+j*44,24,'#375754','center'));
    c.restore();
  });
}

function seats(add,special) {
  if(special){
    for(let row=0;row<7;row++) for(const sign of [-1,1])
      for(const offset of [.85,1.56,2.94,3.65]) add(2.62+row*1.12,sign*offset,row);
    return;
  }
  for (let row = 0; row < 6; row++)
    for (const group of [-3.83, -1.53, 1.53, 3.83])
      for (const offset of [-.37, .37]) add(2.79 + 1.19 * row, group + offset);
}

// A soft fill from the windows and ceiling fixtures, baked into each shared
// primitive. This avoids adding a bank of real-time lights to the whole campus.
function shaded(geometry) {
  const n = geometry.attributes.normal, data = [];
  for (let i = 0; i < n.count; i++) {
    const f = .71 + n.getY(i) * .32 + n.getX(i) * .062 + n.getZ(i) * .12;
    data.push(f, f * .996, f * .98);
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(data,3));
  return geometry;
}

export function buildClassroom(scene, block, X, Z, depth, special, walkSurfaces=[],seatRooms=[],useModel=false,realDoors=false) {
  useModel=!!(special&&useModel);
  const scale=depth/11.5, base=special?0xfffcf3:wallBase, edge=special?0xe6dbca:trim;
  const arrange=add=>seats(add,special);
  const group = new T.Group();
  group.scale.z=scale; if(special) group.rotation.y=PI; group.name = special?'崇学楼一楼 · 高三（19）班':'教室 · 示意'; group.position.set(special?X+12:X,.14,Z); scene.add(group);
  const k = kit(group), rand = seeded();
  const worldX=x=>X+(special?12-x:x), worldZ=z=>Z+(special?-z:z)*scale;
  const seatY=.14, room={x0:X+.15,x1:X+11.85,z0:Z-depth*.48,z1:Z+depth*.48,seats:[],occluders:[]};
  seatRooms.push(room);
  const bounds=(x,z,w,d,h)=>new T.Box3(v(worldX(x)-w/2,seatY,worldZ(z)-d*scale/2),
    v(worldX(x)+w/2,seatY+h,worldZ(z)+d*scale/2));
  const addSeat=(x,z,h,w,d,back=h)=>room.seats.push({
    id:(special?'19':'red')+'-'+(room.seats.length+1),
    x:worldX(x),z:worldZ(z),top:seatY+h,yaw:special?-PI/2:PI/2,
    hit:bounds(x,z,w+.09,d+.08,back+.075)
  });
  const blockSight=(x,z,w,d,h)=>room.occluders.push(bounds(x,z,w,d,h));
  const obstacle = (x,z,w,d) => block(X+(special?12-x:x), Z+(special?-z:z)*scale, w, d*scale);
  const walkSurface = (x,z,w,d,h) => walkSurfaces.push([X+12-x,Z-z*scale,w,d*scale,.14+h]);
  if(special)walkSurface(6,0,11.63,11.05,.002);
  const matte = new T.MeshBasicMaterial({vertexColors:true});
  const wood = new T.MeshBasicMaterial({vertexColors:true, map:canvasMap(256,256,woodTexture)});
  const glass = new T.MeshBasicMaterial({color:0x91cce0,transparent:true,opacity:.12,depthWrite:false,side:T.DoubleSide});
  const cube = shaded(new T.BoxGeometry()), tube = shaded(new T.CylinderGeometry(1,1,1,10));
  const box = (x,y,z,w,h,d,col,angle=0,material=matte) =>
    k.push(cube,material,x,y,z,w,h,d,col,angle,false);
  const plank = (x,y,z,w,h,d,col=oak,a=0) => box(x,y,z,w,h,d,col,a,wood);
  const cyl = (x,y,z,r,h,col) => k.push(tube,matte,x,y,z,r,h,r,col,0,false);
  const print = (x,y,z,w,h,yaw,pw,ph,draw) => k.panel(x,y,z,w,h,yaw,
    new T.MeshBasicMaterial({map:canvasMap(pw,ph,draw), alphaTest:.5}));
  k.slab(6,0,12,11.5,0xffffff,.002,0,new T.MeshBasicMaterial({map:canvasMap(1152,1104,c=>floorTexture(c,arrange,useModel))}));
  k.box(6,H-.044,0,12,.088,11.5,0xeee9db);
  box(6,H-.095,0,11.94,.024,11.43,0xfff9ec);
  for (const x of [2.15,6,9.85]) box(x,3.52,0,.24,.17,11.36,walls);
  for (const x of [.09,11.91]) {
    const u = x < 6 ? .097 : -.097;
    k.box(x,1.8,0,.18,3.6,11.5,special?0xf3f5f4:0xca5540);
    box(x+u,1.8,0,.018,3.6,11.19,walls);
    box(x+u*1.16,.485,0,.021,special?1.75:.97,11.18,base);
    box(x+u*1.3,special?1.36:.97,0,.026,.043,11.16,edge);
    box(x+u*1.3,.062,0,.038,.123,11.16,special?0xb5ab97:metal);
    if(special){
      for(let i=1;i<5;i++)box(x+u*1.32,i*.27,0,.008,.006,11.17,0xe8ddcc);
      for(let i=-10;i<=10;i++)box(x+u*1.32,.68,i*.535,.008,1.34,.006,0xe8ddcc);
    }
    obstacle(x,0,.24,11.5);
  }

  function wall(left,right,side,bottom=0,top=3.6) {
    const x=(left+right)/2,w=right-left,y=(top+bottom)/2;
    k.box(x,y,5.66*side,w,top-bottom,.18,side===1 && !special ? 0xca5540 : 0xefe9d8);
    box(x,y,5.564*side,w,top-bottom,.018,bottom===0 && top<=1 ? base : walls);
    if (!bottom) {
      // Continue the front wall tiles around the door, clipping below the sill.
      const tiled=special && side===-1;
      const dado=tiled?Math.min(1.36,top-.026):.944;
      box(x,dado/2,5.548*side,w,dado,.022,base);
      box(x,dado-.002,5.529*side,w,.04,.035,edge);
      box(x,.061,5.533*side,w,.12,.036,tiled?0xb5ab97:metal);
      if(tiled){
        for(let y=.27;y<dado-.03;y+=.27)box(x,y,-5.534,w,.006,.008,0xe8ddcc);
        for(let i=Math.ceil(left/.535);i*.535<right;i++)
          box(i*.535,dado/2,-5.534,.006,dado,.008,0xe8ddcc);
      }
      obstacle(x,5.63*side,w,.24);
    }
  }
  function windowBay(a,b,s,door=false) {
    const width=b-a,x=(a+b)/2,z=5.65*s, low=door?2.43:.97,high=3.16;
    wall(a,b,s,high);
    if (!door) {
      wall(a,b,s,0,low);
      box(x,low,z-.071*s,width+.07,.065,.34,0xe7e6d9);
    }
    const split=door?2:3;
    for (let j=0;j<=split;j++)
      box(a+width*j/split,(low+high)/2,z,.064,high-low,.092,0xecece8);
    for (const y of door ? [low,high] : [low,2.57,high])
      box(x,y,z,width,.062,.105,0xe5ecea);
    k.panel(x,(low+high)/2,z,width,high-low,0,glass);
    if (!door) for (let j=1;j<split;j++) {
      box(a+width*j/split,1.61,z-.06*s,.025,.15,.03,metal);
      box(a+width*j/split+.05,1.65,z-.09*s,.115,.022,.025,metal);
    }
  }
  let last=.18;
  for (const x of south) {
    wall(last,x-1.6,1); windowBay(x-1.6,x+1.6,1); last=x+1.6;
    // Preserve the seeded stool locations when the fabric is replaced.
    if(useModel){for(let i=0;i<14;i++)rand();continue}
    box(x,3.33,5.28,3.7,.037,.042,metal);
    for (const dir of [-1,1]) {
      for (let i=0;i<7;i++) {
        const dx = x+dir*(1.2+i*.088);
        const cloth = [0x70a5b3,0xa4cdd2,0x8bbdc9][i%3];
        box(dx,1.967,5.28+.04*Math.sin(i*2),.098,2.68+rand()*.07,.088,cloth,.42*dir*(i%2?1:-1));
        box(dx,3.31,5.28,.04,.107,.081,0xf0ece0);
      }
      box(x+dir*1.46,1.31,5.185,.621,.105,.055,0x4c7b89);
    }
  }
  wall(last,11.82,1);
  for (const [a,b] of [[.18,.625],[2.275,2.65],[5.74,6.26],[9.35,9.725],[11.375,11.82]]) wall(a,b,-1);
  windowBay(2.65,5.74,-1); windowBay(6.26,9.35,-1);
  // 19 班前门：从座位看，橙色门套沿右侧墙一直包到亮窗顶。
  function frontTransom(x) {
    wall(x-.825,x+.825,-1,3.16);
    const pane=glass.clone();
    pane.color.setHex(0xfff4d7);
    pane.opacity=.38;
    k.panel(x,2.795,-5.656,1.64,.72,0,pane);
    plank(x,3.16,-5.651,1.812,.085,.21,0xff9937);
    plank(x,2.795,-5.651,.052,.67,.099,0xd37c30);
    box(x,2.795,-5.651,1.64,.024,.045,0xbb9166);
    for(const s of [-1,1]){
      const jamb=x+s*.86;
      plank(jamb,2.795,-5.651,.092,.73,.21,0xff9833);
      // Recessed plaster reveal, narrow paint highlight and glazing beads.
      box(jamb+s*.078,1.614,-5.508,.068,3.228,.112,0xfff6e2);
      box(jamb-s*.036,1.558,-5.541,.012,3.116,.014,0xffc470);
      for(const offset of [.028,.804])
        box(x+s*offset,2.795,-5.602,.018,.65,.023,0xffbe71);
      box(x,2.795+s*.315,-5.602,1.61,.019,.023,0xffbe71);
    }
    box(x,3.222,-5.508,1.944,.054,.112,0xfff6e2);
    box(x,2.465,-5.526,1.812,.02,.02,0xffb655);
  }
  for (const center of [1.45,10.55]) {
    if(special && center===1.45) frontTransom(center);
    else windowBay(center-.825,center+.825,-1,true);
    box(center,2.43,-5.638,1.78,.092,.208,special?0xf89432:0x744934);
    // Reflect the open leaves about the jamb, never the classroom or seats.
    const leaf=z=>special?-11.302-z:z;
    for (const dir of [-1,1]) {
      const x=center+dir*.86;
      plank(x,1.214,-5.651,.092,2.428,.21,special?0xff9833:0x9d6642);
      if(realDoors)continue; // single moving Blender leaf replaces both fixed half leaves; keep jambs.
      plank(x,.62,leaf(-5.172),.065,1.18,.79,special?0xffa337:0xb77d4c);
      plank(x-dir*.036,.6,leaf(-5.172),.019,.96,.61,special?0xf49532:0xc48d57);
      for (const z of [-5.502,-4.842]) plank(x,1.795,leaf(z),.066,1.17,.133,special?0xffa337:0xb77d4c);
      plank(x,2.289,leaf(-5.172),.068,.18,.79,special?0xffa337:0xb77d4c);
      k.panel(x,1.705,leaf(-5.172),.53,.99,PI/2,glass);
      box(x-dir*.063,1.05,leaf(-4.9),.081,.2,.054,0x8b713e);
      box(x-dir*.115,1.075,leaf(-4.965),.04,.032,.148,0xe4bf7f);
      obstacle(x,leaf(-5.17),.083,.8);
    }
  }

  if(special) furnish19({k,useModel,box,plank,cyl,print,obstacle,walkSurface,arrange,rand,text,matte,shaded,wood,addSeat,blockSight});
  else {
  // Native Blender accessory module, in the existing classroom's local axes.
  mountGenericTeachingDisplay(group);
  print(.234,3.053,0,6.9,.508,PI/2,1792,144,(c,w,h)=>{
    c.fillStyle='#ba2d22';c.fillRect(0,0,w,h);
    text(c,'长风破浪会有时　直挂云帆济沧海',w/2,h/2+3,101,'#ffedb1','center');
  });
  print(.252,2.746,-4.23,.566,.566,PI/2,256,256,clock);
  box(.235,1.735,-4.23,.045,1.24,.99,0x917051);
  print(.261,1.735,-4.23,.925,1.174,PI/2,512,650,timetable);
  for(const z of [-5,5]) {
    box(.277,2.976,z,.174,.436,.27,0x415157);
    for(let j=0;j<7;j++) box(.37,2.884+j*.041,z,.017,.018,.205,0x263638);
  }
  plank(.98,.059,0,1.6,.111,6.9,0xb58156);
  box(1.772,.073,0,.037,.095,6.908,0x927252);
  plank(.862,.608,0,.435,.984,1.5,0xaa683c);
  plank(1.091,.639,0,.039,.707,1.291,0xc7854d);
  plank(.858,1.132,0,.551,.075,1.731,0xd89b5c);
  plank(1.103,1.207,0,.042,.105,1.731,0xb87943);
  box(.818,1.196,.393,.257,.058,.391,paper);
  cyl(.804,1.195,-.59,.08,.047,metal); cyl(.804,1.344,-.59,.011,.292,metal);
  cyl(.804,1.505,-.59,.035,.08,0x314447);
  obstacle(.858,0,.558,1.73);

  }
  // Rear noticeboard and low storage.
  box(11.75,1.942,0,.09,1.788,5.23,0xa07045);
  print(11.7,1.942,0,5.14,1.697,-PI/2,1536,512,notice);
  for(let j=-3;j<=3;j++) {
    const z=j*.705;
    plank(11.547,.456,z,.432,.88,.699,0xb68452);
    plank(11.319,.479,z,.032,.788,.677,0xd9aa70);
    box(11.287,.648,z-.218,.042,.143,.029,metal);
  }
  plank(11.54,.912,0,.499,.063,4.98,0xe6bd88);
  obstacle(11.54,0,.55,4.98);

  // Paired desks with book racks. The four banks leave three clear aisles.
  if(!special) arrange((x,z)=>{
    const seat=x+.523+rand()*.049, col=rand()>.52?0xe1ae71:0xdda15b;
    const steel=rand()>.34?metal:0x698486;
    plank(x,.766,z,.493,.053,.711,col);
    plank(x,.643,z,.398,.17,.635,0xb47f4a);
    box(x+.201,.642,z,.012,.123,.595,0x6f4e36);
    box(x+.211,.612,z+.123,.026,.049,.246,paper);
    for(const side of [-1,1]){
      const f=z+side*.286,g=z+side*.177;
      for(const d of [-.19,.19]) box(x+d,.375,f,.033,.741,.035,steel);
      box(x,.144,f,.396,.036,.034,steel);
      box(seat-.143,.22,g,.031,.436,.032,steel);
      box(seat+.157,.435,g,.031,.862,.032,steel);
      box(seat,.16,g,.31,.035,.031,steel);
    }
    box(x-.19,.288,z,.039,.031,.574,steel);
    plank(seat,.446,z,.391,.043,.401,col);
    plank(seat+.167,.749,z,.034,.183,.415,0xd29456);
    plank(seat+.167,.875,z,.034,.051,.407,0xd29456);
    for (const offset of [-.158,.158]) plank(seat+.167,.846,z+offset,.034,.045,.082,0xd29456);
    obstacle(x+.272,z,1.052,.706);
    addSeat(seat,z,.4675,.4,.42,.9);
    blockSight(x,z,.493,.711,.79);
    let y=.7925;
    const n=Math.floor(rand()*5);
    for (let i=0;i<n;i++){
      const a=rand()*.13-.065, u=x-.075+rand()*.036,t=z-.176+rand()*.026;
      const cover=covers[rand()*covers.length|0];
      box(u,y+.015,t,.262,.03,.19,paper,a);
      box(u,y+.033,t,.269,.006,.2,cover,a);
      box(u,y+.018,t+.097,.266,.036,.009,cover,a);
      y+=.036;
    }
    if(rand()<.64){
      box(x+.068,.8,z+.12,.241,.015,.341,paper);
      box(x+.068,.81,z+.12,.241,.003,.004,0xb9b4a8);
      box(x+.12,.816,z+.184,.157,.009,.011,0x37668c,.36);
    }
    if(rand()<.27){
      cyl(x-.17,.904,z+.227,.038,.223,covers[rand()*4|0]);
      cyl(x-.17,1.031,z+.227,.039,.035,paper);
    }
  });

  // Fluorescent tubes hang above the desks, clear of the fans.
  if(!useModel)for(const x of special?[3.8,6.85,9.4]:[1.5,4.1,6.85,9.4]) for(const z of [-3.73,0,3.73]){
    for(const s of [-1,1]) cyl(x,3.465,z+s*.51,.008,.27,0xa9b6b6);
    box(x,3.32,z,.241,.068,1.353,0xc4d1cc);
    for(const s of [-1,1]) box(x+s*.055,3.269,z,.047,.046,1.28,0xffffff);
  }
  if(!useModel)for(const x of [3.58,7.88]) for(const z of [-1.91,1.91]) {
    cyl(x,3.546,z,.106,.109,0xf0f1e6);
    cyl(x,3.26,z,.026,.5,0xd3dbd2);
    cyl(x,3.025,z,.156,.132,0xe7eddf); cyl(x,2.947,z,.11,.045,0xbacabf);
    const offset=rand()*PI;
    for(let i=0;i<3;i++){
      const a=offset+i*2*PI/3;
      box(x+.43*Math.cos(a),3.017,z-.43*Math.sin(a),.698,.031,.139,0xe5eee5,a);
    }
  }
  k.finish();
  return group;
}
