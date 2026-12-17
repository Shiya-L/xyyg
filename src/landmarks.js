import * as T from 'three';
import {PI,v,canvasMap} from './kit.js';
import gateBlocks from './assets/main-gate.bounds.json' with {type:'json'};

export function entrance(k,model=null,pendingGate=false){
  if(model||pendingGate){
    if(model)k.scene.add(model);
    for(const bounds of gateBlocks)k.block(...bounds);
    k.mark(0,0,17.85,1.35,'red');
    k.shadow(0,.06,26,5.66);
    k.shadow(29.18,4,4.6,4.4);
    for(const s of [-1,1]){
      k.mark(s*23.2,0,9.4,8.6);
      k.shadow(s*23.2,0,15,14);
      k.shadow(s*16.1,1.2,6.8,1.72);
      for(let j=0;j<3;j++)k.shadow(s*(28.3+j*1.33),7.75,1.62,1.21,.123);
    }
  }else legacyGate(k);
  // The road belongs to the campus and is drawn exactly once in either mode.
  const crosshatch=new T.MeshLambertMaterial({alphaTest:.48,map:canvasMap(1024,256,(c,w,h)=>{
    c.strokeStyle='#d9b959';c.lineWidth=4;
    for(let i=-300;i<w+300;i+=66)for(const s of [-1,1]){
      c.beginPath();c.moveTo(i,2);c.lineTo(i+s*188,h-2);c.stroke();
    }
    c.strokeRect(2,2,w-4,h-4);
  })});
  k.slab(0,8.70,45.5,8.8,0xffffff,.12,0,crosshatch);
}

