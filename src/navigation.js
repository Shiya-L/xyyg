// All coordinates are in metres. Looking toward -Z faces the domed building
// from the plaza. The real campus axis points a little east of map north.
export const spots=[
  {name:'校园全景', air:[-48,-133,287,-.426,.42],walk:[-4,-90,0,.105]},
  {name:'校门（广场入口）', air:[0,-7,63,-.29,.40], walk:[-16,15,-.30,.058],pin:[0,5,0]},
  {name:'中心广场',air:[0,-135,126,-.045,.409],walk:[-3,-97,0,.115],pin:[0,2,-115]},
  {name:'穹顶主楼',air:[0,-190,88,.216,.235],walk:[7,-148,.13,.25],pin:[0,30,-198]},
  {name:'崇文楼',air:[84,-153,70,-1.28,.36],walk:[43,-128,-.80,.46],pin:[59,21,-143]},
  {name:'图书楼',air:[-96,-221,32,.65,.24],walk:[-81,-201,.58,.32],pin:[-96,22,-226]},
  {name:'红楼庭院',air:[-99,-80,73,1.51,.39],walk:[-55,-78,1.63,.14],pin:[-95,23,-62]},
  {name:'教室 · 示意',air:[-74,-61,30,2.93,.32],walk:[-69.55,-57.75,Math.PI/2,.02],indoor:true},
  {name:'田径场',air:[-219,-106,172,-.49,.64],walk:[-153.5,-121,Math.PI/2,.018],pin:[-216,2,-96]},
  {name:'藤架长廊',air:[102,-16,63,-.68,.48],walk:[76,-17,-Math.PI/2,.064],pin:[93,5,-17]},
  {name:'高三（19）班',air:[78,-99,60,2.8,.48],walk:[77.22,-99,-Math.PI/2,-.072],pin:[78,22,-99],indoor:true},
  {name:'崇学楼',air:[88,-98,65,-.98,.49],walk:[82.55,-88.18,0,.078],pin:[119,22,-99]},
  {name:'孔子像',air:[0,-74,29,-.17,.32],walk:[0,-67.9,0,.189],pin:[0,6,-74]},
  {name:'崇礼楼',air:[105,-91.47,29.13,Math.PI,.334],walk:[106,-81.6,Math.PI,.18],pin:[106,22,-58],galleryHeight:9.65,panBounds:[102.54,107.46,-92.44,-91.11]},
  {name:'探微楼与致理楼',air:[-57,-164.6,52,Math.PI/2,.18],walk:[-23,-164.6,Math.PI/2,.277],pin:[-58,18,-164.6],targetHeight:10.5},
  {name:'教学楼内院',air:[148.94,-81.54,37,1.43,.082],walk:[41.15,-54.5,-.42,.146],pin:[147,14,-81],galleryHeight:13.49,panBounds:[147.78,149.08,-83.35,-79.82]},
];
export function mapPosition(i){
  const pin=spots[i].pin;
  return pin?[pin[0],pin[2]]:[-72,-50];
}
export const indexText=i=>String(i+1).padStart(2,'0');
const shapes={
  air:'M2 9 12 3l10 6-10 6L2 9ZM3 14l9 5 9-5M3 18l9 5 9-5',
  walk:'M14 5a1.7 1.7 0 1 0-.01 0M6 12l1-4 5-1 3 5 4 1M12 7l-2 7 5 3 1 5M10 14l-1 4-4 3',
  sun:'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M19 5l-1.5 1.5m0 11L19 19M5 19l1.5-1.5',
  dusk:'M2 18h20M5 21h14M6 15a6 6 0 0 1 12 0M12 3v4M2 8l3 2M22 8l-3 2',
  moon:'M20 15A9 9 0 0 1 9 3a9.4 9.4 0 1 0 11 12Z',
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
  const base=document.createElement('canvas');
  base.width=1200;base.height=840;
  const c=base.getContext('2d');
  c.scale(1.72,1.72);
  c.fillStyle='#e4ebdd';c.fillRect(0,0,700,500);
  c.translate(337,451);
  c.fillStyle='#c0d9ad';c.fillRect(-278,-442,582,443);
  c.fillStyle='#e4dfc9';c.fillRect(-145,-335,420,309);
  for(let type of ['road','plaza','field','court','building','red','fence']){
    c.fillStyle={road:'#fffdf4',plaza:'#fff9e7',field:'#cf8164',court:'#83b3a2',red:'#ca6b4d',building:'#799691',fence:'#447959'}[type];
    for(let {x,z,w,d,kind} of plans){
      if(kind!==type)continue;
      if(type==='field'){
        c.beginPath();c.roundRect(x-w*.48,z-d*.5,w*.96,d,w*.45);c.fill();
        c.save();c.fillStyle='#88ae70';c.fillRect(x-w*.34,z-d*.31,w*.68,d*.62);
        c.strokeStyle='#fbf8e5';c.lineWidth=1.5;c.strokeRect(x-w*.32,z-d*.30,w*.64,d*.60);
        c.beginPath();c.arc(x,z,8,0,6.29);c.stroke();c.restore();
      } else if(type==='fence')c.fillRect(x-Math.max(w,1.12)/2,z-Math.max(d,1.12)/2,Math.max(w,1.12),Math.max(d,1.12));
      else c.fillRect(x-w/2,z-d/2,w,d);
    }
  }
  c.fillStyle='#49665f';c.font='bold 17px system-ui';c.textAlign='center';
  c.fillText('N',327,-376);c.translate(327,-400);c.rotate(-.17);
  c.beginPath();c.moveTo(0,-18);c.lineTo(7,6);c.lineTo(0,2);c.lineTo(-7,6);c.fill();
  const render=(full,x,z,yaw,selected)=>{
    const canvas=full?large:small,ctx=canvas.getContext('2d');
    ctx.drawImage(base,0,0,canvas.width,canvas.height);
    ctx.save();ctx.scale(canvas.width/698,canvas.height/488);ctx.translate(337,451);
    if(full){
      for(let i=1;i<spots.length;i++){
        const [px,pz]=mapPosition(i);
        ctx.beginPath();ctx.arc(px,pz,16,0,Math.PI*2);
        ctx.fillStyle=i===selected?'#a14927':'#245952';ctx.fill();
        ctx.lineWidth=1.6;ctx.strokeStyle='white';ctx.stroke();
        ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.font='bold 15px system-ui';ctx.fillText(indexText(i),px,pz);
      }
    }
    ctx.translate(x,z);ctx.rotate(-yaw);
    const r=full?6:16;
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r*4,-2.17,-.97);ctx.closePath();ctx.fillStyle='#005ee855';ctx.fill();
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fillStyle='#1474ca';ctx.fill();
    ctx.strokeStyle='#fff';ctx.lineWidth=r*.31;ctx.stroke();ctx.restore();
  };
  return render;
}
