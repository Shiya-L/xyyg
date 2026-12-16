import * as T from 'three';
import {canvasMap,PI,v} from './kit.js';
import {halls} from './site-plan.js';

// Clear tinted glass with interior tables and ceiling lights.
function glazing(high){
  function draw(night){
    return canvasMap(512,256,(c,w,h)=>{
      const sky=c.createLinearGradient(0,0,0,h);
      sky.addColorStop(0,night?'#ada58a':high?'#4976a5':'#192a31');
      sky.addColorStop(.68,night?'#ffffee':high?'#99c6ec':'#415865');
      sky.addColorStop(1,night?'#d2c5aa':'#354746');
      c.fillStyle=sky;c.fillRect(0,0,w,h);
      for(let j=0;j<3;j++){
        c.fillStyle=night?'#ffffff':'#f8fff449';
        for(let i=0;i<4;i++)c.fillRect(13+i*132,27+29*j,83-13*j,3);
      }
      if(!high||night)for(let i=0;i<6;i++){
        const x=i*89;
        c.fillStyle=night?'#9d8e74':'#1625228a';c.fillRect(x,182,80,5);
        for(let j=0;j<2;j++){
          c.fillStyle=night?'#a4967f':'#16252278';
          c.fillRect(x+7+j*63,185,3,52);
          c.fillRect(x+19+j*34,194,3,46);
          c.fillStyle=night?'#c6b495':'#95835773';c.fillRect(x+11+34*j,170,19,26);
        }
      }
    });
  }
  return new T.MeshLambertMaterial({map:draw(false),emissiveMap:draw(true),emissive:0xffebc6,emissiveIntensity:0});
}
export function diningHalls(k){
  const {box,block,panel,mark,shadow,label}=k;
  const upper=glazing(true),lower=glazing(false);
  const weather=new T.MeshLambertMaterial({map:canvasMap(512,128,c=>{
    c.fillStyle='#e2dfd5';c.fillRect(0,0,512,128);
    for(let i=0;i<512;i++){
      const h=8+80*Math.pow(.5+.5*Math.cos(i*.087),12)*(.7+.3*Math.sin(i*5));
      const g=c.createLinearGradient(0,0,0,h);
      g.addColorStop(0,'#4c493e95');g.addColorStop(1,'#625e5200');
      c.fillStyle=g;c.fillRect(i,0,1,h);
    }
  })});
  for(const [id,{x,z,w,d,angle}] of Object.entries(halls)){
    const modern=id==='modern',height=modern?15.4:10.6;
    const cream=modern?0xe8d1a8:0xe2dfd5,frame=modern?0x263237:0xc7c7bd;
    const a=Math.round(Math.cos(angle)),b=Math.round(Math.sin(angle));
    const len=b?d:w,depth=b?w:d,front=depth/2;
    const X=(u,t)=>x+a*u+b*t,Z=(u,t)=>z-b*u+a*t;
    const B=(u,y,t,l,h,r,col,cast=true)=>box(X(u,t),y,Z(u,t),l,h,r,col,angle,cast);
    const sign=(u,y,t,l,h,text,col,bg='')=>label(X(u,t),y,Z(u,t),l,h,angle,text,col,bg);
    const paint=(u,y,t,l,h,mat)=>panel(X(u,t),y,Z(u,t),l,h,angle,mat);
    mark(x,z,w,d);block(x,z,w,d,height+3.2);
    shadow(x,z,w*1.65,d*1.65);
    B(0,height/2,0,len,height,depth,cream);
    B(0,.47,0,len+.08,.94,depth+.08,modern?0xceaf8a:0x91918b);
    B(0,height,0,len+.85,.34,depth+.85,cream);
    B(0,height+.17,0,len-.8,.13,depth-.8,0x9e9f99);
    for(const s of [-1,1]){
      B(0,height+.36,s*(front-.1),len,.54,.2,cream);
      B(s*(len/2-.1),height+.36,0,.2,.54,depth,cream);
      if(modern)B(s*(len/2+.05),5.72,0,.13,10.4,depth,0xbb5a42);
      const bays=Math.floor(depth/4.5);
      for(let i=0;i<bays;i++){
        const t=((i+.5)/bays-.5)*depth,u=s*(len/2+.15);
        for(const y of modern?[3,8.5,13.4]:[2.8,7.9]){
          const width=modern&&y<11?1.85:depth/bays-.42;
          panel(X(u,t),y,Z(u,t),width,3.33,angle+s*PI/2,y>5?upper:lower);
          B(u+s*.03,y,t,.09,3.36,.061,frame,false);
          B(u+s*.03,y+.43,t,.09,.064,width,frame,false);
        }
      }
    }
    function pane(u,y,t,l,h,n,mat,back=false){
      const s=back?-1:1;
      panel(X(u,t),y,Z(u,t),l,h,angle+(back?PI:0),mat);
      for(let i=0;i<=n;i++)B(u+l*(i/n-.5),y,t+s*.047,.066,h,.084,frame,false);
      for(const dy of [-.5,.19,.5])B(u,y+dy*h,t+s*.05,l,.071,.09,frame,false);
    }
    // Shallow parapet shadows, expansion joints and paired rooftop vents.
    for(let i=1;i<depth/4;i++)
      B(0,height+.241,4*i-front,len-.85,.017,.045,0x818786,false);
    for(const s of [-1,1]){
      B(s*(len/2-3.8),height+.67,-front+3.8,4.5,.87,3.55,0xc7c5b9);
      B(s*(len/2-3.8),height+1.13,-front+3.8,4.7,.12,3.73,0xd3d2cb);
      for(let j=0;j<5;j++)B(s*(len/2-3.8),height+.44+j*.11,-front+5.61,2.86,.05,.085,0x65706e,false);
    }
    const bays=modern?7:14,bay=len/bays;
    for(let i=0;i<bays;i++){
      const u=(i+.5)*bay-len/2;
      for(const y of modern?[2.8,8.36,13.53]:[2.69,7.77])
        pane(u,y,-front-.07,bay-.41,3.34,3,y>5?upper:lower,true);
      if(modern){
        pane(u,13.39,front+.06,bay-.45,3.28,4,upper);
        if(Math.abs(u)>4)pane(u,2.68,front+.06,bay-.38,4.28,4,lower);
      }else{
        pane(u,7.77,front+.06,bay-.29,3.33,3,upper);
        B(u,7.17,front+.11,bay-.28,.085,.09,frame,false);
        if(Math.abs(u)>12)pane(u,2.78,front+.06,bay-.3,3.24,3,lower);
        paint(u,10.13,front+.08,bay,1.25,weather);
      }
    }
    const width=modern?8:25;
    for(let j=0;j<3;j++){
      const high=.19+j*.145,t=front+.39+(2-j)*.35,l=width-j*.46;
      B(0,high/2,t,l,high,.76,modern?0xc9c5b9:0xb99283);
      B(0,high-.025,t+.38,l,.05,.04,0xe0d9cc,false);
      k.walkSurfaces.push([X(0,t),Z(0,t),b?.76:l,b?l:.76,high]);
    }
    for(const u of modern?[0]:[-8,0,8]){
      const l=modern?5.67:7.06,n=modern?4:6;
      pane(u,2.64,front+.085,l,4.34,n,lower);
      B(u,3.24,front+.15,l,.093,.12,frame);
      if(!modern){
        B(u,1.74,front+.15,l,.205,.026,0xad251e,false);
        B(u,1.61,front+.15,l,.057,.026,0xf5c55a,false);
      }
      for(let i=0;i<n;i++){
        const p=u+l*((i+.5)/n-.5)+(i%2?-1:1)*(l/(2*n)-.107);
        B(p,1.69,front+.22,.036,.74,.06,0xd1cfc4,false);
      }
      for(const s of [-1,1]){
        const p=u+s*(modern?3:4);
        B(p,2.44,front+.1,modern?.35:.9,4.87,.37,modern?cream:0x9c9d99);
        if(!modern)for(let j=1;j<15;j++)B(p,.33*j,front+.29,.88,.013,.017,0xc2c1b9,false);
      }
    }
    if(modern){
      // Freestanding narrow lights with tilted awning sashes, DS 02, 20 and 28.
      B(0,8.25,front+.25,34,6.94,.5,0xd1cfc4);
      pane(0,7.98,front+.53,10.3,4.55,6,upper);
      for(const s of [-1,1]){
        B(s*19,8.13,front+.07,3.86,6.29,.22,0xb85743);
        pane(s*19,8.13,front+.21,2.18,5,2,upper);
        for(let i=0;i<8;i++)pane(s*(5.98+1.39*i),7.98,front+.54,.76,4.55,1,upper);
      }
      const tilt=new T.Quaternion().setFromAxisAngle(v(0,1,0),angle)
        .multiply(new T.Quaternion().setFromAxisAngle(v(1,0,0),-.47));
      for(const u of [-15.71,-12.93,-10.15,-7.37,-4.29,-.86,2.575,5.98,8.76,11.54,14.32]){
        const l=Math.abs(u)<5?1.65:.73,t=front+.84;
        B(u,7.25,front+.58,l,1.02,.05,0x172327,false);
        box(X(u,t),7.28,Z(u,t),l,1,.064,0x7599ad,tilt);
        B(u,6.83,t+.23,l,.066,.095,frame);
      }
      sign(0,5.27,front+.52,2.62,.79,'餐　厅','#b62020');
      sign(0,11.18,front+.52,3.48,.9,'千喜鹤','#303d4b');
      sign(0,10.52,front+.52,3.1,.34,'King hey','#303d4b');
      const logo=new T.MeshLambertMaterial({alphaTest:.5,map:canvasMap(128,128,c=>{
        c.fillStyle='#cf3252';
        for(let i=0;i<4;i++){
          c.beginPath();c.moveTo(7+8*i,53+15*i);
          c.quadraticCurveTo(52,73+18*i,76+16*i,6+23*i);
          c.quadraticCurveTo(60,104+14*i,7+8*i,53+15*i);c.fill();
        }
      })});
      paint(-2.65,10.97,front+.53,1.64,1.52,logo);
      sign(0,4.12,front+.21,5.6,.43,'创建省级食品安全示范县','#fff6dc','#9d2922');
    }else{
      for(let i=0;i<4;i++)sign((i-1.5)*4,5.46,front+.12,1.29,1.04,'学生餐厅'[i],'#d9a344');
      B(0,4.61,front+.32,11,.63,.4,0x242728);
      sign(-8,3.95,front+.22,6.89,.45,'珍惜粮食　勤俭节约','#fff2da','#aa2425');
      sign(0,3.95,front+.22,6.9,.45,'食品安全牢记心　健康幸福伴你行','#fff2da','#aa2425');
      for(const [u,text] of [[-8,'树百年报国志'],[0,'做世纪栋梁才']])
        sign(u,3.46,front+.22,6.46,.48,text,'#b13525','#eedfcb');
      for(const t of [front-1,front-5.4]){
        B(0,13.51,t,22,.36,1.25,0xc7c3b8);
        for(let i=-2;i<=2;i++)B(i*4.9,11.99,t,.38,2.93,.42,cream);
      }
      for(let i=-5;i<=5;i++)B(2.1*i,13.51,front-3.2,.66,.37,4.4,0xd6d2c6);
    }
  }
  return night=>{upper.emissiveIntensity=night?.76:.08;lower.emissiveIntensity=night?1.04:.025};
}
