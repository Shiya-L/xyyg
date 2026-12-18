import * as T from 'three';
import {canvasMap,PI,v} from './kit.js';
import {entryDisplay} from './site-plan.js';
import {formatBeijingTime} from './pomodoro.js';

// The reference captures a vertical programme on a wide, dark LED matrix.
// Draw the campus graphics locally and overlay live online alumni/room info.
export function createLedDisplay(){
  const w=768,h=1152;
  const base=document.createElement('canvas');base.width=w;base.height=h;
  const bc=base.getContext('2d');
  const ink=bc.createLinearGradient(0,0,w*.3,h);
  ink.addColorStop(0,'#111820');ink.addColorStop(.47,'#541925');ink.addColorStop(1,'#120e19');
  bc.fillStyle=ink;bc.fillRect(0,0,w,h);
  const glow=bc.createRadialGradient(465,538,10,450,540,403);
  glow.addColorStop(0,'#feac42');glow.addColorStop(.46,'#e6381a');glow.addColorStop(1,'#8c102000');
  bc.fillStyle=glow;bc.fillRect(0,119,w,830);
  for(let i=0;i<130;i++){
    bc.fillStyle=i%3?'#ffd093aa':'#fc5418';
    bc.fillRect(i*97%w,247+(i*i*71)%618,2+i%4,2+i%3);
  }
  // Roof drum, columns and windows of the administration building.
  bc.fillStyle='#5c1721';bc.fillRect(56,355,656,205);bc.fillRect(302,306,164,66);
  bc.beginPath();bc.arc(384,309,68,PI,2*PI);bc.fill();
  bc.fillStyle='#fcaf58';
  for(let j=0;j<5;j++)for(let i=0;i<24;i++){
    const x=68+27*i;if(x>295&&x<464)continue;
    bc.fillRect(x,371+j*31,16,20);
  }
  for(let j=0;j<5;j++)bc.fillRect(312+j*34,344,9,170);
  for(let i=0;i<7;i++){
    bc.fillStyle=['#8e1321','#ba1318','#e93a15','#ffa735','#ffe290'][i%5];
    bc.beginPath();bc.moveTo(-5,480+13*i);bc.bezierCurveTo(330,660+14*i,494,320+13*i,776,455+13*i);
    bc.lineTo(776,580+15*i);bc.bezierCurveTo(480,415+12*i,338,725+12*i,-5,545+10*i);bc.fill();
  }
  bc.textAlign='center';bc.fillStyle='#f7d596';
  bc.font='bold 46px SimSun,serif';bc.fillText('新 野 县 第 一 高 级 中 学',384,96);
  bc.fillRect(88,134,592,3);
  bc.font='bold 78px KaiTi,serif';bc.fillStyle='#fff4db';bc.fillText('敦品励学 · 自强不息',384,238);
  bc.font='bold 32px SimSun,serif';bc.fillStyle='#e6bda3';bc.fillText('新 野 一 高   ·   校 园 漫 游',384,1088);

  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d');
  const legacyTex=new T.CanvasTexture(canvas);
  legacyTex.colorSpace=T.SRGBColorSpace;legacyTex.anisotropy=4;
  const gltfTex=new T.CanvasTexture(canvas);
  gltfTex.colorSpace=T.SRGBColorSpace;gltfTex.anisotropy=4;gltfTex.flipY=false;

  let lastSig='';
  function update(status=null){
    const bj=formatBeijingTime();
    const online=status?.onlinePlayers??0;
    const rooms=Array.isArray(status?.rooms)?status.rooms.slice(0,4):[];
    const sig=bj+'|'+online+'|'+rooms.map(r=>r.code+':'+r.players+':'+(r.mode||'')).join(',');
    if(sig===lastSig)return false;
    lastSig=sig;

    c.drawImage(base,0,0);
    // Live LED telemetry board
    c.fillStyle='rgba(15, 22, 34, 0.86)';
    c.strokeStyle='rgba(255, 211, 132, 0.72)';
    c.lineWidth=4;
    c.beginPath();c.roundRect(54,668,w-108,356,22);c.fill();c.stroke();

    c.textAlign='left';
    c.fillStyle='#67e8a5';
    c.beginPath();c.arc(96,724,11,0,PI*2);c.fill();
    c.fillStyle='#ffefc8';
    c.font='bold 34px "Microsoft YaHei",system-ui,sans-serif';
    c.fillText(`在线校友 ${online} 人`,122,736);
    c.textAlign='right';
    c.fillStyle='#ffd27d';
    c.font='bold 30px system-ui,sans-serif';
    c.fillText('北京时间 '+bj,w-88,735);

    c.strokeStyle='rgba(255, 219, 155, 0.28)';
    c.lineWidth=2;
    c.beginPath();c.moveTo(84,764);c.lineTo(w-84,764);c.stroke();

    if(rooms.length){
      c.textAlign='left';
      c.fillStyle='#f7d596';
      c.font='bold 26px "Microsoft YaHei",system-ui,sans-serif';
      c.fillText('当前活跃联机房间（输入房间码即可加入）',86,808);
      rooms.forEach((rm,idx)=>{
        const col=idx%2,row=Math.floor(idx/2);
        const rx=84+col*308,ry=832+row*84;
        c.fillStyle='rgba(255, 240, 200, 0.12)';
        c.strokeStyle='rgba(255, 206, 120, 0.45)';
        c.lineWidth=2;
        c.beginPath();c.roundRect(rx,ry,292,68,14);c.fill();c.stroke();
        c.fillStyle='#fff6db';
        c.font='bold 32px monospace';
        c.textAlign='left';
        c.fillText(rm.code,rx+20,ry+45);
        c.fillStyle='#ffd27d';
        c.font='bold 22px "Microsoft YaHei",system-ui,sans-serif';
        c.textAlign='right';
        const tag=rm.mode==='hideseek'?'躲猫猫 ':'';
        c.fillText(`${tag}${rm.players}/${rm.maxPeers}人`,rx+274,ry+43);
      });
    }else{
      c.textAlign='center';
      c.fillStyle='#ffecc2';
      c.font='bold 32px "Microsoft YaHei",system-ui,sans-serif';
      c.fillText('欢迎回到新野一高',384,864);
      c.fillStyle='#d8c5a0';
      c.font='26px "Microsoft YaHei",system-ui,sans-serif';
      c.fillText('点击顶栏「联机」创建房间，邀请同学同游校园',384,922);
      c.fillText('南侧读报栏已开放「校友留言墙」',384,972);
    }

    // LED matrix scanlines
    c.fillStyle='#100f1988';
    for(let y=0;y<h;y+=6)c.fillRect(0,y,w,2);
    c.fillStyle='#11172244';
    for(let x=0;x<w;x+=6)c.fillRect(x,0,1,h);

    legacyTex.needsUpdate=true;
    gltfTex.needsUpdate=true;
    return true;
  }

  update(null);
  return {
    legacyMaterial:new T.MeshBasicMaterial({map:legacyTex}),
    attachToGateModel(model){
      model?.traverse(o=>{
        if(!o.isMesh)return;
        const m=o.material;
        if(m&&m.name==='IN01.09_LED'){
          if(m.map&&m.map!==gltfTex)m.map.dispose();
          m.map=gltfTex;
          m.needsUpdate=true;
        }
      });
    },
    update,
  };
}

