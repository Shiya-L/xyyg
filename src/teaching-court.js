import {groundBays} from './classroom-wings.js';
import {corridorOrnament} from './corridor-ornament.js';
import * as T from 'three';
import {PI,canvasMap,v} from './kit.js';

// The camera in the gallery looks toward +Z. All dimensions below are
// approximations in scene metres. The two wings run from x=57 to 161.
const white=0xf1f1ed, band=0xd8bec9, metal=0xaeb4b3;
const paint=draw=>new T.MeshLambertMaterial({map:canvasMap(512,320,draw)});
const LIP=2.2;
const openings=[63,81,99,117,135,153];
const drySeed=n=>()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);

function glazing(i){
  return paint((c,w,h)=>{
    const fill=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(x,y,a,b)};
    const g=c.createLinearGradient(0,0,0,h);
    for(const [t,col] of [[0,'#454946'],[.25,'#858e88'],[.29,'#4f5c56'],[.71,'#4b5853'],[1,'#87948d']])g.addColorStop(t,col);
    fill(0,0,w,h,g);
    // Reflections, shadowed transoms and curtains behind the aluminium.
    for(let j=0;j<4;j++){
      const x=j*128, n=(i*7+j*3)%11;
      fill(x,0,128,h,'rgba(223,222,199,'+(n*.027)+')');
      fill(x+17+n*6,86,19,178,'#25282b44');
      if(n===1||n===6||n===8){
        const cloth=c.createLinearGradient(x,0,x+108,0);
        for(let t=0;t<=12;t++)cloth.addColorStop(t/12,t%2?'#c7bd9f9a':'#9b968c88');
        fill(x,85,55+n*6,220,cloth);
      }
      if(i===2||i===5)fill(x,213,128,107,'#a6c6d370');
      if(i===7||i===8){
        const sun=c.createLinearGradient(x,90,x+100,300);
        sun.addColorStop(0,'#e8d8b324');
        sun.addColorStop(.64,j===i-6?'#fff3c4ee':'#fceec776');
        sun.addColorStop(1,'#a6b9c499');
        fill(x,83,128,237,sun);
      }
      if(n===10)fill(x,88,126,225,'#f6da9d88');
      fill(x,86,128,9,'#1f22243b');
      fill(x,0,6,h,'#a0a4a7');
      fill(x+1,0,4,h,'#eeeef0');
    }
    fill(0,0,w,12,'#25283188');
    fill(0,78,w,8,'#ecebee');
    fill(246,0,20,h,'#eeeeed');
    if(i!==2&&i!==5&&i<7){
      for(let j=0;j<32;j++)fill(7+16*j,0,2,h,'#c8cbcb99');
      for(const y of [187,215])fill(0,y,w,2.2,'#cbcacaaf');
    }
  });
}
function fanCover(c,w,h){
  c.fillStyle='#e6e8e4';c.fillRect(0,0,w,h);
  c.translate(188,161);
  function ring(r,color){c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,2*PI);c.fill()}
  ring(145,'#b5bcbe');ring(139,'#707b80');ring(134,'#29343c');
  for(let j=0;j<3;j++){
    c.rotate(2*PI/3);c.fillStyle='#4e6068';c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-80,-55,-21,-151,63,-103);c.quadraticCurveTo(100,-60,0,0);c.fill();
  }
  c.lineWidth=2.7;c.strokeStyle='#849195b0';
  for(let r=36;r<132;r+=9){c.beginPath();c.arc(0,0,r,0,2*PI);c.stroke()}
  for(let i=0;i<12;i++){c.rotate(PI/6);c.fillRect(-1,30,3,106)}
  ring(31,'#828c8f');ring(23,'#596971');
  c.fillStyle='#599bc6';c.fillRect(203,-127,86,35);
  c.fillStyle='#b8bfbe';c.fillRect(168,-157,3,309);
  for(let j=0;j<7;j++)c.fillRect(200,50+j*7,72,3);
}

