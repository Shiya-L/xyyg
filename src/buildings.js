import * as T from 'three';
import {PI, v, canvasMap, rand} from './kit.js';
import {buildClassroom} from './classroom.js';

const porcelain=0xf3f5f4,cement=0xb8b6ae, red=0xcf6449, white=0xfbfaf2;
const H=3.88;
function glass(kind,variant){
  const map=canvasMap(256,192,(ctx,w,h)=>{
    const fill=(x,y,W,H,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,W,H)};
    fill(0,0,w,h,'#857e74');
    const n=kind==='blue'?3:4;
    for(let i=0;i<n;i++){
      const gx=w*i/n, gw=w/n;
      const g=ctx.createLinearGradient(0,0,0,h);
      const dark=kind==='blue';
      g.addColorStop(0,dark?'#0d3153':'#385066');
      g.addColorStop(.27,dark?'#244c73':'#879da5');
      g.addColorStop(.28,dark?'#254667':'#495b62');
      g.addColorStop(.7,dark?'#17344c':'#354650');
      g.addColorStop(1,dark?'#234868':'#63787c');
      fill(gx+1,0,gw-2,h,g);
      if(!dark){
        fill(gx+1,0,gw-2,h,'rgba(25,33,42,'+rand()*.35+')');
        if((variant+i)%5===0){
          const sw=gw*(.3+.6*rand());
          for(let j=0;j<sw;j+=4)fill(gx+j,52,4,132,'rgba(224,217,192,'+(.18+.22*rand())+')');
        }
        if(i===2)fill(gx,62,gw,4,'rgba(244,238,201,.5)');
        fill(gx+2,48,gw-2,10,'#25344055');
        fill(gx,0,5,h,'#dfdfd7');fill(gx,0,1,h,'#777979');
        fill(gx,46,gw,5,'#e8e7dc');
        for(let j=0;j<9;j++)fill(gx+rand()*gw,128+rand()*45,8,15,'#20333422');
      } else {
        if(rand()>.89)fill(gx,99,gw,75,'#3380a2');
        fill(gx,0,1,h,'#121c2a');fill(gx,97,gw,1,'#11263c');
      }
    }
    fill(0,0,w,9,'#13192080');fill(0,0,4,h,'#525254');fill(0,h-4,w,4,'#c7c9c6');
  });
  return new T.MeshLambertMaterial({map});
}