function display(k,modeled,ledMaterial){
  const {x,z,yaw:a,width:w,depth:d,top}=entryDisplay;
  const left=w/2,front=d/2,bottom=2.17,h=top-bottom,mid=bottom+h/2;
  const cs=Math.cos(a),sn=Math.sin(a);
  const X=(u,t)=>x+u*cs+t*sn,Z=(u,t)=>z-u*sn+t*cs;
  const B=(u,y,t,l,height,depth,col,cast=false)=>k.box(X(u,t),y,Z(u,t),l,height,depth,col,a,cast);
  k.mark(x,z,w*cs+d*Math.abs(sn),d*cs+w*Math.abs(sn),'screen');
  for(const u of [-2.72,2.72]){
    const px=X(u,0),pz=Z(u,0);
    k.block(px,pz,.64,.64,top+.46);k.shadow(px,pz,2.25,1.84,.157);
  }
  if(modeled)return;
  const steel=0x7b8184,trim=0x626b71,edge=0x394347;
  const metal=new T.MeshPhongMaterial({specular:0x636567,shininess:31});
  const post=new T.CylinderGeometry(1,1,1,32);
  const cap=new T.SphereGeometry(1,20,8,0,2*PI,0,PI/2);
  const gusset=new T.Shape();
  gusset.moveTo(0,0);gusset.lineTo(.159,0);gusset.lineTo(0,.238);gusset.closePath();
  const fin=new T.ExtrudeGeometry(gusset,{depth:.019,bevelEnabled:false});
  for(const u of [-2.72,2.72]){
    const px=X(u,0),pz=Z(u,0);
    const ring=(y,r,h,c)=>k.push(post,metal,px,y,pz,r,h,r,c);
    ring((bottom+.16)/2,.29,bottom-.14,steel);
    ring(.178,.44,.076,trim);ring(.225,.283,.038,edge);
    ring(bottom-.09,.315,.14,trim);ring(bottom-.025,.38,.05,edge);
    for(let i=0;i<8;i++){
      const t=i*PI/4;
      k.push(fin,metal,px+.258*Math.cos(t),.216,pz-.258*Math.sin(t),1,1,1,trim,t);
      k.cyl(px+.371*Math.cos(t+.39),.238,pz-.371*Math.sin(t+.39),.026,.048,edge);
    }
  }
  B(0,mid,0,w,h,d,edge,true);
  B(0,mid,front+.009,w-.40,h-.4,.034,0x101318);
  B(0,mid,front+.029,w-.48,h-.48,.015,0x19191d);
  const panelDepth=front+.043;
  k.panel(X(0,panelDepth),mid,Z(0,panelDepth),3.93,h-.49,a,ledMaterial);
  // Brushed sheet-metal cassettes and narrow shadow gaps around the face.
  for(const s of [-1,1]){
    for(let j=0;j<10;j++){
      const step=w/10,u=-left+step*(j+.5);
      B(u,mid+s*(h/2-.115),0,step-.014,.23,d+.105,j%3?steel:0x898f8e);
    }
    for(let i=0;i<7;i++){
      const step=(h-.46)/7,y=bottom+.23+step*(i+.5);
      B(s*(left-.109),y,0,.24,step-.012,d+.098,i%3?steel:0x888e8f);
      if(i<4)continue;
      B(s*(left+.018),y,0,.028,.55,.57,0x242829);
      for(let j=-3;j<=3;j++)B(s*(left+.05),y+j*.071,0,.064,.03,.52,trim);
      for(const t of [-.286,.286])B(s*(left+.048),y,t,.04,.55,.028,0xa1a5a5);
    }
    B(0,mid+s*(h/2-.235),front+.04,w-.45,.023,.014,0xb4bab7);
    B(s*(left-.23),mid,front+.04,.026,h-.44,.014,0xb4bab7);
  }
  for(let j=0;j<8;j++){
    const u=(j-3.5)*1.23;
    B(u,mid,-front-.025,1.215,h-.53,.062,trim);
    for(let i=0;i<4;i++)B(u+.47,mid-.24+i*.085,-front-.064,.13,.03,.036,edge);
  }
  for(const u of [-3.79,-1.27,1.27,3.79]){
    const px=X(u,0),pz=Z(u,0);
    k.cyl(px,top+.05,pz,.238,.1,edge);
    k.push(cap,metal,px,top+.09,pz,.271,.18,.271,0xb1b6b3);
    for(let j=0;j<12;j++){
      const a=j*PI/6;
      k.line(v(px+.267*Math.cos(a),top+.095,pz+.267*Math.sin(a)),
        v(px+.17*Math.cos(a),top+.23,pz+.17*Math.sin(a)),.012,trim);
    }
  }
}