// A sample door on a non-enterable classroom. The photo is not of Class 19.
function sampleDoor(k,x,y,z){
  const {box,panel,cyl}=k;
  const paint=0xc86525, alloy=0xb6b4a9;
  box(x,y+1.59,z+.046,1.66,3.18,.112,paint);
  box(x,y+1.18,z+.11,1.54,2.33,.025,0x683b21);
  for(const s of [-1,1]){
    const u=x+s*.385;
    box(u,y+1.18,z+.133,.759,2.31,.042,s<0?0xde762b:0xd46b22);
    for(const h of [.29,1.14,2])cyl(x+s*.762,y+h,z+.157,.014,.112,0x9c542b);
    box(x+s*.122,y+1.05,z+.166,.059,.182,.024,alloy);
    box(x+s*.174,y+1.095,z+.209,.157,.028,.038,0xe5dcc8);
  }
  box(x,y+2.754,z+.111,1.535,.712,.03,0x494849);
  box(x,y+2.754,z+.14,.048,.71,.036,paint);
  for(let i=-7;i<=7;i++)box(x+i*.109,y+2.754,z+.17,Math.abs(i)===7?.024:.012,.71,.022,alloy);
  for(const d of [-1,0,1])box(x,y+2.754+d*.35,z+.17,1.555,.026,.028,alloy);
  const b=x+1.516;
  box(b,y+1.58,z+.062,1.13,.79,.054,0xd6d4c9);
  for(const s of [-1,1])cyl(b+s*.44,y+1.987,z+.068,.013,.04,0x776953);
  const board=paintBoard();
  panel(b,y+1.58,z+.091,1.089,.747,0,board);
  box(b,y+1.17,z+.1,1.13,.029,.127,alloy);
  box(b+.35,y+1.2,z+.134,.091,.025,.018,0xffebca);
}

function paintBoard(){
  return paint((c,w,h)=>{
    c.fillStyle='#24423b';c.fillRect(0,0,w,h);
    for(let i=0;i<460;i++){
      c.fillStyle=i%3?'#f3efe606':'#10291e0d';
      c.fillRect(i*113%w,i*i*19%h,9+i%66,2+i%7);
    }
    c.fillStyle='#f5eee0';c.font='26px KaiTi,serif';c.fillText('应到    人      请假    人',21,41);
    c.font='italic 35px cursive';
    ['A journey begins','with a single step.'].forEach((s,i)=>c.fillText(s,44,115+57*i));
    c.font='32px KaiTi,serif';c.fillText('千里之行，始于足下。',34,245);
    c.fillStyle='#e7c892';c.fillRect(21,262,w-42,2);
    c.font='24px KaiTi,serif';c.fillText('今日值日                         班级寄语',22,301);
  });
}