function legacyGate(k){
  const {box,slab,line,block,mark,panel,label,orb,shadow}=k;
  const cream=0xeee5cc, trim=0xfaf8ed, glass=0x394848, silver=0xbfc6c6;
  const tile=new T.MeshLambertMaterial({map:canvasMap(512,512,(c,w,h)=>{
    c.fillStyle='#a39987';c.fillRect(0,0,w,h);
    for(let j=0;j<32;j++)for(let i=0;i<32;i++){
      c.fillStyle=['#f7efdb','#f2ead5','#ece3cb','#f7efdd'][(i*j*3+i+2*j)%4];
      c.fillRect(i*16,j*16,15,15);
    }
  })});
  for(const s of [-1,1]){
    const x=s*23.2;
    box(x,2,0,9.2,4,7.8,cream);
    box(x,.465,0,9.29,.84,7.9,0x777467);
    box(x,2.045,0,9.26,1.84,7.88,glass);
    for(let i=-4;i<=4;i++)box(x+i,2.04,0,.085,1.87,8,trim);
    box(x,2.54,0,9.36,.084,8,trim);
    for(let i of [-1,1]){
      panel(x+2.73*s,2.45,i*4.025,3.75,3.12,i===1?0:PI,tile);
      box(x+2.73*s,2.45,i*3.95,3.75,3.12,.14,cream);
    }
    // The projecting windows and fascia follow the same shallow arc.
    for(let j=-4;j<=4;j++){
      const a=j*.139,xx=x-s*.95;
      const arc=(y,r,w,h,d,col)=>box(xx+r*Math.sin(a),y,-.48+r*Math.cos(a),w,h,d,col,a);
      arc(1.91,5,.706,2.01,.13,glass);
      arc(.91,5,.73,.125,.33,trim);
      arc(2.38,5,.719,.077,.21,trim);
      arc(3.05,5,.727,.36,.18,cream);
      arc(.54,5,.726,.71,.18,0x948d7b);
      arc(3.51,5.22,.902,.52,1.46,cream);
      const th=a-.0695;
      box(xx+5.08*Math.sin(th),1.93,-.48+5.08*Math.cos(th),.079,2.02,.085,trim,th);
    }
    box(x,3.97,0,9.43,.31,8.06,cream);
    const p=s*18.6;
    box(p,2.96,3.68,1.24,5.83,1.32,cream);
    box(p,.5,3.68,1.26,.91,1.36,0x777469);
    box(p,5.69,1.8,1.28,.51,4.95,cream);
    box(p,4.76,-.42,.48,1.83,.46,cream);
    panel(p,3.445,4.36,1.23,4.99,0,tile);
    k.cyl(p,6.5,3.78,.049,2.95,silver);
    for(let i=0;i<3;i++)box(p,5.81-.22*i,4.38,.63,.09,.29,0x806444);
    const couplet=s<0?'人本和谐似瑞雨滋润桃李遍天下':'五心教育如甘泉浇灌百花满园春';
    box(p,2.91,4.406,.549,4.632,.08,0xce9435);
    label(p,2.91,4.451,.507,4.581,0,couplet,'#ffdd78','#a92518',true);
    block(x,0,9.4,8.6);mark(x,0,9.4,8.6);block(p,3.68,1.28,1.34);
    shadow(x,0,15,14);
    // Partly folded accordion gates leave both approaches open.
    for(let j=0;j<10;j++){
      const u=s*(17.9-.375*j);
      for(const t of [-1,1]){
        const z=1.2+t*.24;
        box(u,1.03,z,.048,1.74,.048,silver);
        line(v(u,.31,z),v(u-s*.375,1.57,z),.028,silver);
        line(v(u,1.57,z),v(u-s*.375,.31,z),.028,silver);
      }
      box(u,1.89,1.2,.058,.061,.55,silver);
      orb(u,.182,1.2,.125,0x26282e);
    }
    block(s*16.12,1.2,3.89,.58);
  }
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const x=s*(28.3+i*1.33),z=7.75;
    k.cyl(x,.103,z,.35,.167,0xaaaba3);
    k.cyl(x,.222,z,.255,.125,0xc2c2b8);
    orb(x,.57,z,.333,i%2?0xb0b2a8:0xbfc0b5);
    block(x,z,.66,.66);
  }
  const displayX=-31.75, displayZ=1.8;
  for(const s of [-1,1]){
    box(displayX+2.02*s,1.30,displayZ,.16,2.43,.16,0x748084);
    block(displayX+2.02*s,displayZ,.22,.24);
  }
  box(displayX,3.17,displayZ,5.19,2.61,.26,0xb0b5ae);
  box(displayX,3.17,displayZ+.144,4.99,2.39,.045,0x303740);
  for(let i=0;i<12;i++)box(displayX,2.09+i*.191,displayZ+.173,4.87,.009,.012,0x3b444a,0,false);
  // Red granite courses, inset lettering and low flower bed.
  box(0,1.27,0,17.82,2.36,1.3,0x682e26);
  for(let j=0;j<3;j++)for(let i=0;i<15;i++){
    const x=(i-7)*1.19;
    box(x,.49+.786*j,0,1.181,.78,1.346,[0x924332,0x984334,0x914033,0x9d4a38][(i*7+j*3)%4]);
  }

  box(0,.18,.19,18.61,.28,2.88,0x706960);
  slab(0,1.11,18.43,.84,0x976746,.327);
  box(0,2.464,0,17.9,.052,1.396,0xad5341);
  for(const s of [-1,1]){
    box(8.11*s,1.306,.078,1.62,2.42,1.437,0x873e32);
    box(8.11*s,2.522,.078,1.644,.048,1.461,0x9f5043);
    for(const d of [-1,1]){
      const x=s*8+d*.47;
      k.cyl(x,3.19,0,.042,1.45,silver);
      orb(x,3.95,0,.081,silver);
    }
    box(s*8,3.87,0,.96,.069,.07,silver);
  }
  label(0,1.437,.702,13.07,.99,0,'新野县第一高级中学','#4d2816');
  label(0,1.471,.715,13.07,.99,0,'新野县第一高级中学','#e7bc72');
  label(0,1.47,-.698,13,.99,PI,'新野县第一高级中学','#e7bc72');
  block(0,0,18.6,2.96);mark(0,0,17.85,1.35,'red');
  // Small booth by the eastern gate.
  box(29.18,1.44,4,2.5,2.79,2.43,trim);
  box(29.18,1.769,4,2.52,1.31,2.5,glass);
  for(let i=-1;i<=1;i++)box(29.18+i*1.205,1.77,4.01,.083,1.36,2.57,trim);
  k.push(new T.ConeGeometry(2.37,1.21,4),new T.MeshLambertMaterial(),29.18,3.38,4,1,1,1,0x963630,PI/4);
  block(29.18,4,2.5,2.6);
  for(const s of [-1,1])for(const t of [-1,1])k.cyl(23+2.05*s,1.378,6+1.18*t,.039,2.65,silver);
  box(23,2.755,6,4.51,.24,2.83,0xf3ddbb);
  k.push(new T.CylinderGeometry(.62,1,.52,4),new T.MeshLambertMaterial(),23,3.11,6,3.15,1,1.98,0xf6e4cc,PI/4);
}