// Four separate graphic layouts in the same painted steel display case.
function boardFace(index){
  return new T.MeshLambertMaterial({map:canvasMap(768,448,(c,w,h)=>{
    const tone=['#537666','#316578','#6e4b39','#416450'][index];
    const paper=c.createLinearGradient(0,0,w,h);
    paper.addColorStop(0,'#e9e6d7');paper.addColorStop(.46,'#fcfbf2');paper.addColorStop(1,'#c6c8b8');
    c.fillStyle=paper;c.fillRect(0,0,w,h);
    c.fillStyle=tone;c.fillRect(16,18,7,38);c.fillRect(17,68,w-34,2);
    c.font='bold 32px SimSun,serif';c.fillText(['书香校园','运动时光','校园剪影','美丽一高'][index],38,49);
    c.font='18px SimSun,serif';c.fillText('新野县第一高级中学',575,47);
    function scene(x,y,width,height,n){
      c.save();c.translate(x,y);c.scale(width/300,height/180);
      c.beginPath();c.rect(0,0,300,180);c.clip();
      c.fillStyle='#9cbcc9';c.fillRect(0,0,300,180);
      c.fillStyle='#779164';c.fillRect(0,110,300,70);
      if(n%4===1){
        c.fillStyle='#b86547';c.fillRect(0,139,300,41);
        for(let i=0;i<4;i++){c.fillStyle='#f6eee1';c.fillRect(0,145+i*9,300,1.7)}
        c.strokeStyle='#fbf5df';c.lineWidth=4;c.strokeRect(88,84,116,51);
      }else{
        c.fillStyle=n%4===2?'#b3644c':'#e2ded2';c.fillRect(15,31,270,114);
        for(let j=0;j<5;j++){
          c.fillStyle='#5a7074';
          for(let i=0;i<14;i++)c.fillRect(21+i*19,37+21*j,14,14);
          c.fillStyle='#f8eede';c.fillRect(15,53+j*21,270,3);
        }
        c.fillStyle='#e3cbb4';c.beginPath();c.moveTo(108,145);c.lineTo(192,145);
        c.lineTo(269,180);c.lineTo(31,180);c.fill();
      }
      for(let i=0;i<54;i++){
        const u=(i*137+n*11)%300;
        if(n%4!==1&&u>75&&u<229)continue;
        c.fillStyle=['#3b6346','#63834e','#80995f','#405e3b'][i%4];
        c.beginPath();c.arc(u,(n%4===1?95:91)+(19*i)%34,9+i%14,0,2*PI);c.fill();
      }
      c.restore();
    }
    function column(x,y,width,rows){
      c.fillStyle=tone;c.fillRect(x,y,width*.48,7);
      c.fillStyle='#4e5654';
      for(let j=0;j<rows;j++)for(let i=0;i<Math.floor(width/7)-(j%6===5?9:0);i++){
        const a=(i*5+j*17+index)%11;
        if(!a)continue;
        c.fillRect(x+i*7,y+17+j*10,3+a%3,2+a%4);
      }
    }
    if(index%2===0){
      scene(22,88,317,179,index);column(22,282,317,13);
      column(361,89,380,13);scene(361,247,184,118,index+1);scene(557,247,184,118,index+2);
      column(361,378,380,3);
    }else for(let j=0;j<3;j++){
      const x=23+j*245;
      scene(x,j===1?281:88,231,136,index+j);
      column(x,j===1?88:241,231,16);
    }
    const sheen=c.createLinearGradient(0,0,80,h);
    sheen.addColorStop(0,'#21332d3b');sheen.addColorStop(.4,'#c4d9e828');sheen.addColorStop(1,'#4a5b5517');
    c.fillStyle=sheen;c.fillRect(0,0,w,h);
  })});
}