export function teachingFacades(k,H,poster,plinth=null,groundFitted=false,pavilionMounted=false){
  function installPlinths(z){
    // Seventeen repetitions of the proven sleeve envelope, not repeating
    // a plaque across all pillars. Source pivot is the floor, metres.
    plinth.updateMatrixWorld(true);
    plinth.traverse(o=>{
      if(!o.isMesh)return;
      const m=new T.InstancedMesh(o.geometry,o.material,17);
      m.name='崇礼楼 · 青灰色凿纹石柱脚';
      m.castShadow=false;m.receiveShadow=true;
      const a=new T.Matrix4();
      for(let i=0;i<17;i++)m.setMatrixAt(i,a.makeTranslation(60+i*6,.158,z).multiply(o.matrixWorld));
      m.computeBoundingSphere();k.scene.add(m);
    });
  }
  const {box,panel,label,line,block,shadow,slab}=k;
  const ornament=corridorOrnament(k);
  const glass=Array.from({length:9},(_,i)=>glazing(i));
  const fan=paint(fanCover);
  // Indirect daylight on the shaded north wall, fading under the sills.
  const plaster=paint((c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#cbb9c0');g.addColorStop(.04,'#eee9e9');
    g.addColorStop(.58,'#f7f4f7');g.addColorStop(.91,'#f4eff1');g.addColorStop(1,'#e4dadd');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<3600;i++){
      c.fillStyle=i%2?'#59433909':'#ffffff42';
      c.fillRect(i*183.3%w,i*i*7.13%h,1.6,1.8);
    }
    c.fillStyle='#786d6812';c.fillRect(0,0,2,h);
  });
  const masonry=paint((c,w,h)=>{
    c.fillStyle='#969b9a';c.fillRect(0,0,w,h);
    const r=drySeed(7187);
    for(let j=0;j<6;j++)for(let i=-1;i<5;i++){
      const x=128*i+64*(j%2),y=j*h/6,ry=h/6;
      c.fillStyle=['#838987','#909592','#767e7d','#888b85'][(i*7+j*3+12)%4];
      c.fillRect(x+1,y+1,125,ry-3);
      c.fillStyle='#4f585253';c.fillRect(x+1,y+ry-5,125,2.5);
      c.fillStyle='#ccd0c650';c.fillRect(x+4,y+2,120,2.35);
      for(let k=0;k<52;k++){
        const xx=x+3+r()*122,yy=y+3+r()*(ry-8);
        c.fillStyle=k%2?'#675f5244':'#f3eee14c';
        c.fillRect(xx,yy,1+r()*6,.65+r()*1.44);
      }
    }
  });
  const contact=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:canvasMap(128,128,c=>{
    const g=c.createRadialGradient(64,64,12,64,64,64);
    g.addColorStop(0,'#21191b9c');g.addColorStop(.5,'#34283144');g.addColorStop(1,'#34283100');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  })});
  function unit(x,y,z,s){
    panel(x+.08*s,y-.12,z-.051,1.97,1.36,PI,contact);
    box(x,y,z-.251,1.04,.74,.446,0xe1e3df);
    panel(x,y,z-.48,1.03,.73,PI,fan);
    for(const dx of [-.36,.36]){
      box(x+dx,y-.401,z-.25,.06,.065,.51,0x656967,0,false);
      line(v(x+dx,y-.57,z-.03),v(x+dx,y-.415,z-.37),.018,0x666f70);
    }
    const elbow=v(x-s*.73,y-.05,z-.164);
    line(v(x-s*.48,y-.19,z-.29),elbow,.035,0xbcbab3);
    line(elbow,v(x-s*1.28,y+.14,z-.09),.036,0xc9c6be);
  }
  function windowAt(x,y,z,width,side,i){
    const angle=side>0?0:PI;
    box(x,y,z+side*.038,width+.19,2.39,.085,0xb2b1ae,0,false);
    panel(x,y,z+side*.09,width,2.21,angle,glass[i]);
    for(const dx of [-width/2,0,width/2])
      box(x+dx,y,z+side*.119,dx===0?.151:.069,2.29,.101,0xe5e8e6,0,false);
    box(x,y+.547,z+side*.127,width,.055,.061,0xe3e5e5,0,false);
    box(x,y-1.162,z+side*.13,width+.29,.081,.318,0xdcdad6,0,false);
    box(x,y-1.231,z+side*.03,width+.23,.052,.063,0xbcb7b5,0,false);
  }
  function northWall(z,floors,roomStart){
    const h=floors*H;
    const bays=groundFitted?groundBays(z+6):[];
    const active=(xx,w)=>bays.some(cx=>xx+w/2>cx-6 && xx-w/2<cx+6);
    for(let i=0;i<26;i++)if(!active(59+i*4,4))panel(59+i*4,.56,z-.024,4,1.06,PI,masonry);
    for(let j=0;j<floors;j++){
      const y=.14+j*H;
      if(j)box(109,y+.038,z-.035,104,.245,.081,band,0,false);
      for(let i=0;i<20;i++){
        const x=59.6+i*5.2;
        if(!j&&active(x,5.2))continue;
        if(!j&&roomStart>0&&x>roomStart-2&&x<roomStart+14)continue;
        panel(x,y+H/2,z-.014,5.2,H,PI,plaster);
        panel(x,y+1.06,z-.032,5.1,.48,PI,contact,0x7a7370);
        const pane=j===2?[2,5,2,7,5,8,2][i%7]:[0,1,3,4,6][(i*3+j)%5];
        windowAt(x,y+2.235,z,3.83,-1,pane);
      }
      for(let i=1;i<10;i++)for(const side of [-1,1]){
        const x=57+i*10.4+side*1.33;
        unit(x,y+.537,z,side);
        if(!j)block(x,z-.24,1.06,.51,1.07);
      }
    }
    for(let i=1;i<10;i++){
      const x=57+i*10.4;
      line(v(x,.18,z-.106),v(x,h+.33,z-.106),.059,0xdad8d5);
      for(let j=0;j<floors;j++)box(x,.57+j*H,z-.096,.167,.055,.15,0xa5aaa7,0,false);
    }
  }

  // Fine mesh in the distance, individual tension wires in the photo bay.
  const wireMap=new T.MeshLambertMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,map:canvasMap(1024,256,c=>{
    c.fillStyle='#887e6fc2';
    for(let i=0;i<64;i++)c.fillRect(i*16,0,1.1,256);
    for(const row of [78,148,216])c.fillRect(0,row,1024,1.05);
  })});
  const steel=new T.MeshStandardMaterial({roughness:.31,metalness:.32});
  const pipe=new T.CylinderGeometry(1,1,1,10);
  const horizontal=new T.Quaternion().setFromAxisAngle(v(0,0,1),PI/2);
  function safetyWires(x,y,z,width,near){
    if(!near){
      panel(x,y+2.44,z,width,2.76,0,wireMap);
      return;
    }
    const count=Math.round(width/.078);
    const ties=[1.389,2.17,2.96];
    for(let i=1;i<count;i++){
      const px=x+width*(i/count-.5);
      k.push(pipe,steel,px,y+2.42,z,.00135,2.78,.00135,0xb5a27f,0,false);
      for(const h of [1.105,1.389])k.push(pipe,steel,px,y+h,z,.0037,.042,.0037,0xe1c694,0,false);
      for(const h of ties)k.push(pipe,steel,px,y+h,z,.0034,.029,.0034,0xe8d7ae,horizontal,false);
    }
    for(const h of ties)k.push(pipe,steel,x,y+h,z,.0014,width,.0014,0xb9ae98,horizontal,false);
  }
  // East cross-wing, looking west. This bay runs along Z, across the court.
  function crossGallery(){
    const x=147.34,z=-81.42,y=.14+H*3;
    ornament.box('plaster',x,y+.56,z+1.21,.19,.8,2.4);
    for(let j=0;j<16;j++)ornament.box('silver',x,y+.65,z-2.37+j*.153,.024,.87,.024,false);
    for(let j=0;j<5;j++)ornament.box('silver',x,y+1.04,z+.08+j*.55,.05,.17,.05,false);
    line(v(x,y+1.14,z-2.42),v(x,y+1.14,z+2.42),.045,0xb9bdb9);
    for(let j=0;j<62;j++){
      const f=z-2.39+j*.078;
      k.push(pipe,steel,x-.055,y+2.445,f,.0019,2.66,.0019,0x696d69,0,false);
    }
    for(const h of [1.43,2.16,2.95])
      line(v(x-.055,y+h,z-2.41),v(x-.055,y+h,z+2.41),.0025,0x676b69);
  }
  function classroomArcadeApron(z){
    const lip=z+LIP,coping=0xa0a29d;
    const step=0xd7d5c9;
    // DS08: open first-storey pier arcade, a waist-high split stone wall,
    // and short stair bays opening into the brick promenade. Exact opening
    // intervals of the far half are kept schematic. Do not touch #2 doors.
    for(let i=0;i<16;i++){
      const left=60+i*6+.3,right=60+(i+1)*6-.3,
        mid=.5*(left+right),width=right-left;
      if(openings.includes(mid)){
        for(const [j,rise] of [.151,.103,.055].entries()){
          const depth=.31;
          box(mid,rise/2,lip+.23+j*.31,width-.29,rise,depth,step,0,false);
          k.walkSurfaces.push([mid,lip+.23+j*.31,width-.34,depth+.014,rise]);
          slab(mid,lip+.246+j*.31,width-.33,.037,0xb4b4aa,rise+.003);
          for(let stripe=0;stripe<3;stripe++)slab(mid,lip+.285+j*.31+stripe*.016,width-.33,.004,0x8f9188,rise+.003);
        }
      }else{
        block(mid,lip,width,.24,1.03);
        box(mid,.51,lip,width,1.02,.24,0x949a95,0,false);
        box(mid,1.014,lip,width+.036,.075,.30,coping,0,false);
        for(let j=0;j<4;j++)panel(left+(j+.5)*width/4,.52,lip+.123,width/4-.002,.91,0,masonry);
        slab(mid,lip+.265,width+.15,.28,0x8c8c81,.13);
      }
    }
  }
  function gallery(z,floors,roomStart){
    const lip=z+LIP, h=.14+floors*H;
    if(roomStart<0)classroomArcadeApron(z); // court-at-grade
    const realistic=roomStart<0&&plinth;
    if(realistic)installPlinths(lip);
    k.walkSurfaces.push([109,z+1.15,104,2.66,.158]);
    box(109,.144,z+1.16,104,.028,2.39,0xe2dfd6,0,false);
    for(let i=0;i<104;i++)box(57+i,.16,z+1.16,.012,.004,2.32,0xb2aeaa,0,false);
    for(let i=0;i<=16;i++){
      const x=60+6*i;
      ornament.box('plaster',x,h/2,lip,.565,h,.44);
      if(!realistic){
        panel(x,.66,lip+.226,.59,1.08,0,masonry);
        box(x,.211,lip,.61,.141,.49,0x535656,0,false);
      }
      block(x,lip,.61,.49);
    }
    for(let j=0;j<floors;j++){
      const y=.14+j*H;
      box(109,y+H-.05,z+1.23,104,.27,2.62,white);
      box(109,y+H-.18,lip+.28,104,.102,.19,band,0,false);
      box(109,y+H-.23,lip+.333,104,.019,.018,0x9ca099,0,false);
      if(j)box(109,y+.032,z+.16,104,.105,.044,0x706f69,0,false);
      for(const x of [61.05,84.42,108.26,132.35,155.02]){
        line(v(x,y+.045,z+.142),v(x,y+H-.096,z+.142),.036,0xafb4b0);
        box(x,y+.682,z+.127,.106,.054,.07,0x8e918c,0,false);
        box(x,y+H-.44,z+.127,.106,.054,.07,0x8e918c,0,false);
      }
      if(!j)box(109,y+H-.18,lip+.58,104,.1,1.02,0xe3e1dc);
      for(let i=0;i<8;i++){
        const x=66+12*i, open=!j&&(groundFitted||x===roomStart+6);
        if(!j&&groundFitted&&!groundBays(z-6).includes(x)){
          for(const s of [-1,1])windowAt(x+s*2.36,y+2.04,z,3.02,1,i%5);
        }
        if(!open){
          for(const s of [-1,1]){
            const dx=x+4.55*s;
            if(!j && roomStart>0 && i===0 && s<0){
              sampleDoor(k,dx,y,z);
              windowAt(x-1.24,y+2.04,z,2.12,1,0);
              continue;
            }
            box(dx,y+1.25,z+.054,1.63,2.5,.12,0x97582e);
            for(const d of [-1,1]){
              box(dx+d*.39,y+1.24,z+.122,.745,2.37,.055,0xc77e38,0,false);
              box(dx+d*.39,y+1.753,z+.16,.597,.98,.044,0x485257,0,false);
              box(dx+d*.084,y+1.09,z+.18,.036,.214,.045,0xbeb8a2,0,false);
            }
            windowAt(x+s*1.76,y+2.04,z,2.76,1,(i+j)%2);
          }
        }
        k.cyl(x,y+H-.215,z+1.24,.18,.067,0xb9b9ae);
        if(!j)continue;
        for(const s of [-1,1]){
          const u=x+s*3;
          ornament.box('coping',u,y+.15,lip,5.95,.32,.224);
          ornament.box('plaster',u+s*1.46,y+.578,lip,2.93,.788,.22);
          for(let r=0;r<20;r++)ornament.box('silver',u-s*(.11+r*.141),y+.67,lip,.026,.75,.029,false);
          k.push(pipe,ornament.silver,u,y+1.069,lip, .043,6,.043,0xffffff,horizontal,false);
          safetyWires(u,y,lip+.035,5.56,roomStart>0&&j===2&&u===105);
        }
      }
      for(const s of [-1,1]){
        const x=109+s*52;
        box(x,y+.04,z-4.8,.086,.217,14.36,band,0,false);
        windowAtEnd(x,y+2.15,z-3,s);
        if(j)box(x,y+.56,z+1.19,.09,1.05,2.39,white);
        box(x-s*.19,y+H/2,lip,.38,H,.43,white);
        if(!j)block(x-s*.19,lip,.38,.43);
      }
    }
    if(roomStart>0){
      for(const dx of [-12,0])for(const offset of [1.45,10.55]){
        if(groundFitted&&dx!==0)continue;
        const x=roomStart+dx+offset;
        // Keep the front-door sign above the glazed transom, below the soffit.
        const hasTransom=dx===0?offset===10.55:offset===1.45;
        const signY=hasTransom?3.52:3.06, height=hasTransom?.31:.436;
        box(x,signY,z+.088,1.58,height,.12,0xd9dbd0);
        label(x,signY,z+.156,1.51,height-.05,0,dx?'第一教室':'高三（19）班','#fffbea',dx?'#386558':'#952e20',false,true);
      }
      box(71.85,1.31,z+.12,.79,1,.2,0xa7aca9,0,false);
      box(71.85,1.31,z+.23,.714,.92,.024,0xf4f2ea,0,false);
      label(71.85,1.54,z+.25,.647,.194,0,'消火栓','#c22b26');
      box(71.85,1.1,z+.25,.49,.18,.02,0xb43432,0,false);
      label(91,3*H+3.47,z+.24,8.4,.62,0,'勤学善思　笃志力行','#fff1df','#b32225');
      box(59,1.48,z+.095,.34,.39,.15,0x858682,0,false);
      label(59,1.49,z+.18,.266,.078,0,'意见箱','#a53423','#eeeade');
    }
  }
  function windowAtEnd(x,y,z,s){
    box(x+s*.044,y,z,.09,1.02,.99,0xe1e2df,0,false);
    panel(x+s*.106,y,z,.87,.9,s*PI/2,glass[3]);
  }
  function wing(z,name,floors,roomStart){
    const h=.14+H*floors;
    northWall(z-6,floors,roomStart);
    gallery(z+6,floors,roomStart);
    for(const x of [59.5,158.5]){
      box(x,h+.65,z+1.2,5,1.33,14.4,white);
      for(const s of [-1,1]){
        box(x+s*2.23,h+3.2,z+1.2,.51,.45,14.4,white);
        for(const dz of [-5.65,1.2,8.05])box(x+s*2.23,h+2.17,z+dz,.5,1.98,.51,white);
      }
      for(const dz of [-5.65,1.2,8.05])box(x,h+3.2,z+dz,4.5,.45,.51,white);
    }
    // West stair landing, with the projecting rail and 2 × 3 vent pattern.
    for(let j=1;j<floors;j++){
      const y=.14+j*H,t=z+8.2;
      box(58.56,y+1.89,t,2.53,3.81,.34,white);
      for(const dx of [-.31,.31])for(const h of [1.24,1.89,2.54]){
        box(58.56+dx,y+h,t+.18,.39,.45,.042,0x575658,0,false);
        box(58.56+dx,y+h-.23,t+.222,.439,.046,.116,0xd6d6cf,0,false);
      }
      box(56.8,y,z+7.15,1.95,.17,2.52,white);
      for(let i=0;i<=16;i++)box(55.9,y+.59,z+6+i*.145,.023,1,.024,metal,0,false);
      box(55.9,y+1.09,z+7.16,.052,.055,2.38,metal);
      for(const dz of [6,8.32]){
        box(56.59,y+1.09,z+dz,1.42,.05,.05,metal);
        for(let i=1;i<=9;i++)box(55.9+i*.146,y+.59,z+dz,.025,1,.026,metal,0,false);
      }
    }
    if(roomStart>0&&!pavilionMounted)crossGallery();
    label(56.86,h-2.36,z-4.58,1.78,5.63,-PI/2,name,'#534037','',true);
    panel(56.86,7.53,z-2.12,5.57,7.43,-PI/2,poster);
    shadow(109,z-5.87,130,3);
  }
  function night(on){
    for(const m of [plaster,fan,masonry]){
      m.emissiveMap=m.map;
      m.emissive.setHex(0xfffaff);
      m.emissiveIntensity=on?0:m===plaster?.295:.125;
    }
    steel.emissive.setHex(on?0x000000:0x725533);
    glass.forEach((m,i)=>{
      m.emissiveMap=m.map;
      m.emissive.setHex(i%3===0?0x131e23:0xffddb0);
      m.emissiveIntensity=on?(i%3===0?.44:1.9):i>=7?.46:.16;
    });
  }
  return {wing,night};
}