export function buildings(k,garden){
  const {scene,box,slab,panel,mark,block,cyl,orb,line,shadow,label}=k;
  const windows=Array.from({length:6},(_,i)=>glass('class',i)),blue=glass('blue',1);
  const windowAt=(x,y,z,w,h,a=0,lit=true)=>{
    const index=Math.floor(rand()*(lit?6:2));
    panel(x,y,z,w,h,a,windows[index]);
  };
  const poster=new T.MeshLambertMaterial({map:canvasMap(256,320,(c,w,h)=>{
    c.fillStyle='#fafaf2';c.fillRect(0,0,w,h);
    c.textAlign='center';c.fillStyle='#b8312d';c.font='bold 32px KaiTi,serif';c.fillText('勤 学 笃 行',128,52);
    for(let j=0;j<5;j++){
      c.fillStyle='#2967ac';c.fillRect(28,76+j*36,140,28);
      for(let i=0;i<4;i++){c.fillStyle='#f8fcff';c.font='bold 18px KaiTi,serif';c.fillText(['立志高远','明德笃行','自强不息','求真务实','知行合一'][j][i],54+29*i,96+j*36)}
      c.fillStyle='#d84436';c.font='bold 21px KaiTi,serif';c.fillText('★',194,96+36*j);
    }
    for(let i=0;i<w;i++){c.fillStyle='#67adaa';c.fillRect(i,h-18+13*Math.sin(i/32),1,32)}
  })});
  // A local x-axis follows the length of a wing. The north gallery is recessed
  // behind a line of columns so its ground level can be traversed on foot.
  function wing(x,z,len,d,floors,style='ivory',name='',rot=0){
    const redWall=style==='red'||style==='room', special=name==='崇学楼',classroom=style==='room'||special;
    // The west end faces the square. Allow three metres for the stair bay.
    const start=special?x-len/2+3+12:-80;
    const paint=redWall?red:style==='tan'?0xe2bc79:porcelain;
    const roof=redWall?0xd5d1c4:0x77797b, h=floors*H+.14;
    const a=Math.cos(rot),b=Math.sin(rot);
    const X=(u,t)=>x+u*a+t*b, Z=(u,t)=>z-u*b+t*a;
    const B=(u,y,t,w,h,d,c,cast=true)=>box(X(u,t),y,Z(u,t),w,h,d,c,rot,cast);
    const lock=(u,t,w,l)=>block(X(u,t),Z(u,t),Math.abs(a*w)+Math.abs(b*l),Math.abs(a*l)+Math.abs(b*w));
    const gallery=style!=='office' && style!=='tan';
    const half=d/2, rear=-half-(gallery?2.4:0),m=(half+rear)*.5, depth=half-rear;
    mark(X(0,m),Z(0,m),Math.abs(len*a)+Math.abs(depth*b),Math.abs(len*b)+Math.abs(depth*a),redWall?'red':'building');
    shadow(x,z,Math.abs(a)*len*1.35+Math.abs(b)*d*2.2,Math.abs(a)*d*2.2+Math.abs(b)*len*1.35);
    if(classroom){
      for(const [l,r] of [[x-len*.5,start],[start+12,x+len*.5]]){
        B((l+r)/2-x,H/2,0,r-l,H,d,paint);lock((l+r)/2-x,0,r-l,d);
      }
      B(0,(h+H)/2,0,len,h-H,d,paint);
      buildClassroom(scene,block,start,z,d,special,k.walkSurfaces);
      if(special){
        for(const dx of [-12,0]) for(const offset of [1.45,10.55]){
          const xx=start+dx+offset;
          if(dx){
            box(xx,1.39,z-6.05,1.64,2.5,.16,0x9c5e35);
            for(const sign of [-1,1])box(xx+sign*.4,1.88,z-6.14,.61,.97,.04,0x40515a);
          }
          const plate=dx?'第一教室':'高三（19）班';
          const side=dx?-1:1;
          box(xx,2.995,z+side*6.085,1.59,.47,.11,0xc5c7b8);
          label(xx,3,z+side*6.15,1.52,.39,dx?PI:0,plate,'#fffbea',dx?'#386558':'#952e20',false,true);
        }
      }
    }else {B(0,h/2,0,len,h,d,paint);lock(0,0,len,d)}
    B(0,classroom ? .079 : .115,m,len+.3,.12,depth+.36,cement);
    for(const s of [-1,1]){
      B(s*(len/2-.18),h+.45,m,.36,.94,depth,paint);
      B(0,h+.45,s===1?half-.16:rear+.16,len,.94,.32,paint);
    }
    B(0,h+.04,m,len-.38,.12,depth-.42,roof,false);
    const n=Math.round(len/4.65), gap=len/n;
    if(redWall){
      // Low gray masonry plinth below the terracotta. Keep the classroom opening clear.
      for(const s of [-1,1]){
        const t=s*(half+.09);
        for(let i=0;i<n;i++){
          const u=(i+.5)*gap-len/2,xx=X(u,0);
          if(classroom&&xx>=start-gap*.43&&xx<=start+12+gap*.43)continue;
          B(u,.44,t,gap-.035,.70,.105,0x8a969d,false);
          for(let j=1;j<=3;j++)B(u,.12+j*.176,t+s*.057,gap-.036,.019,.012,0xa4afb1,false);
        }
      }
    }
    if(redWall){
      // Terracotta walls, pale roof deck and thin white coping seen over the court.
      for(const s of [-1,1]){
        B(0,h+.93,s===1?half-.15:rear+.15,len+.1,.11,.39,0xe1d8ce,false);
        B(s*(len/2-.18),h+.93,m,.39,.11,depth+.12,0xe1d8ce,false);
      }
      for(let u=-len/2+3;u<len/2-2;u+=3.8){
        for(const t of [m-1.9,m+2.05]){
          B(u,h+.215,t,.115,.32,.115,0x778184,false);
          B(u,h+.394,t,.155,.06,.147,0xa5acaa,false);
        }
      }
    }
    for(let i=0;i<n;i++){
      let u=(i+.5)*gap-len/2;
      if(i%4===1){
        B(u,h+.29,m,.42,.49,.42,cement);
        B(u,h+.57,m,.57,.12,.57,white);
      }
      if(i%2===1&&gallery){
        const ux=u-gap*.5;
        B(ux,h/2,rear+.25,.58,h,.54,paint);
        lock(ux,rear+.25,.58,.54);
        if(!redWall) B(ux,.58,rear+.25,.61,1,.57,0x636769);
      }
      for(let j=0;j<floors;j++){
        const y=.14+H*j;
        if(!j&&classroom&&X(u,0)>start-gap*.42&&X(u,0)<start+12+gap*.42)continue;
        for(const s of [-1,1]){
          const t=s*(half+.026), door=(s<0&&i%3===1)||(j===0&&i%7===3);
          if(!j&&special&&s<0&&X(u,0)<start)continue;
          const W=door?1.62:gap*.74;
          if(door&&gallery&&s<0&&!redWall){
            B(u,y+1.36,t,W,2.72,.12,0x995f3d);
            B(u,y+1.85,t-.07,1.31,1,.03,0x3e525b,false);
            B(u,y+1.36,t-.1,.072,2.72,.07,0xb98158,false);
            continue;
          }
          B(u,y+(door?1.4:1.96),t,W+.24,door?2.8:2.46,.1,door?0x81796b:0xc8c4b9,false);
          windowAt(X(u,t+s*.075),y+(door?1.4:1.96),Z(u,t+s*.075),W,door?2.67:2.25,rot+(s<0?PI:0));
          if(redWall&&!door&&j>0){
            B(u,y+.79,t+s*.15,W+.36,.13,.31,0xebe5dd,false);
            for(let g=1;g<=9;g++)B(u+W*(g/10-.5),y+1.86,t+s*.126,.031,2.11,.04,0xb6c4c3,false);
            B(u,y+1.70,t+s*.132,W-.11,.033,.046,0xbac6c2,false);
            if(i%2===0){
              const q=u+gap*.35, t0=t+s*.24;
              B(q,y+.44,t0,.81,.55,.37,0xe0e3de,false);
              B(q,y+.45,t0+s*.2,.64,.39,.045,0x60696b,false);
              for(let g=-2;g<=2;g++)B(q,y+.45+g*.064,t0+s*.235,.63,.018,.03,0x9ca4a2,false);
            }
          }
          if(s>0){
            if(!door)B(u,y+.81,t+.1,W+.28,.12,.33,white,false);
            if(i%2===0&&len>35&&style!=='office'&&(!redWall||j===0)) {
              B(u+gap*.375,y+.43,t+.23,1.04,.64,.46,0xe7e1d2);
              B(u+gap*.375,y+.43,t+.468,.69,.46,.032,0x7c8689,false);
            }
          }
        }
      }
    }
    for(let j=0;j<floors;j++){
      const y=.14+H*j;
      if(j!==0)B(0,y,half+.06,len+.1,.16,.19,redWall?0xf7d8b6:0xd9d4cb);
      B(0,y+H-.04,rear+1.23,len,.27,2.65,paint);
      if(j>0&&gallery){
        if(name.startsWith('崇')){
          for(let i=0;i<n;i++){
            const u=(i+.5)*gap-len/2;
            if(i%2)B(u,y+.44,rear+.23,gap,.84,.21,paint);
            else{
              B(u,y+.17,rear+.23,gap,.27,.21,paint);
              for(let t=1;t<22;t++)B(u+gap*(t/22-.5),y+.71,rear+.23,.032,.84,.035,0x788485,false);
            }
          }
          if(j===3 && special)label(x-18,y+3.18,z-half-.13,9,.66,PI,'勤学善思　笃志力行','#fff1df','#b32225');
        }else if(redWall){
          for(let i=0;i<n;i++){
            const u=(i+.5)*gap-len/2;
            B(u,y+.23,rear+.23,gap,.42,.24,paint);
            if(i%3===0)B(u,y+.68,rear+.23,gap,.51,.24,paint);
            else for(let t=1;t<14;t++)B(u+gap*(t/14-.5),y+.77,rear+.23,.044,.66,.043,0x82908e,false);
          }
          B(0,y+.455,rear+.19,len,.055,.29,0xf0e1d0,false);
        }else B(0,y+.45,rear+.23,len,.82,.24,paint);
        B(0,y+1.14,rear+.21,len,.065,.12,0x4f6064);
        for(let i=0;i<=n*2;i++) B(i*gap/2-len/2,y+1,rear+.2,.06,.36,.06,0x5f6868,false);
      }
      for(let s of [-1,1]){
        B(s*len*.5,y+.06,m,.13,.2,depth,redWall?0xf3dbbe:0xded5cf,false);
        const mu=half*.16;
        windowAt(X(s*(len/2+.09),mu),y+2.2,Z(s*(len/2+.09),mu),.92,1.12,rot+s*PI/2);
        if(gallery){
          B(s*(len*.5-.24),y+1.94,rear+.18,.48,H,.48,paint);
          if(j>0)B(s*(len*.5-.05),y+1,rear+1.2,.13,.12,2.5,0x454c55);
        }
      }
    }
    if(len>42&&style!=='office'){
      for(const side of [-1,1]){
        const u=side*(len/2-2.5);
        B(u,h+.66,m,5,1.33,depth+.07,paint);
        if(style!=='tan'&&style!=='dorm'){
          B(u,h+3.2,m,.6,.5,depth,paint);
          for(let i=-1;i<=1;i++)B(u,h+2.25,m+i*(depth/2-.32),.6,1.98,.54,paint);
        }
      }
    }
    if(special){
      const px=71.52,pz=z-6.15;
      box(px,1.29,pz,.79,1.00,.12,0xa7aca9,0,false);
      box(px,1.29,pz-.068,.714,.922,.025,0xf1f1e8,0,false);
      label(px,1.53,pz-.085,.647,.194,PI,'消火栓','#c22b26','',false);
      box(px+.28,1.22,pz-.089,.035,.147,.035,0x6a7271,0,false);
      box(px,1.097,pz-.085,.495,.19,.022,0xb43432,0,false);
      for(let i=0;i<n;i++)if(i%2===1){
        const u=i*gap-len/2;
        B(u,.56,rear+.25,.606,1.12,.57,0xe3e5df,false);
        B(u,.075,rear+.25,.625,.15,.587,0x3d4745,false);
        for(let j=1;j<4;j++)B(u,j*.255,rear-.041,.60,.011,.012,0xc7ccca,false);
      }
    }
    // Match the photographed galleries without assigning numbered signs to uncertain footprints.
    if(gallery&&(redWall||name.startsWith('崇'))){
      const ceiling=H-.21;
      B(0,.165,rear+1.22,len-.48,.026,2.29,0xdedbd1,false);
      for(let i=0;i<n;i++){
        const u=(i+.5)*gap-len/2;
        B(u,.18,rear+1.22,.021,.009,2.28,0xbdb8a9,false);
        if(i%2===0){
          cyl(X(u,rear+1.24),ceiling,Z(u,rear+1.24),.177,.067,0x787873);
          cyl(X(u,rear+1.24),ceiling-.041,Z(u,rear+1.24),.151,.033,0xf5eee0);
        }
        if(i%2===1){
          B(u,ceiling-.12,rear+2.08,.048,.28,.05,0x484c4c,false);
          if(!special){
            B(u-gap*.5,.59,rear+.25,.617,1.10,.578,0xe6e6df,false);
            B(u-gap*.5,.22,rear+.25,.626,.105,.594,0x343735,false);
          }
        }
      }
      B(0,ceiling-.23,rear+2.08,len-.52,.075,.17,0x444748,false);
      B(0,.184,rear+1.20,len-.52,.006,.015,0xbdb8a9,false);
      if(redWall){
        for(let f=1;f<Math.min(floors,3);f++){
          const y=.14+f*H;
          B(0,y+.95,rear+.18,len-.52,.032,.055,0xa6aeaf,false);
          B(0,y+1.13,rear+.17,len-.52,.039,.063,0xc4cac8,false);
        }
      }
      if(special||style==='red'&&rot===0){
        const u=-len/2+2;
        const t=-half-.095;
        B(u,1.48,t,.34,.39,.14,0x858682,false);
        B(u,1.48,t-.076,.283,.325,.017,0xc0c0b6,false);
        B(u,1.57,t-.091,.209,.03,.017,0x424442,false);
        label(X(u,t-.10),1.485,Z(u,t-.10),.247,.06,rot+PI,'意见箱','#b5342a','',false);
      }
    }
    if(special)for(const xx of [65.5,68.8]){
      box(xx,2,z-6,2.85,2,.14,0xc3bcb0);
      windowAt(xx,2,z-6.1,2.72,1.9,PI);
    }
    if(name){
      const sign=-len/2-.15;
      label(X(sign,-3.8),h-2.25,Z(sign,-3.8),2.1,6.32,rot-PI/2,name,'#5b3d21','',true);
      panel(X(sign,-2.33),8.39,Z(sign,-2.33),5.7,7.7,rot-PI/2,poster);
    }
  }

  function main(){
    const z=-202,front=z+9,rail=0x9ea6a4;
    wing(0,z,85,18,6,'office');
    for(const s of [-1,1]){
      const sx=s*38.8;
      box(sx,12.26,front+.38,7.55,24.45,1.2,porcelain);
      box(sx,12.26,front+1,1.0,24.5,.12,0xefeee6);
      label(s*36.8,15.6,front+1.15,2.35,14,0,s===1?'敦品励学':'自强不息','#695132','',true);
      for(let j=0;j<3;j++){
        const x=s*(8.4+j*10.22);
        box(x,12.42,front+.47,.65,24.8,1.28,white);
        box(x,26,front+.47,.54,4.5,.57,0xbcc1be);
      }
      box(s*17.6,25.7,z+3,23,.46,.48,white);
      box(s*17.6,25.7,front+.5,23,.46,.48,white);
      for(let j=0;j<=9;j++)box(s*(6.1+2.55*j),25.7,z+6,.26,.34,7.55,white);
      label(s*17.86,24.24,front+1.26,14,2.54,0,s===1?'和谐发展':'以人为本','#aa241a');
    }
    // Round observatory and the white, concentric arch on the central glass bay.
    const dome=new T.Mesh(new T.SphereGeometry(4.8,48,24,0,2*PI,0,PI/2),new T.MeshPhongMaterial({color:0xc8d2d5,specular:0xeeffff,shininess:24}));
    dome.position.set(0,25.1,z+3.7);dome.castShadow=true;scene.add(dome);
    cyl(0,24.3,z+3.7,4.84,1.62,rail);
    for(let i=0;i<16;i++){
      const a=i*PI/8;
      const point=t=>v(4.82*Math.cos(t)*Math.cos(a),25.1+4.82*Math.sin(t),z+3.7+4.82*Math.cos(t)*Math.sin(a));
      for(let j=0;j<10;j++)line(point(j*PI/20),point((j+1)*PI/20),.034,0x637780);
    }
    for(const [x,t] of [[-26,'新'],[-15,'野'],[15,'一'],[26,'高']]){
      for(const side of [-1,1])box(x+side*.8,26.71,front-.23,.095,3,.11,0x874a3d);
      label(x,28.4,front-.08,4.1,4.16,0,t,'#cb291f','',false,true);
    }
    box(0,11.52,front+.57,10.8,22.98,1.04,white);
    box(0,12.6,front+1.1,9.1,15.78,.22,0x1c3852);
    for(let j=0;j<4;j++)box(0,4.7+3.9*j,front+1.24,9.7,.57,.24,white);
    for(const s of [-1,1]){
      box(s*2.27,10.46,front+1.24,.55,11.78,.21,white);
      box(s*1.52,9.5,front+1.24,.3,9.9,.23,white);
    }
    box(0,11.46,front+1.25,.39,13.66,.23,white);
    for(const s of [-1,1])for(let bay=0;bay<4;bay++){
      const x=s*(6.8+bay*8.4);
      box(x,24.27,front+.31,6.4,.105,.28,0xc5c8c1,0,false);
      box(x,24.98,front+.34,6.4,.10,.23,0xeeeee6,0,false);
      for(let u=-2;u<=2;u++)box(x+u*1.54,24.65,front+.35,.10,.71,.19,0xd2d6d0,0,false);
      if(bay<3){
        box(x,4.27,front+.54,5.25,.121,.47,0xdeddd3,0,false);
        box(x,4.12,front+.64,5.25,.067,.31,0x8c9390,0,false);
      }
    }
    for(let j=0;j<2;j++){
      const arch=new T.Mesh(new T.TorusGeometry(2.39-j*1.29,.26,8,40,PI),new T.MeshLambertMaterial({color:white}));
      arch.position.set(0,16.35,front+1.32); scene.add(arch);
    }
    for(const side of [-1,1])box(side*11.6,.44,-185.35,.55,.82,8.6,0xe4e4d8);
    slab(0,-184.5,23,7.1,0xc3c5bd,.096);
    for(let i=0;i<12;i++)box(0,.115+i*.05,-181.43-i*.56,22.9,.16+i*.1,.63,0xbec1bc);
    const crest=new T.MeshLambertMaterial({map:canvasMap(256,256,c=>{
      c.fillStyle='#ad2422';c.beginPath();c.arc(128,128,127,0,PI*2);c.fill();
      c.lineWidth=6;c.strokeStyle='#ffe7a8';c.beginPath();c.arc(128,128,112,0,PI*2);c.stroke();
      c.textAlign='center';c.font='bold 63px KaiTi,serif';c.fillStyle='#ffe3af';c.fillText('一高',128,139);
      c.font='bold 33px Georgia';c.fillText('1907',128,188);
    }),alphaTest:.5});
    panel(0,20.67,front+1.5,2.54,2.54,0,crest);
    // Translucent entry canopy with visible steel outriggers and the glass doors behind it.
    const canopy=new T.Mesh(new T.BoxGeometry(23,.067,4.18),new T.MeshLambertMaterial({color:0xb3c9c5,opacity:.49,transparent:true,depthWrite:false}));
    canopy.position.set(0,4.6,front+2.18);scene.add(canopy);
    box(0,4.515,front+4.285,23,.128,.18,0x697978);
    box(0,4.55,front+.143,23,.11,.17,0x788580);
    for(let i=-6;i<=6;i++){
      const x=i*1.8;
      box(x,4.527,front+2.20,.077,.082,4.19,0x70817f);
      line(v(x,5.41,front+.21),v(x,4.53,front+3.77),.033,0x767f7b);
    }
    for(const s of [-1,1]){
      box(s*3.87,1.69,front+1.55,2.02,3.3,.11,0x324c54);
      for(const d of [-1,1]){
        box(s*3.87+d*.49,1.68,front+1.62,.039,3.28,.041,0xcbd1ca);
        box(s*3.87+d*.29,1.47,front+1.66,.035,.43,.047,0xc8cfc7);
      }
      box(s*3.87,1.30,front+1.62,2.02,.047,.038,0x4f9baf);
    }
    for(let i=-2;i<=2;i++)windowAt(i*3.14,2.29,front+1.39,3,3.8);
    for(let s of [-1,1])box(s*10,2.18,front+3.66,.68,4.36,.72,white);
    box(0,.65,-188.96,23,1.29,2.75,0xbec1bc);
    for(let s of [-1,1])for(let j=0;j<3;j++){
      const x=s*(15.5+7.3*j);
      garden.tree(x,-186.7,14+j%2*3,'pine');
      garden.tree(x+s*2.3,-183.4,11.3);
      block(x,-186.7,.5,.5);block(x+s*2.3,-183.4,.46,.46);
      garden.hedge(x,-182,6.5,1.45,1.33);
    }
  }
  main();

  // West: a U-shaped red block, the older white courtyard and the library.
  wing(-96,-57.75,84,11.5,6,'room');
  wing(-96,-99,84,11.5,6,'red');
  wing(-132.5,-79,29.5,10.6,5,'red','',-PI/2);
  const shelter=new T.Mesh(new T.BoxGeometry(39,.08,3.5),new T.MeshLambertMaterial({color:0xcdb075,transparent:true,opacity:.75,depthWrite:false}));
  shelter.position.set(-103,2.89,-48.59);shelter.rotation.x=.072;scene.add(shelter);
  for(let i=0;i<=9;i++){
    const x=-122.5+i*4.33;
    cyl(x,1.29,-47,.048,2.58,0x8c806f);block(x,-47,.13,.13);
    line(v(x,2.48,-47),v(x,2.91,-50.27),.039,0x75695d);
  }
  box(-103,2.77,-46.87,39.24,.086,.11,0x8d7b61);
  // Pale metal handrail and the shallow thresholds at the east court entrance.
  for(let i=0;i<3;i++){
    const h=.12+.11*i;
    box(-57.2,h*.5,-62.96-.23*i,3.65,h,.25,0xa9aba7,0,false);
    box(-57.2,h-.009,-62.84-.23*i,3.67,.018,.024,0xcecec5,0,false);
  }
  const railColor=0xd8e0dc;
  for(const x of [-58.96,-55.48]){
    for(let i=0;i<=6;i++)cyl(x,.47+.027*i,-63.05-.225*i,.025,.94,railColor);
    line(v(x,.94,-63.05),v(x,1.103,-64.4),.036,railColor);
  }
  box(-61.18,.475,-64.56,.541,.86,.53,0x367253);
  box(-61.18,.936,-64.56,.607,.09,.586,0x477f5c);

  // Handrails and step edges read clearly from the nearby paved court.
  for(let i=0;i<3;i++){
    const z=-62.838-.23*i,y=.124+.11*i;
    for(let j=0;j<3;j++)box(-57.2,y+j*.001,z-.025-j*.019,3.58,.011,.009,0x707776,0,false);
    for(let j=-1;j<=1;j++)box(-57.2+j*.89,y-.017,z+.015,.009,.031,.034,0x858989,0,false);
  }
  for(const x of [-58.96,-55.48]){
    for(const z of [-63.05,-63.725,-64.4]){
      const y=.128+(-63.05-z)*.47;
      cyl(x,y,z,.081,.037,0xa2aca8);
      cyl(x,y+.56,z,.038,.075,0xb2bcba);
    }
    line(v(x,.63,-63.05),v(x,.791,-64.4),.021,0xaebbb8);
  }
  box(-61.18,1.005,-64.52,.31,.035,.29,0x294a35,0,false);
  wing(-96,-143,84,12,5);
  wing(-96,-184,84,12,5);
  wing(-62,-164.6,29,6.2,4,'ivory','',-PI/2);
  label(-57.93,15.72,-164.6,26,1.24,PI/2,'态度决定高度　细节决定成败');
  wing(-96,-226,84,14,5,'office');
  const glazed=new T.MeshLambertMaterial({map:canvasMap(384,180,(c,w,h)=>{
    const gradient=c.createLinearGradient(0,0,0,h);gradient.addColorStop(0,'#294d93');gradient.addColorStop(1,'#2258a1');
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
    for(let x=0;x<12;x++)for(let y=0;y<3;y++){
      c.fillStyle=['#6590b335','#3c70b45a','#1e397870','#426eaf50'][(x*7+y*3+x*y)%4];
      c.fillRect(x*32+1,y*60+1,30,58);
      c.fillStyle='#253e66';c.fillRect(x*32,y*60,1.4,60);c.fillRect(x*32,y*60,32,1.2);
    }
  })});
  const sashMat=new T.MeshLambertMaterial({color:0x305987,side:T.DoubleSide});
  for(const side of [-1,1])for(let j=0;j<4;j++){
    const y=5.94+j*H,x=-96+side*22.42;
    panel(x,y,-218.39,32.2,3.48,0,glazed);
    box(x,y+1.78,-218.33,32.58,.21,.25,0xede8e3,0,false);
    for(let i=0;i<6;i++){
      const px=-96+side*(8.75+i*5.33)+(j%2?.33:0);
      if(side>0&&Math.abs(px+79.8)<3.75&&j===1)continue;
      const sash=new T.Mesh(new T.PlaneGeometry(1.47,.51),sashMat);
      sash.position.set(px,y+.47,-218.22);sash.rotation.x=-.58;scene.add(sash);
      box(px,y+.264,-218.07,1.5,.049,.045,0x7397b7,0,false);
    }
  }
  box(-96,10,-218.5,12,20,1.3,white);
  for(const s of [-1,1])box(-96+s*5.52,21.08,-218.5,.96,2.32,1.3,white);
  box(-96,22.24,-218.5,12,.45,1.31,white);
  for(let j=0;j<5;j++)box(-96,4.16+j*3.89,-217.82,12.04,.205,.071,0xc7bcc2,0,false);
  box(-79.7,9.83,-217.90,6.21,3.32,1.10,white);
  windowAt(-79.7,10.1,-217.33,5.12,1.64);
  for(let j=-4;j<=4;j++){
    const x=-96+j*.8;
    box(x,3.24,-216.4,.06,.085,2.45,0x748078,0,false);
    if(j%2===0)line(v(x,4.10,-217.69),v(x,3.27,-215.47),.023,0x87928c);
  }
  label(-96,12,-217.77,2.95,11.4,0,'圖書樓','#463729','',true);
  for(const s of [-1,1])for(let j=0;j<9;j++)for(let i=0;i<2;i++)box(-96+(3.1+1.5*i)*s,2+j*1.94,-217.82,.73,.88,.14,0x475761);
  windowAt(-96,1.64,-217.75,5,3.1);
  box(-96,3.34,-216.86,7,.23,2.56,cement);

  // East wings are ordered from south to north along the plaza.
  [-58,-99,-143,-184,-225].forEach((z,i)=>wing(109,z,104,12,i<2?6:5,'ivory',['崇礼楼','崇学楼','崇文楼','崇雅楼',''][i]));
  for(let z of [-79,-164,-205]){
    wing(155,z,29,11,z===-79?6:5,'ivory','',-PI/2);
    if(z<-100)wing(70,z,29,5.4,4,'ivory','',PI/2);
  }
  label(66.99,15.77,-164,25,1.2,-PI/2,'态度决定高度　细节决定成败');
  // Northern courtyards. The peripheral footprints are deliberately simplified.
  for(let x of [-99,97]){
    for(let z of [-282,-323])wing(x,z,84,12,6,'dorm');
    for(let dx of [-32,32])wing(x+dx,-303,29,6,5,'dorm','',PI/2);
  }
  wing(0,-282,80,15,6,'tan');
  wing(0,-313,74,24,3,'office');
  for(let z of [-39,-205,-289,-408]){
    const len=z>-250?74:68,f=z>-250?6:5, x=227;
    for(let side of [-1,1])wing(x,z+side*19,len,11,f,'dorm');
    wing(x+len*.5-4,z,27,8,f,'dorm','',-PI/2);
    if(z<-250)wing(x-len*.5+4,z,27,7,f,'dorm','',PI/2);
    else wing(x+5,z,52,9,5,'dorm');
  }
  for(let z of [-119,-351]){
    const x=226,w=65,d=z===-119?64:47;
    mark(x,z,w,d,'red');block(x,z,w,d);
    box(x,7.14,z,w,14.28,d,0xcf5631);
    for(let side of [-1,1]){
      const a=side*PI/2,tx=x+side*(w/2+.08);
      panel(tx,11.84,z,d-.55,3.4,a,blue);
      for(let j=0;j<12;j++){
        const sz=z-d/2+(j+.5)*d/12;
        panel(tx,5.18,sz,d/14,7.35,a,blue);
        box(tx,6.92,sz-d/24,.38,13.72,.58,white);
      }
      panel(x,11.8,z+side*(d/2+.09),w-2,3.55,side===1?0:PI,blue);
      panel(x,5,z+side*(d/2+.09),w*.62,8.6,side===1?0:PI,blue);
      for(let j=-8;j<=8;j++)box(x+j*2.51,5,z+side*(d/2+.24),.67,9.98,.51,white);
    }
    for(let y of [1,9.34,14.1])box(x,y,z,w+1.8,.64,d+1.8,white);
    box(x,14.56,z,w+2.8,.34,d+2.8,0xd1d5d1);
    box(x-21,16.16,z+6,12,3,21,0xd86139);
  }
  for(let z of [-65,-168,-286,-386])wing(292,z,67,16,3,'office','',PI/2);
  return night=>windows.forEach((m,i)=>{
    m.emissive.setHex(night?(i>=2?0xfada9e:0x0a1017):0x000000);
    m.emissiveIntensity=i===5?.65:.9;
  });
}