function noticeBoards(k,modeled){
  const {x,z,yaw:a,step,top}=entryDisplay.notice;
  const A=.146, yScale=(top-A)/(2.535-A), Y=y=>A+(y-A)*yScale;
  const X=(u,t)=>x+u*Math.cos(a)+t*Math.sin(a);
  const Z=(u,t)=>z-u*Math.sin(a)+t*Math.cos(a);
  const B=(u,y,t,w,h,d,col,cast=false)=>k.box(X(u,t),Y(y),Z(u,t),w,h*yScale,d,col,a,cast);
  const maroon=0x6b3028,cream=0xd3cdba;
  // Footings remain on the existing paved island; no overlapping pad.
  for(let j=-2;j<=2;j++){
    const u=j*step;
    k.block(X(u,0),Z(u,0),.16,.21,top);
    if(modeled)continue;
    B(u,1.26,0,.103,2.24,.133,maroon,true);
    B(u,.224,0,.188,.16,.2,0x59564c);
    B(u,2.39,0,.142,.062,.166,cream);
  }
  for(let i=0;i<4;i++){
    const u=(i-1.5)*step;
    // Short overlapping sections follow the cases without fencing off the aisle.
    for(let j=-3;j<=3;j++){
      const t=u+j*step/7;
      k.block(X(t,0),Z(t,0),.29,.29,top);
    }
    k.shadow(X(u,0),Z(u,0),3.6,1.54,.157);
    if(modeled)continue;
    B(u,1.46,0,step-.08,1.22,.112,maroon,true);
    B(u,1.46,.06,step-.154,1.13,.03,cream);
    k.panel(X(u,.079),Y(1.46),Z(u,.079),step-.225,1.023*yScale,a,boardFace(i));
    B(u,2.193,0,step-.08,.242,.1,0x592b23);
    k.label(X(u,.059),Y(2.195),Z(u,.059),.91,.161*yScale,a,['读书园地','体 育','校园风采','校园文化'][i],'#f6e2b3');
    B(u,2.335,0,step,.052,.48,0x8f918a,true);
    B(u,2.364,0,step-.012,.034,.365,cream);
    for(const side of [-1,1]){
      const p=u+side*.45;
      k.line(v(X(p,.08),Y(2.36),Z(p,.08)),v(X(p,.46),Y(2.51),Z(p,.46)),.017,cream);
      B(p,2.51,.45,.34,.054,.153,0xd6d7d2);
      B(p,2.475,.45,.285,.024,.111,0xeee9dd);
    }
    for(const s of [-1,1]){
      B(u+s*(step*.5-.095),1.46,.084,.025,1.09,.024,0x8d8b7e);
      B(u,1.46+s*.546,.084,step-.14,.028,.04,0x95938a);
      B(u+s*.72,2.405,.052,.107,.052,.22,0x66675e);
      k.cyl(X(u+s*.676,.074),Y(.866),Z(u+s*.676,.074),.02,.058,0xc3ac83);
    }
  }
}