// Ground-level details visible between the two wings. The existing square
// planter remains at the west end. Avoid the door axes on the gallery side.
export function teachingCourt(k,grass,{plant,crown}){
  const {slab,box,block,shadow,panel}=k;
  const paving=new T.MeshLambertMaterial({map:canvasMap(768,768,c=>{
    let seed=210;
    const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    c.fillStyle='#876259';c.fillRect(0,0,768,768);
    for(let row=0;row<64;row++)for(let col=-1;col<32;col++){
      const x=col*24+12*(row%2),y=row*12;
      const a=next()*25;
      c.fillStyle='rgb('+(165+a)+','+(99+a)+','+(87+a)+')';
      c.fillRect(x,y,23.1,11.1);
      for(let j=0;j<12;j++){
        c.fillStyle=next()<.5?'#f7e6cf2d':'#342c3318';
        c.fillRect(x+next()*22,y+next()*10,1+next()*2,1.6);
      }
    }
    for(let i=0;i<185;i++){
      const x=next()*768,y=next()*768;
      const g=c.createRadialGradient(x,y,1,x,y,14+next()*51);
      g.addColorStop(0,i%3?'#e6c6ad2e':'#28201a2a');g.addColorStop(1,'#a3756800');
      c.fillStyle=g;c.fillRect(x-66,y-66,132,132);
    }
  })});
  for(let i=0;i<12;i++)for(let j=0;j<2;j++)
    slab(55+8*i,-74.2-7.39*j,8,7.39,(i+2*j)%3?0xfffafa:0xf9f5f2,.078,0,paving);
  for(const z of [-70.61,-85.23])slab(99,z,96,.135,0xe1d8c3,.096);
  for(const z of [-74.15,-82.44])slab(99,z,96,.122,0xc09458,.085);
  for(let i=0;i<23;i++){
    const x=55+4*i;
    slab(x,-68.62,.023,3.81,0xa9a69d,.095);
    if(i%2===0){
      slab(x,-70.35,.71,.33,0x736e67,.1);
      for(let j=0;j<11;j++)slab(x-.31+j*.062,-70.35,.033,.268,0x414341,.104);
    }
  }
  courtPlantings(k,grass,plant,crown);
}

