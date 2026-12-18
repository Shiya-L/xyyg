import {fitClassroomWings,groundBays} from './classroom-wings.js';
import {makeStockClassroomFinish} from './classroom-finish.js';
import {mountFictionalPassage} from './fictional-court-passage.js';
import {diningHalls} from './dining.js';
import {withBlenderWindows} from './exterior-window-skin.js';
import * as T from 'three';
import {PI, v, canvasMap, rand} from './kit.js';
import {buildClassroom} from './classroom.js';
import {teachingFacades} from './teaching-court.js';
import {scienceGallery} from './science-gallery.js';
import {chongxinSite} from './chongxin-site.js';
import {buildChongxinBase} from './chongxin-building.js';
import {chongxinRamp} from './chongxin-ramp.js';
import {TANWEI_CUT,tanweiCore,tanweiPorch,clipTanweiWingBox} from './tanwei-site.js';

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

export function buildings(k,garden,seatRooms,trees,models={},classroomGroups=[],onClock=null){
  const hasExterior=models.exteriorWindows||(models.pending?.exteriorWindows?{userData:{}}:null);
  k=withBlenderWindows(k,hasExterior);
  const {scene,box,slab,panel,mark,block,cyl,orb,line,shadow,label}=k;
  const windows=Array.from({length:6},(_,i)=>glass('class',i));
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
  const fitted=fitClassroomWings(k,seatRooms,models.classWings,models.classroom);
  const classroomFinish=fitted?makeStockClassroomFinish():null;
  const teaching=teachingFacades(k,H,poster,models.chongliPlinth,fitted,mountFictionalPassage(k,models.fictionalPassage));
  // Local x follows the wing. The two wings beside the southern court
  // have their galleries on +Z and share a separate facade layout.
  // Purely virtual fixtures, registered by existing exterior generators. No floor access is changed.
  const speakerBank=(name,x,z,heading,heights)=>k.paWalls.push({name,x,z,heading,heights});
  const floorPoints=(n,spacing=H,first=2.48)=>Array.from({length:n},(_,i)=>first+i*spacing);
  function wing(x,z,len,d,floors,style='ivory',name='',rot=0){
    const redWall=style==='red'||style==='room', special=name==='崇学楼',classroom=style==='room'||special;
    const southGallery=special||name==='崇礼楼';
    // The west end faces the square. Allow three metres for the stair bay.
    const start=special?x-len/2+3+12:-80;
    const paint=redWall?red:style==='tan'?0xe2bc79:porcelain;
    const roof=redWall?0xd5d1c4:0x77797b, h=floors*H+.14;
    const a=Math.cos(rot),b=Math.sin(rot);
    const chongxin=name==='崇新楼'&&rot===0&&x===109&&z===-225;
    // User-confirmed same building: the surveyed north return is the
    // outside window wall; classroom doors open onto the SOUTH gallery.
    // Reflect only the original generic repeated wings for number 5. The
    // registered northwest stone base and the west public portal do not move.
    // The visible three door bays to the right are the short 4/5 west
    // connector, not No. 4's main wing. Face those doors into its courtyard
    // as confirmed by the user's street-side correction.
    const chongxinReturn=x===70&&z===-205&&rot===PI/2&&len===29&&d===5.4&&floors===4;
    const enclosedStreet=chongxin||chongxinReturn;
    const side=t=>enclosedStreet?-t:t;
    const X=(u,t)=>x+u*a+side(t)*b, Z=(u,t)=>z-u*b+side(t)*a;
    const end=chongxin?1:-1,uPA=end*(len/2+.006),tPA=Math.min(d*.235,1.88);
    const bankName=name||(style==='dorm'?'校园生活区':style==='office'?'公共楼宇':'教学区');
    speakerBank(bankName,X(uPA,tPA),Z(uPA,tPA),rot-end*PI/2,floorPoints(floors));
    const tanwei=!!(models.tanwei||models.pending?.tanwei) && style==='science' && z===-143 && x===-96;
    const crop=chongxinSite.cutX-x, clipFloor=chongxinSite.ceiling;
    const rawBox=(u,y,t,w,h,d,c,cast=true,surface)=>box(X(u,t),y,Z(u,t),w,h,d,c,rot,cast,surface);
    const B=(u,y,t,w,hi,d,c,cast=true)=>{
      const slice=tanwei?clipTanweiWingBox(x,z,u,y,t,w,hi,d):[u,w];
      if(!slice)return;
      const min=slice[0]-slice[1]/2,max=slice[0]+slice[1]/2,lo=y-hi/2,top=y+hi/2;
      if(!chongxin||side(t)-d/2>5.941||lo>=clipFloor-.001||min>=crop-.0001){
        rawBox(slice[0],y,t,slice[1],hi,d,c,cast);
        return;
      }
      // Remove the generic wrong orientation at ground level only. Keep the
      // upper geometry exact, and trim long shared components on their site seam.
      if(top>clipFloor+.001)rawBox((min+Math.min(crop,max))*.5,(top+clipFloor)*.5,t,Math.min(crop,max)-min,top-clipFloor,d,c,cast);
      if(max>crop+.001)rawBox((crop+max)*.5,y,t,max-crop,hi,d,c,cast);
    };
    const lock=(u,t,w,l)=>{
      if(chongxin&&u-w/2<crop&&side(t)-l/2<=5.941){
        const r=u+w/2;
        if(r<=crop)return;
        u=(crop+r)*.5;w=r-crop;
      }
      block(X(u,t),Z(u,t),Math.abs(a*w)+Math.abs(b*l),Math.abs(a*l)+Math.abs(b*w));
    };
    const gallery=style!=='office' && style!=='tan';
    const half=d/2, rear=-half-(gallery?2.4:0),m=(half+rear)*.5*(southGallery?-1:1), depth=half-rear;
    const n=Math.round(len/4.65), gap=len/n;
    const recess=.30;
    const isDoor=(i,j)=>i%3===1||(j===0&&i%7===3);
    const inside=(u,v,y,top)=>rawBox((u+v)/2,(y+top)/2,recess/2,v-u,top-y,d-recess,paint);
    // Build a gallery-facing masonry skin with actual jamb openings. Closed
    // leaves are set behind this face. Their interiors beyond the door are
    // not documented and stay solid; we don't invent accessible classrooms.
    const gallerySkin=()=>{
      for(let j=0;j<floors;j++){
        const base=j===0?0:.14+H*j,threshold=.14+H*j,top=(j===floors-1?h:threshold+H);
        const u0=chongxin&&j===0?crop:-len/2,u1=len/2;
        const wall=(l,r,low,high)=>{
          if(r-l>.001&&high-low>.001)rawBox((l+r)*.5,(low+high)*.5,-half+recess*.5,r-l,high-low,recess,paint);
        };
        wall(u0,u1,base,threshold);
        wall(u0,u1,threshold+2.72,top);
        let next=u0;
        for(let i=0;i<n;i++){
          if(!isDoor(i,j))continue;
          const u=(i+.5)*gap-len/2, l=u-.81,r=u+.81;
          if(l<=u0+.03||r>=u1-.03)continue;
          wall(next,l,threshold,threshold+2.72);next=r;
        }
        wall(next,u1,threshold,threshold+2.72);
      }
    };
    mark(X(0,m),Z(0,m),Math.abs(len*a)+Math.abs(depth*b),Math.abs(len*b)+Math.abs(depth*a),redWall?'red':'building');
    shadow(x,z,Math.abs(a)*len*1.35+Math.abs(b)*d*2.2,Math.abs(a)*d*2.2+Math.abs(b)*len*1.35);
    if(southGallery&&fitted){
      // Carve exactly four bays from the old solid plinth. Preserve upper floors,
      // west and east end service masses and all of the existing gallery itself.
      let last=x-len/2;
      for(const center of groundBays(z)){
        const left=center-6;
        if(left>last+.001){
          // Apply the same finish to the existing solid panel between rooms only.
          if(last>x-len/2+.001)rawBox((last+left)/2-x,H/2,0,left-last,H,d,paint,true,classroomFinish);
          else B((last+left)/2-x,H/2,0,left-last,H,d,paint);
          lock((last+left)/2-x,0,left-last,d);
        }
        last=center+6;
      }
      const end=x+len/2;
      if(end>last+.001){B((end+last)/2-x,H/2,0,end-last,H,d,paint);lock((end+last)/2-x,0,end-last,d)}
      B(0,(h+H)/2,0,len,h-H,d,paint);
      if(special){
        const roomGroup=buildClassroom(scene,block,start,z,d,true,k.walkSurfaces,seatRooms,!!(models.classroom||models.pending?.classroom),true,onClock);
        classroomGroups.push({group:roomGroup,special:true,x0:start-20,x1:start+32,z0:z-24,z1:z+24});
      }
    }else if(classroom){
      for(const [l,r] of [[x-len*.5,start],[start+12,x+len*.5]]){
        B((l+r)/2-x,H/2,0,r-l,H,d,paint);lock((l+r)/2-x,0,r-l,d);
      }
      B(0,(h+H)/2,0,len,h-H,d,paint);
      const roomGroup=buildClassroom(scene,block,start,z,d,special,k.walkSurfaces,seatRooms,!!(models.classroom||models.pending?.classroom),fitted,special?onClock:null);
      classroomGroups.push({group:roomGroup,special,x0:start-20,x1:start+32,z0:z-24,z1:z+24});
    }else if(tanwei){
      tanweiCore((...b)=>rawBox(...b,paint),lock,x,len,h);
      tanweiPorch(k);
    }else if(chongxin){
      inside(-len/2,len/2,clipFloor,h);
      inside(crop,len/2,0,clipFloor);
      gallerySkin();
      lock((crop+len/2)*.5,0,len/2-crop,d);
      const {west,north,south,cutX,ceiling,porchStart,sill}=chongxinSite;
      buildChongxinBase(k,{west,north,width:south-north,returnLength:cutX-west,
        porchStart:porchStart-north,capY:ceiling,threshold:sill});
      chongxinRamp(k);
    }else if(chongxinReturn){
      inside(-len/2,len/2,0,h);
      gallerySkin();
      lock(0,0,len,d);
    }else {B(0,h/2,0,len,h,d,paint);lock(0,0,len,d)}
    B(0,classroom ? .079 : .115,m,len+.3,.12,depth+.36,cement);
    for(const s of [-1,1]){
      B(s*(len/2-.18),h+.45,m,.36,.94,depth,paint);
      B(0,h+.45,m+s*(depth/2-.16),len,.94,.32,paint);
    }
    if(tanwei){
      // Keep the original roof behind the newly modelled open gallery,
      // not across the photographed recess.
      const west=x-len/2+.19, east=x+len/2-.19;
      rawBox((west+TANWEI_CUT)/2-x,h+.04,m,TANWEI_CUT-west,.12,depth-.42,roof,false);
      rawBox((east+TANWEI_CUT)/2-x,h+.04,-3.08,east-TANWEI_CUT,.12,10.2,roof,false);
    }else B(0,h+.04,m,len-.38,.12,depth-.42,roof,false);
    if(southGallery){
      teaching.wing(z,name,floors,start);
      return;
    }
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
          const t=s*(half+.026),specialDoor=j===0&&i%7===3;
          const door=(s<0&&i%3===1)||(specialDoor&&(!enclosedStreet||s<0));
          const W=door?1.62:gap*.74;
          if(tanwei&&s>0&&X(u,0)>TANWEI_CUT){
            // Preserve deterministic glazing variation in unchanged buildings.
            rand();
            continue;
          }
          if(chongxin&&j===0&&s>0&&X(u,0)-W*.5<chongxinSite.cutX){
            if(!(door&&gallery&&s<0&&!redWall))rand();
            continue;
          }
          if(door&&gallery&&s<0&&!redWall){
            if(chongxin&&j===0&&u-W*.5<crop+.03)continue;
            const td=enclosedStreet?t+.249:t;
            B(u,y+1.36,td,W,2.72,.12,0x995f3d);
            B(u,y+1.85,td-.07,1.31,1,.03,0x3e525b,false);
            B(u,y+1.36,td-.1,.072,2.72,.07,0xb98158,false);
            continue;
          }
          B(u,y+(door?1.4:1.96),t,W+.24,door?2.8:2.46,.1,door?0x81796b:0xc8c4b9,false);
          windowAt(X(u,t+s*.075),y+(door?1.4:1.96),Z(u,t+s*.075),W,door?2.67:2.25,rot+(side(s)<0?PI:0));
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
        }else if(redWall){
          for(let i=0;i<n;i++){
            const u=(i+.5)*gap-len/2;
            B(u,y+.23,rear+.23,gap,.42,.24,paint);
            if(i%3===0)B(u,y+.68,rear+.23,gap,.51,.24,paint);
            else for(let t=1;t<14;t++)B(u+gap*(t/14-.5),y+.77,rear+.23,.044,.66,.043,0x82908e,false);
          }
          B(0,y+.455,rear+.19,len,.055,.29,0xf0e1d0,false);
        }else if(x===155 && z===-79 && j===3){
          // The fourth-floor photo bay has its own open rail in teaching-court.
          B(-len/3,y+.45,rear+.23,len/3,.82,.24,paint);
          B(len/4,y+.45,rear+.23,len/2,.82,.24,paint);
        }else B(0,y+.45,rear+.23,len,.82,.24,paint);
        B(0,y+1.14,rear+.21,len,.065,.12,0x4f6064);
        for(let i=0;i<=n*2;i++) B(i*gap/2-len/2,y+1,rear+.2,.06,.36,.06,0x5f6868,false);
      }
      for(let s of [-1,1]){
        B(s*len*.5,y+.06,m,.13,.2,depth,redWall?0xf3dbbe:0xded5cf,false);
        const mu=half*.16;
        if(style!=='science'||s<0){
          if(chongxin&&j===0&&s<0)rand();
          else windowAt(X(s*(len/2+.09),mu),y+2.2,Z(s*(len/2+.09),mu),.92,1.12,rot+s*PI/2);
        }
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
        if(style==='room'&&side===1){
          // The end facing the entrance has a solid stair head and an open
          // return under the projecting roof in photo 01.
          const end=len/2;
          B(end-1.42,h+2.88,half-1.65,2.84,4.76,3.32,paint);
          B(end-4.7,h+5.32,half-1.61,9.7,.31,3.98,paint);
          B(end-4.7,h+5.12,half-1.61,9.72,.1,3.99,0xd5c7b4,false);
          for(const dx of [4.18,8.22]){
            B(end-dx,h+2.92,half-.34,.52,4.44,.62,paint);
            B(end-dx,h+2.92,half-3.01,.52,4.44,.62,paint);
          }
          B(end-5.5,h+1.22,half-.18,11,.66,.36,paint);
          B(end-.04,h+3.11,half-1.65,.21,.44,.71,0x974836);
          cyl(X(end-1.05,half-2),h+6.84,Z(end-1.05,half-2),.053,3.16,0x86837c);
        }else if(style!=='tan'&&style!=='dorm'){
          B(u,h+3.2,m,.6,.5,depth,paint);
          for(let i=-1;i<=1;i++)B(u,h+2.25,m+i*(depth/2-.32),.6,1.98,.54,paint);
        }
      }
    }
    // Match the photographed galleries without assigning numbered signs to uncertain footprints.
    if(gallery&&(redWall||name.startsWith('崇'))){
      const ceiling=H-.21;
      B(0,.165,rear+1.22,len-.48,.026,2.29,0xdedbd1,false);
      if(chongxin)k.walkSurfaces.push([x,Z(0,rear+1.22),len-.50,2.27,.178]);
      for(let i=0;i<n;i++){
        const u=(i+.5)*gap-len/2;
        B(u,.18,rear+1.22,.021,.009,2.28,0xbdb8a9,false);
        if(i%2===0){
          cyl(X(u,rear+1.24),ceiling,Z(u,rear+1.24),.177,.067,0x787873);
          cyl(X(u,rear+1.24),ceiling-.041,Z(u,rear+1.24),.151,.033,0xf5eee0);
        }
        if(i%2===1){
          B(u,ceiling-.12,rear+2.08,.048,.28,.05,0x484c4c,false);
          B(u-gap*.5,.59,rear+.25,.617,1.10,.578,0xe6e6df,false);
          B(u-gap*.5,.22,rear+.25,.626,.105,.594,0x343735,false);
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
      if(style==='red'&&rot===0){
        const u=-len/2+2;
        const t=-half-.095;
        B(u,1.48,t,.34,.39,.14,0x858682,false);
        B(u,1.48,t-.076,.283,.325,.017,0xc0c0b6,false);
        B(u,1.57,t-.091,.209,.03,.017,0x424442,false);
        label(X(u,t-.10),1.485,Z(u,t-.10),.247,.06,rot+PI,'意见箱','#b5342a','',false);
      }
    }
    if(chongxinReturn){
      // This connector's inward east gallery retains the full old floor.
      k.walkSurfaces.push([X(0,rear+1.22),Z(0,rear+1.22),2.27,len-.5,.175]);
    }
    if(name){
      const sign=-len/2-.15;
      label(X(sign,-3.8),h-2.25,Z(sign,-3.8),2.1,6.32,rot-PI/2,name,'#5b3d21','',true);
      if(!chongxin)panel(X(sign,-2.33),8.39,Z(sign,-2.33),5.7,7.7,rot-PI/2,poster);
    }
  }

  function legacyMain(){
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
  }
  function main(){
    if(models.main||models.pending?.main){
      speakerBank('行政楼',-42.51,-199.8,PI/2,floorPoints(6));
      mark(0,-202,85,18);shadow(0,-202,85*1.35,18*2.2);
      block(0,-202,85,18);
      for(const s of [-1,1])block(s*3.95,-184.45,1.46,3.55,1.95);
      // Keep later windows and planting on the same seeded variations.
      for(let i=0;i<6*(2*18+2)+5;i++)rand();
    }else legacyMain();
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
  if(models.teaching||models.pending?.teaching){
    // Looking west: #7 on the right has its gallery towards the yard.
    // Both galleries face +Z; keep the interactive demo room open on -Z.
    for(const z of [-57.75,-99]){
      speakerBank('教学区',-53.99,z-1.64,-PI/2,floorPoints(6,3.42,2.48));
      mark(-96,z+1.30,84,14.1,'red');shadow(-96,z,113.4,25.3);
      if(z===-99)block(-96,z,84,11.5,20.65);
      else {
        block(-109,z,58,11.5,20.65);
        block(-61,z,14,11.5,20.65);
        const redRoom=buildClassroom(scene,block,-80,z,11.5,false,k.walkSurfaces,seatRooms,false,fitted);
        classroomGroups.push({group:redRoom,special:false,x0:-100,x1:-48,z0:z-24,z1:z+24});
      }
      for(let i=z===-99?3:0;i<=18;i++)block(-137.7+i*83.4/18,z+8.05,.53,.56,20.6);
    }
    speakerBank('教学区',-137.81,-80.2,PI/2,floorPoints(5,3.72,2.48));
    mark(-132.5,-78.375,10.6,29.75,'red');
    block(-132.5,-78.375,10.6,29.75,20.65);
    shadow(-132.5,-78.375,23,40);
    for(let i=0;i<10;i++)block(-122.5+i*4.33,-108.35,.13,.13,3);
    k.walkSurfaces.push([-90.6,-91.95,73.2,2.6,.45],[-96,-50.7,84,2.6,.158],
      [-53.41,-91.95,1.18,3.7,.45],[-52.645,-91.95,.35,4.15,.32],[-52.295,-91.95,.35,4.52,.19]);
    for(let i=0;i<10;i++)k.walkSurfaces.push([-53.24,-94-.38*i,1.44,.385,.43-.037*i]);
    block(-52.53,-95.7,.085,3.95,1.35);
    // Preserve the legacy windows' seeded draws for the rest of campus.
    for(let i=0;i<2*6*(2*18+2)-6+5*(2*6+2);i++)rand();
  }else{
    wing(-96,-57.75,84,11.5,6,'room');
    // Red piers and recessed bays above the south-side ground-floor entrances.
    for(let floor=1;floor<=6;floor++){
      const y=floor*H+.14;
      box(-96,y,-51.32,84,.28,1.46,red);
      box(-96,y-.17,-50.65,84,.076,.12,0x9b4836);
      if(floor===6)break;
      for(let j=0;j<=18;j++){
        const x=-137.7+j*83.4/18;
        box(x,y+H/2,-50.97,.52,H,.74,red);
        if(j===18)continue;
        box(x+2.32,y+.35,-50.86,4.64,.54,.22,red);
        box(x+2.32,y+1.09,-50.86,4.64,.075,.085,0x5c5752);
        for(let i=1;i<9;i++)box(x+i*.515,y+.83,-50.86,.038,.49,.04,0x766c63,0,false);
      }
    }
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
  }
  wing(-96,-143,84,12,5,'science');
  wing(-96,-184,84,12,5,'science');
  scienceGallery(k,garden,trees,H,!!(models.tanwei||models.pending?.tanwei));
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
  [-58,-99,-143,-184,-225].forEach((z,i)=>wing(109,z,104,12,5,'ivory',['崇礼楼','崇学楼','崇文楼','崇雅楼','崇新楼'][i]));
  for(let z of [-79,-164,-205]){
    wing(155,z,29,11,5,'ivory','',-PI/2);
    if(z<-100)wing(70,z,29,5.4,4,'ivory','',PI/2);
  }
  label(66.99,15.77,-164,25,1.2,-PI/2,'态度决定高度　细节决定成败');
  // Three parallel wings and an east spine in each residential court.
  for(const z of [-206,-44]){
    for(const dz of [-25,0,25])wing(dz?225:230,z+dz,dz?70:60,10,6,'dorm');
    for(const dz of [-12.5,12.5])wing(256,z+dz,15,8,6,'dorm','',-PI/2);
  }
  // The narrow strip across the east gate road. Model only the envelopes
  // that can be read from the plan, without guessing detailed entrances.
  for(const [z,len,f] of [[-207,60,6],[-149,35,5],[-27,31,6]])
    wing(291,z,len,13,f,'dorm','',PI/2);
  wing(256,-125,49,12,2,'office','',PI/2); // bathhouse
  wing(20,-239,32,11,2,'office');          // infirmary behind the administration
  // Assembly hall and gym. Clerestories, ribbed roofs and low perimeter walls.
  for(const [x,z,w,d,h] of [[-108,-18,52,24,12],[290,-86,21,67,14]]){
    speakerBank('场馆',x-w/2-.006,z+1.6,PI/2,[2.65]);
    mark(x,z,w,d);block(x,z,w,d,h+1);
    box(x,h/2,z,w,h,d,0xe0dbce);
    box(x,.72,z,w+.15,1.44,d+.15,0x898e8a);
    for(const s of [-1,1]){
      for(let i=2;i<w;i+=4){
        windowAt(x+s*(i-w/2),h-3,z+s*(d/2+.04),3.58,3.4,s<0?PI:0,false);
        box(x+s*(i-w/2-1.9),h*.52,z+s*d/2,.28,h*.95,.64,white);
      }
      for(let i=2;i<d;i+=4){
        windowAt(x+s*(w/2+.04),h-3,z+i-d/2,3.58,3.4,s*PI/2,false);
        box(x+s*w/2,h*.52,z+i-d/2-1.9,.64,h*.95,.28,white);
      }
    }
    box(x,h,z,w+1,.5,d+1,0xb9c2c2);
    for(let i=0;i<w;i+=1.6)box(x+i-w/2,h+.28,z,.09,.11,d+.9,0x98a8ac,0,false);
    shadow(x,z,w*1.5,d*1.5);
  }
  const diningNight=diningHalls(k);
  return night=>{
    teaching.night(night);diningNight(night);
    windows.forEach((m,i)=>{
      m.emissive.setHex(night?(i>=2?0xfada9e:0x0a1017):0x000000);
      m.emissiveIntensity=i===5?.65:.9;
    });
  };
}