// The granite spheres have a short stepped foot, with stone chips varying
// in value and contact shading at the underside.
function bollards(k,modeled){
  for(const [x,z] of entryDisplay.stones){
    k.block(x,z,.52,.52,.69);
    k.shadow(x,z,1.18,.96,.159);k.shadow(x+.1,z-.08,.78,.68,.161);
  }
  if(modeled)return;
  const stone=new T.MeshLambertMaterial({map:canvasMap(256,128,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#dcd9cf');g.addColorStop(.49,'#c6c5bd');g.addColorStop(1,'#7c776f');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<10600;i++){
      c.fillStyle=i%3?'#625f5940':'#fffdf08c';c.fillRect(i*71.7%w,i*i*.347%h,.84,.87);
    }
  })});
  const sphere=new T.SphereGeometry(.236,28,19);
  const foot=new T.LatheGeometry([[0,0],[.317,0],[.317,.057],[.29,.077],[.226,.09],[.2,.13],[0,.13]].map(p=>new T.Vector2(...p)),28);
  for(const [i,[x,z]] of entryDisplay.stones.entries()){
    k.push(foot,stone,x,.146,z,.82,.73,.82,0xbab8b1);
    k.push(sphere,stone,x,.45,z,1,1,1,i%2?0xf3f3ef:0xffffff);
  }
}