export function sage(k){
  const {box,cyl,orb,line,block,label,shadow,push}=k;
  const z=-74,stone=0x302f31,bronze=0x494446,light=0x5b534e;
  shadow(0,z,6,5);block(0,z,3.27,2.71);
  box(0,.206,z,3.51,.237,2.78,0x545051);
  box(0,.388,z,3.18,.18,2.5,0x403b39);
  box(0,1.078,z,2.683,1.291,1.993,stone);
  box(0,1.766,z,2.744,.087,2.079,0x393638);
  box(0,1.974,z,2.265,.327,1.548,stone);
  label(0,1.403,z+1.006,.864,.293,0,'孔 子','#e2bf78');
  label(0,1.159,z+1.006,1.113,.106,0,'公元前551—公元前479','#e2cb9a');
  label(0,.915,z+1.006,2.021,.097,0,'春秋末期鲁国陬邑（今山东曲阜市东南）人。','#dbca9c');
  label(0,.725,z+1.006,1.995,.097,0,'我国古代著名的思想家、教育家，儒家学派创始人。','#dbca9c');
  const patina=new T.MeshStandardMaterial({roughness:.74,metalness:.16});
  const ball=new T.SphereGeometry(1,22,16);
  function oval(x,y,d,a,b,c,col=bronze,rot=0){
    push(ball,patina,x,y,z+d,a,b,c,col,new T.Quaternion().setFromAxisAngle(v(0,0,1),rot));
  }
  const ribbon=(pts,r,col=light)=>push(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(([x,y,d])=>v(x,y,z+d))),22,r,7),patina,0,0,0,1,1,1,col);
  // A series of elliptical cross sections shapes the folds and drape.
  function cloth(rows,n,folds,amp,col){
    const pts=[],idx=[];
    rows.forEach(([y,x,d,w,h],j)=>{
      for(let i=0;i<n;i++){
        const a=i*PI*2/n,f=1+amp*Math.sin(a*folds+y*.48);
        pts.push(x+w*f*Math.sin(a),y,d+h*Math.cos(a)*f);
        const l=j*n+i,r=j*n+(i+1)%n;
        if(j)idx.push(l-n,r-n,l,l,r-n,r);
      }
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(idx);geo.computeVertexNormals();
    push(geo,patina,0,0,z,1,1,1,col);
  }
  cloth([[2.117,0,0,.865,.53],[2.25,0,0,.824,.537],[2.87,0,0,.634,.443],[3.38,0,0,.555,.415],
    [3.92,0,0,.493,.39],[4.34,0,0,.611,.387],[4.57,0,0,.613,.345],[4.72,0,0,.451,.293],[4.8,0,0,.185,.189]],88,16,.047,bronze);
  oval(0,4.845,0,.227,.324,.221);
  oval(0,5.154,0,.282,.357,.275);
  oval(0,5.222,-.082,.305,.321,.257,0x353438);
  oval(0,5.534,-.112,.131,.117,.135);
  oval(0,5.12,.269,.044,.091,.042,light);
  oval(0,5.067,.294,.061,.037,.045,light);
  oval(0,4.922,.165,.188,.142,.106);
  cloth([[4.36,0,.363,.018,.025],[4.67,0,.3,.129,.103],[4.9,0,.22,.178,.142],[5.037,0,.215,.148,.07]],48,11,.075,0x373537);
  for(const s of [-1,1]){
    oval(s*.275,5.112,-.011,.057,.104,.072);
    oval(s*.124,5.213,.243,.102,.028,.034,light,s*.107);
    oval(s*.119,5.161,.25,.055,.011,.017,0x151515);
    oval(s*.09,5.008,.291,.119,.033,.045,0x363432,-s*.28);
    oval(s*.53,4.344,.074,.246,.376,.328,bronze,s*.41);
    cloth([[2.917,s*.618,.307,.025,.049],[2.971,s*.629,.33,.186,.167],[3.131,s*.629,.337,.251,.252],
      [3.42,s*.571,.321,.245,.276],[3.89,s*.583,.296,.221,.329],[4.209,s*.601,.273,.306,.385],
      [4.405,s*.518,.319,.339,.364],[4.562,s*.367,.417,.249,.301],[4.67,s*.27,.49,.143,.206],
      [4.71,s*.221,.5,.064,.122]],64,9,.05,bronze);
    ribbon([[s*.187,4.711,.608],[s*.297,4.509,.72],[s*.376,4.03,.581],[s*.386,3.402,.507],[s*.463,3.12,.569],[s*.634,3.02,.535],[s*.788,3.09,.465]],.036);
    ribbon([[s*.297,3.76,.35],[s*.244,3.23,.394],[s*.217,2.609,.476],[s*.276,2.151,.536]],.021);
    oval(s*.113,4.593,.60,.174,.098,.127,light,-s*.288);
    for(let i=0;i<4;i++)oval(s*.056,4.526+i*.037,.72,.106,.025,.029,light,-s*.188);
  }
  const fruit=[0xcb592b,0xe9a035,0xa93d2c,0xdda653,0xc36039,0xa7ac55];
  for(const j of [0,1]){
    const y=j?2.137:1.81,d=j?.622:.918;
    for(let i=-7;i<=7;i++){
      const x=i*(j?.141:.169),r=.054+.023*Math.abs(Math.sin(12+i*3));
      if(j&&Math.abs(i)<4)continue;
      if(i===-6||i===4){
        cyl(x,y+.129,z+d,.046,.258,0xe6eadb);
        cyl(x,y+.144,z+d,.047,.081,j?0x85ac61:0x43898e);
        cyl(x,y+.271,z+d,.031,.036,0xe5e0c6);
      }else{
        orb(x,y+r,z+d,r,fruit[(i+9+j)%6]);cyl(x,y+r*2,z+d,.005,.029,0x54422c);
        if(j&&i%2)orb(x-.034,y+2*r+.035,z+d-.02,.054,0xcc562d);
      }
      if(!j&&i%2)box(x,y-.047,z+1.047,.125,.128,.005,i%3?0xfffbd6:0xf0dd65);
    }
  }
}

export function courtyard(k,tree,walk,grass,redModel=false){
  const {box,block,cyl,slab,panel,line,shadow}=k;
  const silver=0x868e8a;
  // Square planter and concrete paths along the brick court.
  walk(100,-78.8,98,24.45,0xaa7262,.069);
  box(65,.328,-78.4,5.72,.546,5.72,0x696e70);
  box(65,.603,-78.4,5.77,.105,5.77,0xd6d5ca);
  grass(65,-78.4,5.41,5.41,.667);
  tree(65,-78.4,15.2);block(65,-78.4,5.7,5.7);
  const rough=new T.DodecahedronGeometry(1,1), roughMat=new T.MeshLambertMaterial();
  k.push(rough,roughMat,63.52,1.18,-77,.82,.78,.59,0x909690,-.15);
  k.push(rough,roughMat,66.53,.98,-76.72,.44,.56,.43,0xa0a39c,.28);
  k.label(63.52,1.24,-76.42,.32,.88,0,'立德树人','#7f372d','',true);
  for(let i=0;i<18;i++){
    const a=i*PI/9,x=65+2.29*Math.cos(a),z=-78.4+2.22*Math.sin(a);
    k.orb(x,.76+.064*(i%3),z,.184+(i%3)*.048,[0x537547,0x76914f,0x576d3d][i%3]);
    if(i%3===0)k.orb(x+.06,.97,z+.03,.056,0xb878a0);
  }
  shadow(65,-78.4,12,12);
  for(const z of [-87.24,-68.62,-113.18]){
    slab(98,z,94,3.89,0xd1d0c9,.09);
    for(let i=0;i<22;i++){
      const x=54+i*4.25;
      if(z!==-68.62)slab(x,z,1.76,.096,0xfffcef,.102);
      if(i%3===0){
        cyl(x,.104,z+.87,.328,.011,0x64605b);
        cyl(x,.113,z+.87,.297,.01,0x838078);
        for(let t=-2;t<=2;t++)slab(x,z+.87+t*.087,.407,.019,0x4b4b47,.12);
      }
    }
  }
  const posters=['校园文化','读书园地','校园风采'].map((heading,j)=>new T.MeshLambertMaterial({map:canvasMap(768,320,(c,w,h)=>{
    c.fillStyle=['#d8eec2','#ffebc6','#e2f2fa'][j];c.fillRect(0,0,w,h);
    c.fillStyle=['#527e42','#c27d35','#4787a6'][j];c.fillRect(0,0,w,61);
    c.font='bold 39px KaiTi, serif';c.textAlign='center';c.fillStyle='#fff9e6';c.fillText(heading,384,44);
    for(let i=0;i<3;i++){
      const x=16+250*i;
      c.fillStyle='#fffef1';c.fillRect(x,74,236,227);
      c.fillStyle='#9e4932';c.font='bold 23px KaiTi, serif';c.fillText(['勤学','善思','笃行'][i],x+118,112);
      for(let r=0;r<11;r++){
        c.fillStyle='#495543';c.fillRect(x+28,132+r*13,180-(r%4===3?63:0),3);
      }
    }
  })}));
  for(const [x,z,a,i] of [[55,-83,0,0],[55,-74,0,1],[92,-109.4,0,0],[51,-95,PI/2,2],[-51,redModel?-101.5:-95,PI/2,0],[-51,-62,PI/2,1],[51,-49,PI/2,0]]){
    const co=Math.cos(a),si=Math.sin(a);
    box(x,1.55,z,3.52,1.47,.155,silver,a);
    for(const s of [-1,1]){
      const u=x+s*1.795*co,t=z-s*1.795*si;
      cyl(u,1.267,t,.064,2.48,silver);cyl(u,.141,t,.12,.216,silver);
      panel(x+s*si*.082,1.55,z+s*co*.082,3.37,1.33,s>0?a:a+PI,posters[i]);
    }
    box(x,2.514,z,4,.104,.947,0x657674,a);
    box(x,2.593,z,4,.072,.51,0x9ba7a3,a);
    block(x,z,co*3.7+si*.2,co*.2+si*3.7);
    shadow(x,z,co*5+si*1.6,co*1.6+si*5);
  }
  for(const [x,z] of [[62,-74],[87.4,-88.9],[94.42,-109.4],[52.18,-92],...(redModel?[]:[[-51,-91]])]){
    box(x,.56,z,.521,.959,.518,0x227059);
    box(x,1.053,z,.579,.087,.579,0x258563);
    box(x,1.111,z,.217,.063,.086,0x275b46);
    block(x,z,.54,.54);
  }
  if(redModel)block(-53.48,-90.59,.54,.54,1.59);
  // The long shelter is between Chongxue and Chongwen (00:15), on the
  // window side of Chongxue. The southern gallery stays open.
  box(74,2.616,-107.55,32,.12,3.212,0xb5c1c2);
  for(let i=0;i<=8;i++){
    const x=58+i*4;
    cyl(x,1.36,-106.32,.046,2.54,silver);
    line(v(x,1.9,-106.32),v(x,2.59,-108.82),.04,silver);
  }
  const tire=new T.TorusGeometry(.296,.021,6,22),rubber=new T.MeshLambertMaterial();
  for(let i=0;i<20;i++){
    const x=59.04+i*1.54,z=-107.58+.29*Math.sin(i),steel=[0x325660,0x6d4949,0x495565][i%3];
    for(const s of [-1,1]){
      k.push(tire,rubber,x,.396,z+.549*s,1,1,1,0x252629,PI/2);
      line(v(x,.396,z+.549*s),v(x,.386,z),.028,steel);
      line(v(x,.396,z+.549*s),v(x,.822,z+.316*s),.033,steel);
      line(v(x,.822,z+.316*s),v(x,.386,z),.028,steel);
    }
    line(v(x,.811,z-.312),v(x,.815,z+.321),.03,steel);
    line(v(x,.813,z+.31),v(x,.997,z+.278),.024,silver);
    box(x,1,z+.275,.513,.052,.045,0x393735);
    box(x,.836,z-.3,.166,.09,.25,0x3d3831);
  }
  block(74,-107.55,32,2.88,2.7);
}