export function courtyardTrees(k,garden){
  const {block,line,shadow}=k;
  // Each spray is a small perforated plane. Overlapping sprays wrap the
  // actual forked branches, leaving gaps through to the window behind.
  const spray=new T.PlaneGeometry();
  const leaves=new T.MeshLambertMaterial({alphaTest:.31,side:T.DoubleSide,map:canvasMap(256,256,c=>{
    let seed=173;
    const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<145;i++){
      const a=next()*PI*2,r=Math.sqrt(next())*102;
      const x=128+Math.cos(a)*r,y=128+Math.sin(a)*r;
      for(let j=0;j<17;j++){
        c.fillStyle=['#aab197','#bfcba7','#818b7c','#707b6c','#eef0d6'][Math.floor(5*next())];
        c.beginPath();c.ellipse(x+next()*34-17,y+next()*34-17,2+next()*3,5+next()*6,next()*PI,0,2*PI);c.fill();
      }
    }
  })});
  function crown(x,y,z,size,phase){
    for(let j=0;j<10;j++){
      const a=phase+j*2.4,dy=Math.sin(j*1.73)*.24;
      const rotation=new T.Quaternion().setFromEuler(new T.Euler(.28+j*.209,a,.27*j,'YXZ'));
      const green=new T.Color([0x62845e,0x85965e,0x668565,0x718654][j%4]).multiplyScalar(1.34+dy);
      k.push(spray,leaves,x+.237*size*Math.sin(a),y+dy*size,z+.22*size*Math.cos(a),
        size*(.89+.14*Math.cos(a)),size*.81,1,green,rotation,false);
    }
  }
  function plant(x,z,i,h=4.6+.48*Math.sin(i*2.5)+.21*Math.cos(i),stakes=true){
    garden.tree(x,z,h,'sapling');
    block(x,z,.47,.48,h);
    shadow(x,z,5.6,3.88,.13);
    if(!stakes)return;
    for(let j=0;j<3;j++){
      const a=j*PI*2/3+.16*i;
      line(v(x,1.76,z),v(x+.91*Math.cos(a),.09,z+.69*Math.sin(a)),.037,0x75604b);
    }
    k.cyl(x,1.7,z,.104,.097,0x4d493c);
  }
  return {plant,crown};
}