// One sampled edge drives the paved island, granite edging and white line.
// The surface beyond the kerb drops back to the level of the asphalt.
function forecourt(k,tar,modeled){
  k.slab(10,-35.315,36,.67,0x696e74,.097,0,tar);
  // A straight threshold across the pedestrian opening, then the rounded
  // nose of the screen island. Offset the gutter and paint normal to the kerb.
  const P=(x,z)=>new T.Vector2(x,z);
  const edge=[P(2.35,-35.65)];
  function curve(n,...points){
    const arc=new T.CubicBezierCurve(edge.at(-1),...points);
    edge.push(...arc.getSpacedPoints(n).slice(1));
  }
  curve(22,P(6,-35.65),P(10,-35.65),P(14.26,-35.65));
  curve(6,P(15.85,-35.65),P(16.07,-35.14),P(16.2,-34.56));
  curve(12,P(16.66,-32.51),P(17.04,-32.24),P(18.77,-32.57));
  curve(19,P(22.1,-33.2),P(26.3,-35),P(28,-35));
  const rear=x=>Math.max(-45.8,-39-(x-2.35)*1.04,Math.min(-41.8,-45.8+(x-12)*1.2));
  for(let j=1;j<edge.length;j++){
    const {x,y:z}=edge[j-1],{x:u,y:t}=edge[j];
    const mx=(u+x)/2,mz=(t+z)/2,back=rear(mx);
    k.walkSurfaces.push([mx,(mz+back)/2,u-x+.01,mz-back,.064]);
  }
  if(!modeled){
    const geometry=new T.BufferGeometry(),vertices=[],uv=[],indices=[];
    for(const [i,{x,y:z}] of edge.entries()){
      for(const t of [rear(x),z]){
        vertices.push(x,.146,t);uv.push(x/3,-t/3);
      }
      const n=2*i;
      if(i)indices.push(n-2,n-1,n,n,n-1,n+1);
    }
    geometry.setIndex(indices);
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.computeVertexNormals();
    const brick=canvasMap(512,512,(c,w,h)=>{
      c.fillStyle='#867d70';c.fillRect(0,0,w,h);
      for(let j=0;j<24;j++)for(let i=-1;i<12;i++){
        c.fillStyle=['#987a69','#967f72','#9d8076','#a68b7f','#917a6f'][(i*j+19*j+3*i+99)%5];
        c.fillRect((i+.5*(j%2))*w/12,j*h/24,w/12-1.3,h/24-1.4);
      }
      for(let i=0;i<26000;i++){
        c.fillStyle=i%2?'#4433251e':'#fff9dc2b';c.fillRect(i*17.117%w,i*i*.111%h,1.9,1.4);
      }
    });
    brick.wrapS=brick.wrapT=T.RepeatWrapping;
    k.push(geometry,new T.MeshLambertMaterial({map:brick}),0,0,0,1,1,1,0xffffff,0,false);
    for(let j=1;j<edge.length;j++){
      const {x,y:z}=edge[j-1],{x:u,y:t}=edge[j],angle=-Math.atan2(t-z,u-x);
      const len=Math.hypot(u-x,t-z),mx=(u+x)/2,mz=(t+z)/2;
      const strip=(offset,w,color,h)=>k.slab(mx+offset*Math.sin(angle),mz+offset*Math.cos(angle),
        len+(j>22&&j<=40?.116:.016),w,color,h,angle);
      k.box(mx,.112,mz,len-.004,.106,.16,j%3?0xaea49a:0x9a9289,angle,false);
      strip(.136,.102,0x514e4b,.102);
      if(j>22)strip(.248,.113,0xede7db,.104);

    }
    // The through lane and plaza paving meet without a white stripe across the path.
    for(const [x,z] of [[14.17,-35.24],[26.9,-34.38]]){
      k.box(x,.095,z,.57,.037,.34,0x434641,0,false);
      for(let j=-3;j<=3;j++)k.box(x+j*.073,.12,z,.026,.012,.295,0x8d9086,0,false);
    }
  }
  // The opposite planted verge follows the other side of the plaza opening.
  for(let j=0;j<32;j++){
    const x=-39.5+j;
    k.box(x,.109,-35.73,.99,.129,.18,0xbab2a1,0,false);
    k.slab(x,-35.37,1.01,.1,0xede7db,.106);
    k.slab(x,-35.53,1.01,.14,0x504e46,.103);
  }
  k.slab(-24,-35.39,32,.8,0x696e74,.097,0,tar);
  k.slab(-24,-35.89,32,.22,0xb8ae9c,.1);
}

