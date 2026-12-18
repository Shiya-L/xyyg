import * as T from 'three';
import {PI,v,canvasMap} from './kit.js';

// Photos 35/40 and the 57.6 s aerial frame. Facing west across the plaza,
// Tanwei is on the left (+Z), Zhili on the right (-Z), beside the library.
export function scienceGallery(k,garden,trees,H,useTanwei=false){
  const {box,panel,mark,block,line,cyl,label,orb,shadow}=k;
  const ivory=0xf5f3ed, coping=0xdad6cd, rail=0x6d7576, gold='#b38a41';
  const z=-164.7, span=26.6, pitch=span/6, roof=.14+4*H;
  const front=-57.6, back=-65.1, x=(front+back)/2, width=front-back;
  // Keep the footprint solid at ground level. The photographs show open
  // upper floors but do not establish a through entrance on the ground.
  mark(x,z,width,span);
  block(x,z,width,span);
  box(x,1.98,z,width-.26,3.92,span,0xc2beb4);
  box(front-.1,.69,z,.16,1.38,span,0x767f82);
  shadow(x,z,18,34);
  for(let f=1;f<=4;f++){
    const y=.14+H*f;
    box(x,y,z,width+.15,.31,span,ivory);
    if(f===4)break;
    for(const edge of [front,back]){
      box(edge,y+.33,z,.25,.59,span,ivory);
      box(edge,y+1.11,z,.075,.069,span,rail,0,false);
      for(let i=0;i<6;i++){
        const u=z+(i-2.5)*pitch;
        box(edge,y+.72,u+pitch*.245,.234,.39,pitch*.49,ivory);
        for(let j=1;j<14;j++)box(edge,y+.851,u-j*pitch/28,.035,.47,.029,rail,0,false);
      }
    }
    for(let i=0;i<6;i++){
      const u=z+(i-2.5)*pitch;
      box(x,y+H-.22,u-pitch/2,width,.36,.35,coping,0,false);
      cyl(x,y+H-.204,u,.193,.075,0xb5b6ae);
      cyl(x,y+H-.25,u,.16,.035,0xf8f5eb);
    }
  }
  for(let i=0;i<=6;i++){
    const u=z+(i-3)*pitch;
    for(const edge of [front,back])box(edge,roof/2,u,.48,roof,.39,ivory);
    if(i===1||i===5)line(v(front+.301,.22,u),v(front+.301,roof+.07,u),.058,0xc9c8c4);
  }
  box(front,roof+.51,z,.64,2.12,span+.24,ivory);
  box(front,roof+1.61,z,.71,.114,span+.32,coping);
  box(back,roof+.46,z,.36,1.13,span,ivory);
  label(front+.347,roof+.48,z,25.55,1.95,PI/2,'励志照亮人生　奋斗成就梦想',gold);

  // The square leaf relief and vertical lettering sit on the short east
  // walls. The glass-and-tile pattern is confined to the stairwell returns.
  for(const [center,name] of [[-143,'探微楼'],[-184,'致理楼']]){
    if(useTanwei&&name==='探微楼')continue;
    const mid=center-1.24;
    box(-53.92,10.17,mid,.153,20.29,11.98,ivory);
    box(-53.811,.75,mid,.097,1.49,11.98,0x82888a);
    for(let f=1;f<=5;f++)box(-53.819,H*f+.048,mid,.076,.19,12.02,0xdbbfc1,0,false);
    label(-53.753,17.31,mid-3.77,1.82,5.25,PI/2,name,gold,'',true);
    const c=mid+.17, y=17.28;
    for(const s of [-1,1]){
      box(-53.763,y+1.66*s,c,.091,.097,3.49,0xa3a6a2,0,false);
      box(-53.763,y,c+s*1.694,.091,3.37,.092,0xa3a6a2,0,false);
      for(let i=0;i<5;i++){
        const span=[.74,1.38,1.54,1.22,.68][i],py=y-1.45+i*.585;
        line(v(-53.717,py,c),v(-53.717,py+.69*span,c+s*span),.071,0xacaeaa);
      }
    }
    box(-53.707,y,c,.103,3.1,.076,0x999f9e,0,false);
    for(let f=0;f<5;f++){
      const y=.14+f*H;
      box(-54.03,y,center-7.22,.77,.178,2.4,coping);
      if(f===0)continue;
      box(-53.73,y+1.023,center-7.22,.062,.077,2.27,rail,0,false);
      for(let j=0;j<14;j++)box(-53.73,y+.536,center-8.27+j*.162,.041,.945,.033,rail,0,false);
      for(let i=0;i<3;i++)for(let j=0;j<2;j++)
        box(-53.739,y+1.28+i*.54,mid+4.09+j*.52,.045,.389,.237,0x5e686b,0,false);
    }
    block(-53.87,center-7.22,.66,2.4);
  }
  if(!useTanwei){
  const mural=new T.MeshLambertMaterial({alphaTest:.4,map:canvasMap(512,768,c=>{
    c.textAlign='center';
    const word=(str,x,y,color,size)=>{
      c.fillStyle=color;c.font='bold '+size+'px KaiTi,serif';c.fillText(str,x,y);
    };
    c.fillStyle='#267eab';c.fillRect(143,113,205,14);
    c.fillStyle='#d59147';c.fillRect(162,93,94,12);
    c.lineWidth=12;c.strokeStyle='#3077a9';c.beginPath();c.moveTo(309,58);c.lineTo(279,101);c.lineTo(355,101);c.lineTo(326,58);c.lineTo(326,31);c.stroke();
    c.save();c.translate(200,45);c.rotate(.54);c.fillRect(-16,-35,32,76);c.fillStyle='#316b8d';c.fillRect(-24,25,48,16);c.restore();
    for(const [x,title,phrase] of [[147,'创新','是引领事物发展的源泉'],[308,'探究','是揭开事物真相的钥匙']]){
      for(let i=0;i<2;i++){
        c.fillStyle='#385e9d';c.fillRect(x-33,224+i*85,66,75);
        word(title[i],x,281+i*85,'white',52);
      }
      [...phrase].forEach((ch,i)=>word(ch,x+76,177+i*47,i===1||i===2?'#aa4a3b':'#305190',41));
    }
  })});
  panel(-53.724,9.4,-144.6,8,11.1,PI/2,mural);
  }
  for(const side of [-1,1]){
    const u=z+side*8.16;
    box(-55.85,.115,u,2.53,.195,9.45,0xb9b4a6,0,false);
    k.slab(-55.85,u,2.34,9.23,0x657543,.216);
    garden.hedge(-54.99,u,.58,9.22,.74);
    block(-54.99,u,.59,9.22,.77);
    for(const du of [-2.36,2.24]){
      const p=u+du,h=5.28+.44*Math.sin(p);
      trees.plant(-56.22,p,p,h,false);
      shadow(-56.22,p,5,5,.22);
      for(let i=0;i<29;i++){
        const a=i*2.4,r=1.19+.25*Math.sin(i*3.82+p);
        orb(-56.22+Math.cos(a)*r,h-.92+.55*Math.sin(i*1.77),p+Math.sin(a)*r,.079+.018*Math.sin(i),i%3?0xe09b31:0xbcb444);
      }
    }
  }
}