function courtPlantings(k,grass,plant,crown){
  const {box,shadow,panel,block}=k;
  grass(102,-65.83,89,1.61,.099);
  box(102,.121,-66.65,89,.11,.118,0xb6b3a7,0,false);
  for(let i=0;i<17;i++){
    const x=60+5.21*i+.23*Math.cos(4*i);
    plant(x,-65.85,i);
    if(i%3!==1){
      crown(x+2.27,.52,-65.83,.95,i);
      shadow(x+2.27,-65.83,2.55,1.6);
    }
  }
  for(const [x,w] of [[66,8.6],[90,8],[104,14],[125,19],[142,9]]){
    grass(x,-89.86,w,1.36,.097);
    box(x,.109,-89.2,w,.106,.114,0xbdbab0,0,false);
    for(let i=0;i<Math.floor(w/4);i++)plant(x-w/2+2.3+4.5*i,-89.85,i);
  }
  for(const x of [62,72,82,92,102,112,128,138]){
    const z=-67.03;
    for(const d of [-1,0,1])box(x,.49,z+d*.16,1.64,.071,.151,0x92605a,0,false);
    for(const s of [-1,1])box(x+s*.694,.264,z,.117,.399,.455,0x666965);
    shadow(x,z,3.35,1.21);block(x,z,1.66,.5,.53);
  }
  // Two landscape displays with a narrow centre panel and a projecting cap.
  const board=paint((c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#88c2df');sky.addColorStop(.48,'#f1f5ed');sky.addColorStop(1,'#ffe6cb');
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    c.fillStyle='#7d3033';c.font='bold 33px KaiTi,serif';c.textAlign='center';
    c.fillText('读 书 园 地',256,54);
    for(let j=0;j<3;j++)for(let i=0;i<15;i++){
      c.fillStyle=i===0?'#a05039':'#485c6788';
      c.fillRect(26+j*160,84+i*13,i%5===4?95:135,i?3:6);
    }
    c.fillStyle='#a14538';c.fillRect(0,293,w,27);
  });
  const z=-66.86;
  for(const x of [114.72,117.54,118.46,121.28])box(x,1.19,z,.099,2.22,.118,0x4a342c);
  for(const d of [-1,0,1]){
    const x=118+d*1.88,w=d?2.82:.94;
    box(x,1.424,z,w,1.67,.117,0x503734);
    box(x,1.37,z-.075,w-.135,1.31,.047,0xf4eee3,0,false);
    if(d)panel(x,1.37,z-.108,w-.32,1.16,PI,board);
    else k.label(x,1.37,z-.111,.48,1.07,PI,'书香校园','#ad4934','#f7e5ce',true);
    box(x,2.33,z,w+.012,.084,.62,0xbdbcb9);
  }
  block(118,z,6.64,.25,2.38);shadow(118,z,9.1,1.79);
}