function infoDesk(k){
  const {x,z,yaw}=entryDisplay.infoDesk;
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const X=(u,t)=>x+u*c+t*s,Z=(u,t)=>z-u*s+t*c;
  const B=(u,y,t,w,h,d,col)=>k.box(X(u,t),y,Z(u,t),w,h,d,col,yaw);
  // Granite base, school-green counter, wooden top, and slim canopy frame
  B(0,.15,0,2.52,.14,1.34,0xb8b2a6);
  B(0,.66,.12,2.14,.88,.76,0x1f4f49);
  B(0,1.12,.14,2.24,.07,.86,0xe8dec8);
  B(0,.66,.51,1.88,.62,.03,0x143330);
  // Front illuminated signboard
  const frontMat=new T.MeshBasicMaterial({map:canvasMap(512,192,(ctx,w,h)=>{
    const g=ctx.createLinearGradient(0,0,w,h);
    g.addColorStop(0,'#133a36');g.addColorStop(1,'#1e5a50');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#ffd992';ctx.lineWidth=6;ctx.strokeRect(10,10,w-20,h-20);
    ctx.fillStyle='#ffe8b4';ctx.textAlign='center';ctx.font='bold 42px SimSun,serif';
    ctx.fillText('校园咨询台',w/2,84);
    ctx.fillStyle='#a8f0dc';ctx.font='bold 24px "Microsoft YaHei",sans-serif';
    ctx.fillText('AI 导览小助手 · 小新（按 K 提问）',w/2,138);
  })});
  k.panel(X(0,.535),0.68,Z(0,.535),1.82,.58,yaw,frontMat);
  // Canopy posts and roof
  for(const side of [-1.06,1.06]){
    B(side,1.32,-.32,.08,2.2,.08,0x495b59);
  }
  B(0,2.42,-.06,2.44,.08,1.22,0x234c47);
  B(0,2.48,-.06,2.48,.04,1.26,0xdacfb9);
  // Mini sloped touchscreen console on desk
  B(.52,1.22,.16,.44,.16,.28,0x273538);
  B(.52,1.28,.22,.36,.08,.18,0x7ce6d8);
  // Cute blocky campus guide robot "XiaoXin" perched behind the counter
  const rx=-.28,rt=-.18;
  B(rx,.86,rt,.46,.56,.34,0xf3f6f2); // torso
  B(rx,.90,rt+.175,.10,.26,.02,0xd85d3c); // school tie
  B(rx,1.36,rt,.48,.42,.40,0xf8faf7); // head
  B(rx,1.36,rt+.205,.38,.22,.02,0x12272c); // visor
  B(rx-.09,1.37,rt+.22,.07,.07,.015,0x64ffe4); // left glowing eye
  B(rx+.09,1.37,rt+.22,.07,.07,.015,0x64ffe4); // right glowing eye
  B(rx,1.60,rt,.54,.06,.46,0x1f4f49); // cap brim
  B(rx,1.69,rt,.035,.16,.035,0x93a8a5); // antenna
  B(rx,1.79,rt,.08,.08,.08,0xffdb8a); // glowing beacon tip
  B(rx-.31,.94,rt,.12,.38,.14,0x2c6e63); // left arm
  B(rx+.31,1.06,rt+.08,.12,.38,.14,0x2c6e63); // raised waving right arm
  k.block(x,z,2.4,1.35,2.55);
  k.shadow(x,z,3.1,2.0,.15);
}

