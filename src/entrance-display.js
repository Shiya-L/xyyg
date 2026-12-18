import * as T from 'three';
import {canvasMap,PI,v} from './kit.js';
import {entryDisplay,entryRear,entryPlanting,entryGreenHedges,entryGreenJoins} from './site-plan.js';

// The reference captures a vertical programme on a wide, dark LED matrix.
// Draw the campus graphics locally, with no photographs in the offline file.
function ledPanel(){
  const map=canvasMap(768,1152,(c,w,h)=>{
    const ink=c.createLinearGradient(0,0,w*.3,h);
    ink.addColorStop(0,'#111820');ink.addColorStop(.47,'#541925');ink.addColorStop(1,'#120e19');
    c.fillStyle=ink;c.fillRect(0,0,w,h);
    const glow=c.createRadialGradient(465,538,10,450,540,403);
    glow.addColorStop(0,'#feac42');glow.addColorStop(.46,'#e6381a');glow.addColorStop(1,'#8c102000');
    c.fillStyle=glow;c.fillRect(0,119,w,830);
    for(let i=0;i<130;i++){
      c.fillStyle=i%3?'#ffd093aa':'#fc5418';
      c.fillRect(i*97%w,247+(i*i*71)%618,2+i%4,2+i%3);
    }
    // Roof drum, columns and windows of the administration building.
    c.fillStyle='#5c1721';c.fillRect(56,451,656,217);c.fillRect(302,400,164,68);
    c.beginPath();c.arc(384,403,70,PI,2*PI);c.fill();
    c.fillStyle='#fcaf58';
    for(let j=0;j<5;j++)for(let i=0;i<24;i++){
      const x=68+27*i;if(x>295&&x<464)continue;
      c.fillRect(x,467+j*32,16,21);
    }
    for(let j=0;j<5;j++)c.fillRect(312+j*34,438,9,177);
    for(let i=0;i<9;i++){
      c.fillStyle=['#8e1321','#ba1318','#e93a15','#ffa735','#ffe290'][i%5];
      c.beginPath();c.moveTo(-5,578+15*i);c.bezierCurveTo(330,788+16*i,494,389+15*i,776,549+15*i);
      c.lineTo(776,704+18*i);c.bezierCurveTo(480,489+14*i,338,867+14*i,-5,653+12*i);c.fill();
    }
    c.textAlign='center';c.fillStyle='#f7d596';
    c.font='bold 46px SimSun,serif';c.fillText('新 野 县 第 一 高 级 中 学',384,104);
    c.fillRect(88,144,592,3);
    c.font='bold 89px KaiTi,serif';c.fillStyle='#fff4db';c.fillText('敦品励学',384,281);
    c.fillText('自强不息',384,910);
    c.font='bold 34px SimSun,serif';c.fillStyle='#e6bda3';c.fillText('新 野 一 高   ·   校 园 风 采',384,1026);
    c.fillStyle='#100f19a0';
    for(let y=0;y<h;y+=6)c.fillRect(0,y,w,2);
    c.fillStyle='#11172255';
    for(let x=0;x<w;x+=6)c.fillRect(x,0,1,h);
  });
  const material=new T.MeshBasicMaterial({map});
  material.name='CAMPUS_ENTRY_LED_LEGACY';
  return material;
}

