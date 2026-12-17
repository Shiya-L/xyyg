import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {PI,v} from './kit.js';
import {beijingClockParts} from './pomodoro.js';

export const podium19={x:.99,z:0,width:1.56,span:7.1,rise:.115};
export const teacherDesk19={x:1.04,z:1.43,width:.77,span:1.61};

function teachingArea(box,plank,obstacle,walkSurface){
  const {x,z,width,span,rise}=podium19;
  // Pale low plinth and a darker edging. The step remains walkable.
  box(x,rise*.47,z,width,rise*.94,span,0x969083);
  box(x,rise-.011,z,width+.014,.022,span+.008,0xb2aa99);
  for(let j=0;j<13;j++)for(let i=0;i<3;i++){
    const xx=x-width/2+(i+.5)*width/3, zz=z-span/2+(j+.5)*span/13;
    box(xx,rise+.001,zz,width/3-.008,.007,span/13-.007,
      [0xd2c9b6,0xd6cdbc,0xcdc5b5,0xd9d2c1][(j*7+i*5+j*i)%4]);
  }
  box(x+width/2-.012,rise-.026,z,.027,.052,span+.017,0x817d72);
  box(x+width/2-.037,rise+.008,z,.017,.015,span+.012,0xc5beaa);
  walkSurface(x,z,width,span,rise+.005);

  const d=teacherDesk19,dx=d.x,dz=d.z,b=rise;
  // The teacher's desk is a separate warm-toned cabinet in front of the board,
  // shifted to the left as seen from the seats. Photo hides much of the top.
  const finish=0xc89449, board=0xd2a256, darker=0xa87439;
  box(dx,b+.049,dz,.66,.091,1.49,0x765937);
  plank(dx,b+.476,dz,.66,.82,1.48,finish);
  for(const s of [-1,1]){
    plank(dx,b+.484,dz+s*.738,.68,.83,.061,darker);
    plank(dx+.331,b+.474,dz+s*.706,.026,.781,.064,0xe5b269);
    box(dx+.346,b+.468,dz+s*.724,.012,.78,.012,0x966832);
  }
  for(const s of [-1,1]){
    plank(dx+.344,b+.475,dz+s*.341,.046,.737,.665,board);
    for(const off of [-.293,.293])box(dx+.369,b+.475,dz+s*.341+off,.008,.687,.009,0xa1723a);
    for(const off of [-.335,.335])box(dx+.369,b+.475+off,dz+s*.341,.008,.007,.594,0xc48e47);
  }
  plank(dx,b+.925,dz,d.width,.069,d.span,0xe0ac5d);
  box(dx+.378,b+.893,dz,.023,.033,d.span,0xa9773c);
  box(dx+.372,b+.959,dz,.018,.012,d.span-.065,0xf0c176);
  for(const s of [-1,1]){
    box(dx-.302,b+.887,dz+s*.786,.113,.038,.033,0x775f3c);
    box(dx+.24,b+.928,dz+s*.792,.113,.029,.025,0xc79049);
  }
  obstacle(dx,dz,d.width,d.span);
}