export function entranceDisplay(k,g,tree,tar,modeled=false,led=null){
  const activeLed=led||createLedDisplay();
  forecourt(k,tar,modeled);display(k,modeled,activeLed.legacyMaterial);noticeBoards(k,modeled);bollards(k,modeled);infoDesk(k);
  // Narrow yellow sleeve and mast stay on the screen island.
  const [px,pz]=entryDisplay.pole;
  if(!modeled){
    k.cyl(px,1.86,pz,.059,3.45,0xa7a89e);
    k.cyl(px,.615,pz,.106,.94,0xe0aa3c);
    k.cyl(px,1.092,pz,.111,.054,0x74674c);
    k.cyl(px,.185,pz,.16,.079,0x776e5b);
  }
  k.block(px,pz,.24,.24,3.6);k.shadow(px,pz,.88,.74,.16);
  // Tree well behind the granite row; clear of the central footpath.
  k.slab(3.16,-38.39,1.53,1.25,0xb2aa9b,.148);
  k.slab(3.16,-38.39,1.39,1.12,0x554636,.151);
  tree(3.16,-38.39,8.48,'evergreen');
  k.shadow(3.16,-38.39,7.3,6.9,.156);

  k.shadow(22.5,-38.7,17,8.8,.156);
  k.shadow(25.8,-37.2,9,6.8,.156);
  for(const [x,z,h] of [[10.4,-47.4,11.8],[13.6,-45.6,10.3],[17.1,-45.6,13.9],
    [20.8,-44.9,12.4],[24.4,-45.8,16.4],[27.7,-44.6,14.5],[31.6,-42.7,15.4],
    [-10.9,-41.2,10.6],[-9.9,-45,10.8],[-16.7,-40.8,10.4],[-24,-39.1,10.3],
    [-9.4,-50.6,14.3],[-10.7,-57.8,14.9],[-15.4,-51.3,12.2],
    [-32.2,-40.2,9.3],[11.5,-46.6,8.2],[18.8,-43,7.4],[26.4,-42.9,8.3]])
    tree(x,z,h,'evergreen');
  const n=entryDisplay.notice;
  for(let i=0;i<8;i++){
    const u=-3.55+i*1.18,t=-.66,z=n.z-u*Math.sin(n.yaw)+t*Math.cos(n.yaw);
    const x=Math.max(8.42,n.x+u*Math.cos(n.yaw)+t*Math.sin(n.yaw));
    g.hedge(x,z,.74,1.34,1.04+(i%3)*.051,0x304729);
    k.block(x,z,.72,1.18,1.12);
  }
  for(const [x,z,w] of [[11.9,-46.60,4.8],[15.3,-43.64,3.1],[22.3,-41.54,12.9],[28.9,-39.6,1.4]]){
    g.hedge(x,z,w,1.56,1.56,0x223822);
    k.shadow(x,z,w*1.46,4,.155);
  }
}