function display(k,modeled){
  const {x,z,yaw:a,width:w,depth:d,bottom,top,postOffset,postSpan}=entryDisplay;
  const left=w/2,front=d/2,h=top-bottom,mid=bottom+h/2;
  const cs=Math.cos(a),sn=Math.sin(a);
  const X=(u,t)=>x+u*cs+t*sn,Z=(u,t)=>z-u*sn+t*cs;
  const B=(u,y,t,l,height,depth,col,cast=false)=>k.box(X(u,t),y,Z(u,t),l,height,depth,col,a,cast);
  k.mark(x,z,w*cs+d*Math.abs(sn),d*cs+w*Math.abs(sn),'screen');
  for(const u of [-postSpan/2,postSpan/2]){
    const px=X(u,postOffset),pz=Z(u,postOffset);
    k.block(px,pz,.8,.8,top+.46);k.shadow(px,pz,2.25,1.84,.157);
  }
  if(modeled)return;
  const steel=0x7b8184,trim=0x626b71,edge=0x394347;
  const metal=new T.MeshPhongMaterial({specular:0x636567,shininess:31});
  const post=new T.CylinderGeometry(1,1,1,32);
  const cap=new T.SphereGeometry(1,20,8,0,2*PI,0,PI/2);
  const gusset=new T.Shape();
  gusset.moveTo(0,0);gusset.lineTo(.159,0);gusset.lineTo(0,.238);gusset.closePath();
  const fin=new T.ExtrudeGeometry(gusset,{depth:.019,bevelEnabled:false});
  for(const u of [-postSpan/2,postSpan/2]){
    const px=X(u,postOffset),pz=Z(u,postOffset);
    const ring=(y,r,h,c)=>k.push(post,metal,px,y,pz,r,h,r,c);
    ring((bottom+.16)/2,.29,bottom-.14,steel);
    ring(.178,.47,.076,trim);ring(.225,.283,.038,edge);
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
  k.panel(X(0,panelDepth),mid,Z(0,panelDepth),3.93,h-.49,a,ledPanel());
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
  const {x,z,yaw:a,step,top,lightTop}=entryDisplay.notice;
  const A=.146, yScale=(top-A)/(2.42-A), Y=y=>A+(y-A)*yScale;
  const panelY=A+(1.47-A)/yScale,panelH=.98/yScale;
  const X=(u,t)=>x+u*Math.cos(a)+t*Math.sin(a);
  const Z=(u,t)=>z-u*Math.sin(a)+t*Math.cos(a);
  const B=(u,y,t,w,h,d,col,cast=false)=>k.box(X(u,t),Y(y),Z(u,t),w,h*yScale,d,col,a,cast);
  const maroon=0x6b3028,cream=0xd3cdba;
  // Each post lands on the left-hand return or the continuous apron.
  for(let j=-2;j<=2;j++){
    const u=j*step;
    k.block(X(u,0),Z(u,0),.19,.21,lightTop);
    if(modeled)continue;
    B(u,1.28,0,.105,2.206,.141,maroon,true);
    B(u,A+.08/yScale,0,.199,.16/yScale,.212,0x59564c);
    B(u,2.397,0,.144,.046,.18,cream);
  }
  for(let i=0;i<4;i++){
    const u=(i-1.5)*step;
    // Short overlapping sections follow the cases without fencing off the aisle.
    for(let j=-3;j<=3;j++){
      const t=u+j*step/7;
      k.block(X(t,0),Z(t,0),.29,.29,lightTop);
    }
    k.shadow(X(u,.12),Z(u,.12),1.03,step*1.52,.155);
    if(modeled)continue;
    B(u,panelY,0,step-.088,panelH+.114,.123,maroon,true);
    B(u,panelY,.068,step-.165,panelH,.026,cream);
    k.panel(X(u,.089),Y(panelY),Z(u,.089),step-.271,(panelH-.114)*yScale,a,boardFace(i));
    B(u,2.211,0,step-.1,.242,.136,0x592b23);
    k.label(X(u,.074),Y(2.205),Z(u,.074),.91,.161*yScale,a,['读书园地','体 育','校园风采','校园文化'][i],'#f6e2b3');
    B(u,2.335,.108,step,.052,.48,0x8f918a,true);
    B(u,2.364,.108,step-.012,.034,.365,cream);
    for(const side of [-1,1]){
      const p=u+side*.45;
      k.line(v(X(p,.08),Y(2.36),Z(p,.08)),v(X(p,.46),Y(2.51),Z(p,.46)),.017,cream);
      B(p,2.51,.45,.34,.054,.153,0xd6d7d2);
      B(p,2.475,.45,.285,.024,.111,0xeee9dd);
    }
    for(const s of [-1,1]){
      B(u+s*(step*.5-.116),panelY,.084,.025,panelH-.066,.024,0x8d8b7e);
      B(u,panelY+s*(panelH/2-.042),.084,step-.14,.028,.04,0x95938a);
      B(u+s*.72,2.405,.052,.107,.052,.22,0x66675e);
      k.cyl(X(u+s*.676,.074),Y(.866),Z(u+s*.676,.074),.02,.058,0xc3ac83);
    }
  }
}

// The granite spheres have a short stepped foot, with stone chips varying
// in value and contact shading at the underside.
function bollards(k,modeled){
  for(const [x,z] of entryDisplay.stones){
    k.block(x,z,.534,.534,.69);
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
    k.push(foot,stone,x,.146,z,.84,.885,.84,0xbab8b1);
    k.push(sphere,stone,x,.454,z,1,1,1,i%2?0xf3f3ef:0xffffff);
  }
}

// One sampled edge drives the paved island, granite edging and white line.
// The surface beyond the kerb drops back to the level of the asphalt.
function forecourt(k,tar,modeled){
  k.slab(10,-35.315,36,.67,0x696e74,.097,0,tar);
  // A straight threshold across the pedestrian opening, then the rounded
  // nose of the screen island. Offset the gutter and paint normal to the kerb.
  const P=(x,z)=>new T.Vector2(x,z);
  const edge=[P(...entryDisplay.kerbStart)];
  function curve(n,...points){
    const arc=new T.CubicBezierCurve(edge.at(-1),...points);
    edge.push(...arc.getSpacedPoints(n).slice(1));
  }
  for(const [count,b,c,d] of entryDisplay.kerb)curve(count,P(...b),P(...c),P(...d));
  const rear=entryRear,threshold=entryDisplay.kerb[0][0];
  const {left,right,front,back:rearZ}=entryDisplay.sill;
  const green=entryDisplay.greenInset;
  k.walkSurfaces.push([(green.left+green.right)/2,(green.front+green.back)/2,
    green.right-green.left,green.front-green.back,.064]);
  k.walkSurfaces.push([(left+right)/2,(front+rearZ)/2,right-left,front-rearZ+.005,.064]);
  for(let j=1;j<edge.length;j++){
    const {x,y:z}=edge[j-1],{x:u,y:t}=edge[j];
    const mx=(u+x)/2,mz=(t+z)/2,back=rear(mx);
    k.walkSurfaces.push([mx,(mz+back)/2,u-x+.01,mz-back,.064]);
  }
  if(!modeled){
    const geometry=new T.BufferGeometry(),vertices=[],uv=[],indices=[],colors=[];
    const tile=(a,z,b,t,backA,backB,gray)=>{
      const start=vertices.length/3, repeat=gray?2.37:2.04;
      for(const [x,v] of [[a,backA],[a,z],[b,backB],[b,t]]){
        vertices.push(x,.146,v);uv.push(x/repeat,-v/repeat);
        colors.push(...(gray?[.76,1.08,1.25]:[1,.86,.78]));
      }
      indices.push(start,start+1,start+2,start+2,start+1,start+3);
    };
    for(let i=0;i<edge.length-1;i++){
      const {x,y:z}=edge[i],{x:u,y:t}=edge[i+1],gray=i<threshold;
      // Split only the flat grey run. The red apron and all kerbs stay put.
      if(gray&&u>green.left){
        if(x<green.left)tile(x,z,green.left,t,rear(x),rear(green.left),true);
        tile(Math.max(x,green.left),z,u,t,green.front,green.front,true);
      }else tile(x,z,u,t,rear(x),rear(u),gray);
    }
    // L-shaped return under the four cases. Keep the apron UV origin so
    // the brick joints continue through the turn, including in fallback.
    const start=vertices.length/3;
    for(const x of [left,right])for(const z of [rearZ,front]){
      vertices.push(x,.146,z);uv.push(x/2.37,-z/2.37);colors.push(.76,1.08,1.25);
    }
    indices.push(start,start+1,start+2,start+2,start+1,start+3);
    k.box(right-.012,.105,(rearZ+front)/2,.024,.08,front-rearZ,0x998e7b,0,false);
    k.box((right+8.43)/2,.105,front+.012,8.43-right,.08,.024,0x998e7b,0,false);
    geometry.setIndex(indices);
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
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
    k.push(geometry,new T.MeshLambertMaterial({map:brick,vertexColors:true}),0,0,0,1,1,1,0xffffff,0,false);
    for(let j=1;j<edge.length;j++){
      const {x,y:z}=edge[j-1],{x:u,y:t}=edge[j],angle=-Math.atan2(t-z,u-x);
      const len=Math.hypot(u-x,t-z),mx=(u+x)/2,mz=(t+z)/2;
      const strip=(offset,w,color,h)=>k.slab(mx+offset*Math.sin(angle),mz+offset*Math.cos(angle),
        len+(j>threshold&&j<=threshold+15?.116:.016),w,color,h,angle);
      k.box(mx,.112,mz,len-.004,.106,.16,j%3?0xaea49a:0x9a9289,angle,false);
      strip(.136,.102,0x514e4b,.102);
      if(j>threshold)strip(.263,.118,0xede7db,.104);

    }
    // The through lane and plaza paving meet without a white stripe across the path.
    for(const [x,z] of [[13.48,-35.24],[26.9,-34.38]]){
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

export function entranceDisplay(k,g,tree,tar,modeled=false){
  forecourt(k,tar,modeled);display(k,modeled);noticeBoards(k,modeled);bollards(k,modeled);
  // Only the six granite spheres stand in the path. The corner canopy
  // and the trees framing the LED are retained outside the clear width.
  k.shadow(22.5,-38.7,17,8.8,.156);
  k.shadow(25.8,-37.2,9,6.8,.156);
  for(const [x,z,h] of [[9.92,-47.4,14.72],[13.6,-45.6,12.9],[17.1,-45.6,15.1],
    [20.8,-44.9,13.75],[24.4,-48.55,17.55],[27.7,-47.8,18.81],[31.6,-42.7,15.4],
    [-10.9,-41.2,8.32],[-9.9,-45,9.4],[-18.35,-39.7,12.27],[-24,-39.1,8.1],
    [-10.68,-50.66,11.77],[-10.7,-57.8,10.24],[-15.4,-51.3,10.2],
    [-32.2,-40.2,8.43],[11.5,-46.6,8.2],[18.8,-43,7.4],[26.4,-42.9,8.3]])
    tree(x,z,h,'evergreen');
  for(const [x,z,w,d,h,face,detailed] of entryPlanting){
    // Bed and local contact shade stop exactly at the edge of the foliage.
    k.slab(x,z,face?w:w+.04,d+.02,0x473c2b,.15);
    // The short inner return behind the side path keeps its exact bed.
    if(face===-1||detailed)g.entranceHedge(x,z,w,d,h,0x476337,.012);
    else g.hedge(x,z,w,d,h,face?0x304729:0x223822,face);
    k.block(x,z,w,d,h);
    k.shadow(x,z,w*1.18,d*1.39,.155);
  }
  const grade=entryDisplay.greenInset.height;
  for(const [x,z,w,d,h] of entryGreenHedges){
    // Independently editable soil beds abut (not overlap) the existing
    // west and north hedges. Collision uses exactly the planted footprint.
    k.slab(x,z,w,d,0x473c2b,grade+.004);
    g.entranceHedge(x,z,w,d,h,0x476337,.009,grade);
    k.block(x,z,w,d,h+grade);
  }
  // Only small shoots span the joints; there is no second hedge in the
  // corners and the trimmed edge continues round the bed.
  for(const [x,z,axis,span] of entryGreenJoins)g.hedgeJoin(x,z,axis,span,grade,.64);
}
