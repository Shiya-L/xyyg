// Main building at (0,-202), from the wing, drum and half-sphere in buildings.js.
const within=(x,z,cx,cz,hx,hz)=>Math.abs(x-cx)<=hx&&Math.abs(z-cz)<=hz;
export function mainRoofHeight(x,z){
  const roofZ=-202,front=-193;
  let y=null;
  const add=(height)=>{y=Math.max(y??0,height)};
  if(within(x,z,0,roofZ,42.97,9.45)){
    add(23.56);
    if(Math.abs(x)>41.9||Math.abs(z-roofZ)>8.58)add(24.34);
  }
  const d=Math.hypot(x,z-(-198.3));
  if(d<=4.97)add(25.1+Math.sqrt(Math.max(0,4.84**2-d**2)));
  for(const side of [-1,1]){
    if(within(x,z,side*38.8,front+.38,4.10,1.0))add(24.5);
    for(let j=0;j<3;j++){
      if(within(x,z,side*(8.4+j*10.22),front+.47,.55,.54))add(28.30);
    }
    for(const pos of [15,26]){
      if(within(x,z,side*pos,front-.08,2.26,.36))add(30.55);
    }
    if(within(x,z,side*17.6,roofZ+3,11.9,.54)||
       within(x,z,side*17.6,front+.5,11.9,.54))add(25.95);
    for(let j=0;j<=9;j++){
      if(within(x,z,side*(6.1+j*2.55),roofZ+6,.40,4.0))add(25.95);
    }
  }
  if(within(x,z,0,front+2.18,11.8,2.4))add(4.75);
  return y;
}