// Local +X points from the board toward the back of the room. The corridor
// is on the viewer's right when seated. No faces, names or exam slips.
export function furnish19({k,useModel=false,box,plank,cyl,print,panel,obstacle,walkSurface,arrange,rand,text,matte,shaded,wood,addSeat,blockSight,onClock}){
  // The seeded layout is also the source of selection bounds and occlusion.
  // Reuse it on both paths, but draw the interactive screen prints only once.
  if(useModel){box=plank=cyl=()=>{};k={push:()=>{}}}
  const side=PI/2, aluminum=0xcac6b7, blue=0x3466ba;
  const wallPrint=(x,y,z,w,h,res,draw)=>print(x,y,z,w,h,side,res,Math.round(res*h/w),draw);
  const trim=0x9d8b71;
  teachingArea(box,plank,obstacle,walkSurface);
  box(.268,1.72,0,.126,1.62,4.93,trim);
  box(.34,1.72,0,.034,1.51,4.82,0x253e37);
  for(const s of [-1,1]){
    const z=s*1.68;
    box(.394,1.72,z,.07,1.49,1.46,0x383c36);
    // The Blender blackboard carries its own abrasion. Consume the same
    // streak samples as the canvas path to preserve every selected seat.
    if(useModel){for(let i=0;i<700*5;i++)rand()}
    else wallPrint(.431,1.72,z,1.426,1.469,512,(c,w,h)=>{
      const bg=c.createLinearGradient(0,0,w,h);
      bg.addColorStop(0,'#39463e');bg.addColorStop(1,'#293b34');
      c.fillStyle=bg;c.fillRect(0,0,w,h);
      for(let i=0;i<700;i++){
        c.fillStyle='rgba(231,232,193,'+rand()*.027+')';c.fillRect(rand()*w,rand()*h,12+rand()*85,1+rand()*6);
      }
    });
    box(.446,1.69,s*1.003,.025,.17,.018,trim);
    box(.31,2.716,s*2.18,.215,.367,.194,0x252623);
    for(let j=0;j<25;j++)box(.419,2.57+.012*j,s*2.18,.006,.004,.16,0x45443d);
  }
  box(.365,1.74,0,.044,1.19,1.92,0x242623);
  if(!useModel)wallPrint(.39,1.744,0,1.846,1.085,512,(c,w,h)=>{
    // Generic classroom display, reconstructed rather than using the photograph.
    const fill=c.createLinearGradient(0,h,w,0);
    fill.addColorStop(0,'#254c78');fill.addColorStop(.45,'#4283be');fill.addColorStop(1,'#88bdd4');
    c.fillStyle=fill;c.fillRect(0,0,w,h);
    c.fillStyle='#eeeade';c.fillRect(w*.12,h*.15,w*.76,h*.66);
    c.fillStyle='#275c7e';c.fillRect(w*.12,h*.15,w*.76,h*.081);
    text(c,'课堂练习',w*.5,h*.32,34,'#223847','center');
    c.strokeStyle='#a9b5b5';c.lineWidth=2;
    for(let i=0;i<3;i++){c.beginPath();c.moveTo(w*.22,h*(.46+i*.092));c.lineTo(w*(.76-i*.09),h*(.46+i*.092));c.stroke();}
    c.fillStyle='#1a344a';c.fillRect(0,h*.947,w,h*.053);
  });
  box(.39,1.144,0,.03,.05,1.86,aluminum);
  box(.421,.957,0,.2,.026,4.98,trim);
  box(.46,.989,1.98,.089,.038,.16,0xb98446);
  for(let i=0;i<4;i++)box(.461,.982,1.5+.095*i,.017,.017,.064,i%2?0xfbdec6:0xfffae3);
  box(.287,2.802,0,.143,.457,.46,0xd0c9bb);
  {
    const cw=384,ch=384;
    const cn=document.createElement('canvas');cn.width=cw;cn.height=ch;
    const ctx=cn.getContext('2d');
    const clockTex=new T.CanvasTexture(cn);
    clockTex.colorSpace=T.SRGBColorSpace;clockTex.anisotropy=4;
    let lastSec=-1;
    function drawClock(nowMs=Date.now()){
      const {hour,min,sec,totalSec}=beijingClockParts(nowMs);
      if(totalSec===lastSec)return false;
      lastSec=totalSec;
      ctx.save();
      ctx.setTransform(1,0,0,1,0,0);
      ctx.fillStyle='#fff9ed';ctx.fillRect(0,0,cw,ch);
      ctx.translate(cw/2,ch/2);
      for(let i=0;i<60;i++){
        const a=i*PI/30;
        if(i%5===0)text(ctx,String(i/5||12),144*Math.sin(a),-144*Math.cos(a),39,'#2b2e2b','center','Arial');
        ctx.save();ctx.rotate(a);ctx.fillStyle='#434139';ctx.fillRect(-1.8,-181,3.6,i%5?6:14);ctx.restore();
      }
      const hAng=((hour%12)+min/60+sec/3600)*PI/6;
      const mAng=(min+sec/60)*PI/30;
      const sAng=sec*PI/30;
      ctx.save();ctx.rotate(hAng);ctx.fillStyle='#272b28';ctx.fillRect(-7,-96,14,112);ctx.restore();
      ctx.save();ctx.rotate(mAng);ctx.fillStyle='#272b28';ctx.fillRect(-5,-132,10,148);ctx.restore();
      ctx.save();ctx.rotate(sAng);ctx.fillStyle='#932f26';ctx.fillRect(-2,-148,4,174);ctx.restore();
      ctx.fillStyle='#272b28';ctx.beginPath();ctx.arc(0,0,9,0,PI*2);ctx.fill();
      ctx.fillStyle='#932f26';ctx.beginPath();ctx.arc(0,0,4,0,PI*2);ctx.fill();
      ctx.restore();
      clockTex.needsUpdate=true;
      return true;
    }
    drawClock(Date.now());
    panel(.362,2.802,0,.405,.403,side,new T.MeshBasicMaterial({map:clockTex,alphaTest:.5}));
    onClock?.(drawClock);
  }
  wallPrint(.237,1.897,-2.937,.84,.807,512,(c,w,h)=>{
    c.fillStyle='#fffdf0';c.fillRect(0,0,w,h);
    const labels=['学习目标','温馨提醒','值日生','课程安排','今日作业'];
    for(let i=0;i<5;i++){
      const x=i<2?i*w/2:(i-2)*w/3,y=i<2?1:h*.44,a=i<2?w/2:w/3;
      c.strokeStyle='#b3c3bd';c.strokeRect(x,y,a,h);
      c.fillStyle=['#8ec24e','#cc3264','#3a9ec6','#f87a44','#c82d28'][i];
      c.fillRect(x+a*.14,y+6,a*.72,28);
      text(c,labels[i],x+a*.5,y+21,19,'white','center');
    }
    for(let j=0;j<w;j++){c.fillStyle='#79c4d5';c.fillRect(j,h*.89+8*Math.sin(j/55),1,70)}
  });
  box(.285,2.59,-3.65,.17,.528,.515,0xf8efdc);
  box(.376,2.46,-3.65,.012,.018,.109,0x5684a0);
  box(.249,3.305,-4.36,.099,.267,.38,0xe4e2d6);
  box(.234,3.34,0,.048,.036,9.1,0xe4ded1);
  box(.239,2.358,-3.94,.044,1.96,.042,0xe4ded1);
  for(const z of [-3.9,-3.53]){
    box(.245,1.433,z,.061,.114,.23,0xf7f5eb);
    for(let j=0;j<2;j++)box(.278,1.449,z+j*.046,.009,.025,.009,0x6d695c);
  }
  const wire=new T.CatmullRomCurve3([v(.29,1.43,-3.53),v(.46,1.19,-3.35),v(.56,1.09,-2.91),v(.35,1.2,-2.41)]);
  if(!useModel)k.push(new T.TubeGeometry(wire,16,.009,6),matte,0,0,0,1,1,1,0x564f46,0,false);
  for(const z of [-.876,.876]){
    for(const dir of [-1,1])cyl(.88,3.373,z+dir*.61,.007,.42,0xc9c2b3);
    box(.88,3.174,z,.153,.062,1.633,0xeae6d7);
    for(const d of [-1,1]) box(.88+d*.042,3.128,z,.032,.036,1.538,0xfffef9);
  }
  // Squared steel stools and the blue-edged single desks.
  function stool(x,z,h,steel){
    for(const s of [-1,1]){
      for(const t of [-1,1])box(x+s*.153,h/2,z+t*.156,.028,h,.028,steel);
      box(x,.164,z+s*.156,.31,.026,.025,steel);
      box(x+s*.153,h-.108,z,.025,.026,.31,steel);
    }
    plank(x,h,z,.368,.035,.373,0xc88842);
    addSeat(x,z,h+.0175,.368,.373);
  }
  stool(.61,2.84,.814,aluminum);obstacle(.61,2.84,.37,.38);
  stool(.645,-3.962,.467,0xa46538);obstacle(.645,-3.962,.38,.38);
  const rim=!useModel&&shaded(new RoundedBoxGeometry(.5,.055,.709,2,.024));
  const top=!useModel&&shaded(new RoundedBoxGeometry(.469,.02,.675,2,.009));
  function desk(x,z,row){
    const steel=rand()>.5?0xabaea4:0xb3b3a7;
    k.push(rim,matte,x,.759,z,1,1,1,blue,0,false);
    k.push(top,wood,x,.784,z,1,1,1,rand()>.4?0xf3ad44:0xf5b454,0,false);
    box(x-.199,.794,z,.069,.008,.355,blue);
    box(x-.2,.799,z,.043,.003,.328,0x294d91);
    box(x-.202,.638,z,.025,.215,.653,0x494940);
    box(x,.541,z,.425,.026,.656,steel);
    for(const s of [-1,1]){
      const f=z+s*.312;
      box(x,.638,f,.43,.207,.025,steel);
      box(x,.281,f,.056,.489,.039,steel);
      box(x,.041,f,.464,.047,.048,steel);
      for(const t of [-1,1]){
        box(x+t*.218,.042,f,.041,.064,.059,blue);
        for(const h of [.59,.684])box(x+t*.143,h,f,.013,.014,.03,0x686a61);
      }
    }
    box(x,.197,z,.027,.04,.606,steel);
    blockSight(x,z,.5,.71,.795);
    if(row<0){obstacle(x,z,.5,.71);return}
    const seat=x+.483+rand()*.058;
    stool(seat,z,.447,0x91633d);
    obstacle(x+.244,z,1.023,.695);
    if(row===3&&z===-.85||rand()<.055){
      box(x-.069,.799,z-.193,.145,.006,.187,0xfffced,-.06);
      for(let i=0;i<4;i++)box(x-.11+i*.026,.803,z-.19,.002,.001,.138,0x8799ad,-.06);
    }
  }
  arrange(desk);
  desk(.54,-3.29,-1);
}
