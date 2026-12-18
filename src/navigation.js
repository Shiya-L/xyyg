import {northWall,eastGate,halls,courtGate,entryDisplay,entryRear,entryPlanting,entryGreenHedges} from './site-plan.js';
import {athletics,athleticsShiftX,eastFence,besideAthletics} from './field-access.js';
import {TEXTURES} from './asset-manifest.js';
import {getBakedImage,loadBakedImage} from './baked.js';
const PI=Math.PI, roadView=entryDisplay.guide;
// All coordinates are in metres. Looking toward -Z faces the domed building
// from the plaza. The real campus axis points a little east of map north.
export const spots=[
  {name:'校园全景', air:[10,-112,468,-.155,.84],walk:[-4,-90,0,.105]},
  {name:'校门（广场入口）', air:[0,1,54,-.095,.159],targetHeight:2.65,walk:[-16,15,-.30,.058],pin:[0,5,0]},
  {name:'中心广场',air:[0,-135,126,-.045,.409],walk:[-3,-97,0,.115],pin:[0,2,-115]},
  {name:'行政楼 · 穹顶主楼',air:[0,-190,88,.216,.235],walk:[7,-148,.13,.25],pin:[0,30,-198]},
  {name:'崇文楼',air:[84,-153,70,-1.28,.36],walk:[43,-128,-.80,.46],pin:[59,21,-143]},
  {name:'图书馆',air:[-96,-221,32,.65,.24],walk:[-81,-201,.58,.32],pin:[-96,22,-226]},
  {name:'6、7号楼庭院',air:[-99,-80,73,1.51,.39],walk:[-55,-78,1.63,.14],pin:[-95,23,-62]},
  {name:'教室 · 示意',air:[-74,-61,30,2.93,.32],walk:[-69.55,-57.75,Math.PI/2,.02],indoor:true},
  {name:'田径场',air:[-219+athleticsShiftX,-106,172,-.49,.64],walk:[-153.5,-121,Math.PI/2,.018],pin:[-216+athleticsShiftX,2,-96]},
  {name:'藤架长廊',air:[102,-16,63,-.68,.48],walk:[76,-17,-Math.PI/2,.064],pin:[93,5,-17]},
  {name:'高三（19）班',air:[78,-99,60,2.8,.48],walk:[77.22,-99,-Math.PI/2,-.072],pin:[78,22,-99],indoor:true},
  {name:'崇学楼',air:[88,-98,65,-.98,.49],walk:[82.55,-88.18,0,.078],pin:[119,22,-99]},
  {name:'孔子像',air:[0,-74,29,-.17,.32],walk:[0,-67.9,0,.189],pin:[0,6,-74]},
  {name:'崇礼楼',air:[105,-91.47,29.13,Math.PI,.334],walk:[106,-81.6,Math.PI,.18],pin:[106,22,-58],galleryHeight:9.65,panBounds:[102.54,107.46,-92.44,-91.11]},
  {name:'探微楼与致理楼',air:[-57,-164.6,52,Math.PI/2,.18],walk:[-23,-164.6,Math.PI/2,.277],pin:[-58,18,-164.6],targetHeight:10.5},
  {name:'教学楼内院',air:[148.94,-81.54,37,1.43,.082],walk:[41.15,-54.5,-.42,.146],pin:[147,14,-81],galleryHeight:13.49,panBounds:[147.78,149.08,-83.35,-79.82]},
  {name:'学生餐厅',air:[191,-125,25,-1.37,.114],walk:[174,-128,-1.57,.156],pin:[halls.old.x,14,halls.old.z]},
  {name:'千喜鹤新餐厅',air:[146,-29,16.5,3.05,.04],fov:65,targetHeight:7.7,walk:[145,-43,-2.91,.177],pin:[halls.modern.x,17,halls.modern.z]},
  {name:'篮球场',air:[-220,courtGate,87,1.22,.63],walk:[-158,courtGate,Math.PI/2,.008],pin:[-220,4,courtGate]},
  {name:'百年树人石',air:[59,-44,13,-.48,.135],walk:[54,-36,-.23,.06],pin:[59,3,-44],targetHeight:2},
  {name:'入校大屏',air:[roadView.x,roadView.z,35,roadView.yaw,-roadView.pitch],
    walk:entryDisplay.walk,pin:[entryDisplay.x,entryDisplay.top,entryDisplay.z],
    galleryHeight:roadView.y,panBounds:[-3,28,-31,-12],photo:roadView},
  {name:'崇雅楼',air:[103,-184,69,-1.32,.56],walk:[45,-177,-1.07,.43],pin:[97,23,-184]},
  {name:'崇新楼',air:[103,-225,69,-1.38,.56],walk:[45,-216,-1.03,.43],pin:[97,23,-225]},
  {name:'东大门',air:[eastGate,1,48,-.28,.51],walk:[eastGate,14,0,.08],pin:[eastGate,4,1]},
  {name:'东侧生活区',air:[233,-123,174,-1.08,.87],walk:[176,-165,-1.45,.14],pin:[237,26,-161]},
  {name:'男生宿舍区小卖部',air:[203.5,-172.15,18,.08,.25],walk:[203.5,-167.60,0,-.085],targetHeight:1.7},
];
// Label anchors avoid stacking the class and gallery on the same building.
const titles=[
  null,[0,6,'学校正门'],[0,-116,'中心广场'],[0,-202,'行政楼'],[109,-144,'3 崇文楼'],
  [-96,-226,'图书馆'],[-105,-80,'红楼庭院'],[-66,-56,'教室'],[athletics.x-.5,-97,'田径场'],
  [91,-17,'藤架长廊'],[72,-99,'19班'],[123,-99,'2 崇学楼'],[0,-74,'孔子像'],
  [109,-58,'1 崇礼楼'],[-91,-164,'探微 · 致理'],[141,-79,'教学内院'],
  [halls.old.x,halls.old.z,'学生餐厅'],[halls.modern.x,halls.modern.z,'千喜鹤'],
  [-220,courtGate,'篮球场'],[58,-41,'百年树人'],[entryDisplay.x,entryDisplay.z,'入校大屏'],
  [109,-184,'4 崇雅楼'],[109,-225,'5 崇新楼'],[eastGate,6,'东大门'],[225,-164,'生活区'],
  [203.5,-172.15,'男生宿舍区小卖部'],
];
export const mapFrame={x:-305,z:-291,w:640,d:332};
export function fromMap(u,v){
  return [mapFrame.x+u*mapFrame.w,mapFrame.z+v*mapFrame.d];
}
export const indexText=i=>String(i+1).padStart(2,'0');
const shapes={
  air:'M2 9 12 3l10 6-10 6L2 9ZM3 14l9 5 9-5M3 18l9 5 9-5',
  walk:'M14 5a1.7 1.7 0 1 0-.01 0M6 12l1-4 5-1 3 5 4 1M12 7l-2 7 5 3 1 5M10 14l-1 4-4 3',
  rain:'M4 14a4 4 0 0 1 1-7.9 6.3 6.3 0 0 1 11.8-1 4.7 4.7 0 1 1 .8 9.2M8 16l-1.2 3.2m6.4-3.2L11.5 21m6.5-5-1.2 3.2',
  snow:'M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4.5 12 7l3-2.5m-6 15L12 17l3 2.5M4.5 10.5 7 9l-.3-3.5m10.6 13L17 15l2.5-1.5M4.5 13.5 7 15l-.3 3.5m10.6-13L17 9l2.5 1.5',
  sun:'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M19 5l-1.5 1.5m0 11L19 19M5 19l1.5-1.5',
  dusk:'M2 18h20M5 21h14M6 15a6 6 0 0 1 12 0M12 3v4M2 8l3 2M22 8l-3 2',
  moon:'M20 15A9 9 0 0 1 9 3a9.4 9.4 0 1 0 11 12Z',
  auto:'M12 6v6l4 2M21 12a9 9 0 1 1-9-9',
  soundOn:'M11 5 6 9H2v6h4l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7M18.8 5.8a9 9 0 0 1 0 12.4',
  soundOff:'M11 5 6 9H2v6h4l5 4V5ZM22 9l-6 6M16 9l6 6',
  share:'M18 8a3 3 0 1 0-2.8-4M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM18 22a3 3 0 1 0-2.8-4M8.6 13.5l6.8 4M15.4 6.5l-6.8 4',
  wall:'M4 5h16v14H4zM8 9h8M8 13h5',
  bot:'M12 3v3M5 9a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V9ZM9.5 12.5h.01M14.5 12.5h.01M9.5 16h5',
  timer:'M10 2h4M12 14l3-3M12 6a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z',
  pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0ZM14.5 10a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0Z',
  help:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0ZM9 9a3 3 0 1 1 4.5 2.6q-1.5.7-1.5 2.2M12 17v.1',
  full:'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5',
  expand:'M14 4h6v6m0-6-7 7M4 14v6h6m-6 0 7-7',
  left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',close:'M6 6l12 12M18 6 6 18',
  play:'M6 4 20 12 6 20Z',pause:'M7 4h3v16H7zM14 4h3v16h-3z',
  home:'M4 4v6h6M4 10a8 8 0 1 1 2 8',
};
export function icon(name){return '<svg viewBox="0 0 24 24" fill="'+(['pause','play'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+shapes[name]+'"/></svg>'}
export function maps(plans,small,large){
  const {x:left,z:top,w,d}=mapFrame;
  const hasBaked=typeof Image!=='undefined'&&!!TEXTURES['map-small'];
  const font='bold 9.6px "Microsoft YaHei",sans-serif';
  let base=hasBaked?getBakedImage('map-large'):null;
  let smallBase=hasBaked?getBakedImage('map-small'):null;
  const measureCanvas=document.createElement('canvas');
  const mc=measureCanvas.getContext('2d');
  mc.font=font;
  const labels=titles.map(t=>t&&[...t,mc.measureText(t[2]).width+9]);
  if(!hasBaked&&!base){
  base=document.createElement('canvas');
  base.width=w*3;base.height=d*3;
  const c=base.getContext('2d');
  c.scale(3,3);c.translate(-left,-top);
  function rect(x,z,l,h,color,r=0){
    c.fillStyle=color;c.beginPath();c.roundRect(x-l/2,z-h/2,l,h,r);c.fill();
  }
  rect(left+w/2,top+d/2,w,d,'#e6ebde');
  rect(13,northWall/2,584,2-northWall,'#b3cda9',5);
  rect(72,-127,450,245,'#eae4d2',4);
  rect(-95,-79,79,40,'#ddbaa7');
  rect(106,-79,91,25,'#dfc1ad');
  for(const s of [-1,1])rect(s*24,-52,31,31,'#87b27e',5);
  for(const z of [-219,-194,-57,-32])rect(222,z,64,9,'#99bf8a',2);
  const colors={road:'#fffdf5',plaza:'#fff9ea',field:'#c87456',court:'#ae9c83',building:'#799593',red:'#bd664c',fence:'#598565'};
  for(const type of Object.keys(colors))for(const p of plans){
    if(p.kind!==type)continue;
    const {x,z,w:l,d:h}=p;
    if(type==='field'){
      c.save();c.translate(x,z);c.scale(1,.78);
      rect(0,0,l,h/.78,colors.field,l/2);
      rect(0,0,l-12,h/.78-12,'#88b576',l/2-6);
      c.lineWidth=1;c.strokeStyle='#fffbe0';
      for(let i=1;i<=3;i++){c.beginPath();c.roundRect(-l/2+i*1.6,-h/.78/2+i*1.6,l-i*3.2,h/.78-i*3.2,l/2-i*1.6);c.stroke()}
      c.restore();
      const px=x-2.1,pz=z+4;
      rect(px,pz,67,114,'#88b576');
      c.strokeRect(px-32.5,pz-56,65,112);
      for(const sign of [-1,1])c.strokeRect(px-18,pz+56*sign,36,-sign*16);
      c.beginPath();c.arc(px,pz,9,0,Math.PI*2);c.stroke();
      rect(px,pz,65,1,'#fffbe0');rect(athletics.standX-1.4,z+5.5,6,27,'#667d78');
    }else if(type==='court'){
      rect(x,z,l,h,colors.court,2);
      for(let i=0;i<6;i++)for(const s of [-1,1]){
        const u=x+(i-2.5)*17,t=z+s*14.75;
        rect(u,t,15.7,26,i===3?'#b7c6ba':'#d3c8ac');rect(u,t,15.7,.9,'#fff8e6');
        c.beginPath();c.arc(u,t,3,0,Math.PI*2);c.stroke();
      }
    }else if(type==='building'||type==='red'){
      const dining=x===halls.old.x&&z===halls.old.z||x===halls.modern.x&&z===halls.modern.z;
      rect(x+1,z+2,l,h,'#40595242',1);
      rect(x,z,l,h,dining?'#d89a52':x>180?'#9890a4':colors[type],1);
      rect(x,z-h/2+.7,l,1.3,'#ffffff73');
    }else rect(x,z,Math.max(l,1),Math.max(h,1),colors[type]);
  }
  for(const s of [-1,1])for(let j=0;j<13;j++){
    for(const u of [35,40])rect(s*u,-76-j*7.45,4.6,4.6,'#619364',2.3);
  }
  for(const x of [-156,-143,-51,51,169,183,265]){
    for(let z=-47;z>-246;z-=8){
      if(x===-156&&besideAthletics(z)){
        const plantedX=eastFence+1.15;
        if(z>-116&&z< -43&&!plans.some(p=>p.kind==='road'&&Math.abs(plantedX-p.x)<p.w/2+.55&&Math.abs(z-p.z)<p.d/2+1))
          rect(plantedX,z,1.85,2.2,'#82a977',.92);
        continue;
      }
      if(plans.some(p=>p.kind==='road'&&Math.abs(x-p.x)<p.w/2+1&&Math.abs(z-p.z)<p.d/2+1))continue;
      rect(x,z,4,4,'#82a977',2);
    }
  }
  rect(0,-162,10,8,'#b18d60',1);
  rect(0,-53.825,2*entryDisplay.halfLane,36.35,'#fff8e6');
  // Follow the actual entrance paving, instead of a single rectangular island.
  const {notice,stones,sill,kerbStart,kerb}=entryDisplay;
  c.beginPath();c.moveTo(...kerbStart);
  for(const [,b,p,end] of kerb)c.bezierCurveTo(...b,...p,...end);
  for(const x of [kerb.at(-1)[3][0],16,12,10.12,8.43,sill.right])c.lineTo(x,entryRear(x));
  c.lineTo(sill.right,sill.back);c.lineTo(sill.left,sill.back);
  c.closePath();c.fillStyle='#dac9b6';c.fill();
  const {left:gx,right:gu,front:gf,back:gb}=entryDisplay.greenInset;
  rect((gx+gu)/2,(gf+gb)/2,gu-gx,gf-gb,'#83a777');
  for(const [x,z,w,d] of [...entryPlanting,...entryGreenHedges])rect(x,z,w,d,'#58805c',.1);
  for(const {x,z,yaw,width,depth} of [entryDisplay,
    {...notice,width:notice.step*4,depth:.53}]){
    c.save();c.translate(x,z);c.rotate(-yaw);
    rect(0,0,width,depth,'#594e47');c.restore();
  }
  for(const [x,z] of stones)rect(x,z,.8,.8,'#978b78',.4);
  for(const s of [-1,1])for(let i=0;i<12;i++)rect(s*(34+3*i),-22,1,5,'#b6b8af');
  c.fillStyle='#345d55';c.textAlign='center';c.font='bold 10px system-ui';
  c.fillText('N',319,-240);
  c.beginPath();c.moveTo(319,-268);c.lineTo(325,-253);c.lineTo(319,-256);c.lineTo(313,-253);c.fill();
  smallBase=document.createElement('canvas');
  smallBase.width=w;smallBase.height=d;
  smallBase.getContext('2d').drawImage(base,0,0,w,d);
  }
  function hit(x,z){
    return labels.findIndex(t=>t&&Math.abs(x-t[0])<=t[3]/2+1&&Math.abs(z-t[1])<=8.5);
  }
  function hitPeer(x,z,peers=[]){
    let best=null,bestDist=15;
    for(const p of peers){
      const dist=Math.hypot(x-p.x,z-p.z);
      if(dist<bestDist){bestDist=dist;best=p}
    }
    return best;
  }
  function render(full,x,z,yaw,selected,peers=[],overlay=null){
    const canvas=full?large:small,ctx=canvas.getContext('2d');
    if(hasBaked){
      if(!smallBase)smallBase=getBakedImage('map-small');
      if(full&&!base){
        base=getBakedImage('map-large');
        if(!base)loadBakedImage('map-large');
      }
    }
    const img=full?(base||smallBase):(smallBase||base);
    if(img)ctx.drawImage(img,0,0,canvas.width,canvas.height);
    else{ctx.fillStyle='#e6ebde';ctx.fillRect(0,0,canvas.width,canvas.height)}
    ctx.save();ctx.scale(canvas.width/w,canvas.height/d);ctx.translate(-left,-top);
    if(overlay?.flashZones?.length){
      for(const zf of overlay.flashZones){
        ctx.save();
        ctx.fillStyle=`rgba(255, 186, 66, ${zf.alpha.toFixed(3)})`;
        ctx.strokeStyle=`rgba(255, 224, 130, ${Math.min(1,zf.alpha*2.4).toFixed(3)})`;
        ctx.lineWidth=full?2.4:4.2;
        ctx.beginPath();ctx.roundRect(zf.x-zf.w/2,zf.z-zf.d/2,zf.w,zf.d,10);ctx.fill();ctx.stroke();
        ctx.restore();
      }
    }
    if(full){
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='600 8.8px "Microsoft YaHei",sans-serif';
      ctx.strokeStyle='#fffaf1';ctx.lineWidth=2.5;ctx.lineJoin='round';ctx.fillStyle='#335852';
      for(const [u,t,name] of [[-106,-58,'6号楼'],[-96,-100,'7号楼'],[-96,-144,'实验楼'],[-96,-185,'科技楼'],
        [-108,-18,'学术报告厅'],[20,-239,'医务室'],[0,-162,'旗台'],[225,-207,'男生公寓'],[225,-44,'女生公寓'],
        [291,-149,'教师公寓'],[291,-86,'体育馆'],[256,-125,'洗浴中心'],[54,-7,'停车场']]){
        ctx.save();ctx.translate(u,t);if(u>=250)ctx.rotate(-PI/2);
        ctx.strokeText(name,0,0);ctx.fillText(name,0,0);ctx.restore();
      }
      ctx.font=font;
      for(let i=1;i<labels.length;i++){
        const [u,t,name,l]=labels[i];
        ctx.beginPath();ctx.roundRect(u-l/2,t-7,l,14,4);
        ctx.fillStyle=i===selected?'#ac4a27':'#184f49';ctx.fill();
        ctx.strokeStyle='#fffff4';ctx.lineWidth=.96;ctx.stroke();
        ctx.fillStyle='#fffdf1';ctx.fillText(name,u,t+.45);
      }
    }
    // Render teammates on both minimap and large campus map (clickable on large map).
    if(peers.length){
      const pr=full?4.6:10.5;
      const dotColor=overlay?.peerColor||'#e55d3c';
      const tagBg=overlay?.peerColor==='#249c78'?'rgba(24, 118, 90, 0.92)':'rgba(176, 56, 30, 0.92)';
      ctx.font='bold 8.4px "Microsoft YaHei",sans-serif';
      ctx.textAlign='center';ctx.textBaseline='bottom';
      for(const p of peers){
        ctx.save();ctx.translate(p.x,p.z);
        ctx.beginPath();ctx.arc(0,0,pr,0,Math.PI*2);ctx.fillStyle=dotColor;ctx.fill();
        ctx.strokeStyle='#fffdf6';ctx.lineWidth=pr*.36;ctx.stroke();
        if(full){
          const tag=p.name.slice(0,8);
          const tw=ctx.measureText(tag).width+8;
          ctx.fillStyle=tagBg;
          ctx.beginPath();ctx.roundRect(-tw/2,-pr-15,tw,12.5,3.5);ctx.fill();
          ctx.fillStyle='#fffdf6';
          ctx.fillText(tag,0,-pr-4.2);
        }
        ctx.restore();
      }
    }
    // A hollow marker keeps a label legible under the current position.
    ctx.translate(x,z);ctx.rotate(-yaw);
    if(full&&hit(x,z)>0){
      ctx.beginPath();ctx.arc(0,0,9.6,0,Math.PI*2);
      ctx.moveTo(-2.7,-10);ctx.lineTo(0,-15);ctx.lineTo(2.7,-10);
      ctx.strokeStyle='#fff';ctx.lineWidth=3.3;ctx.stroke();
      ctx.strokeStyle='#1474ca';ctx.lineWidth=1.95;ctx.stroke();
      ctx.restore();return;
    }
    const r=full?4:12;
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r*3.6,-2.17,-.97);ctx.closePath();ctx.fillStyle='#005ee866';ctx.fill();
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fillStyle='#1474ca';ctx.fill();
    ctx.strokeStyle='#fff';ctx.lineWidth=r*.34;ctx.stroke();ctx.restore();
  }
  render.hit=hit;
  render.hitPeer=hitPeer;
  return render;
}
