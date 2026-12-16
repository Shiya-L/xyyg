// Main building at (0,-202), from the wing, drum and half-sphere in buildings.js.
const within=(x,z,cx,cz,hx,hz)=>Math.abs(x-cx)<=hx&&Math.abs(z-cz)<=hz;
export function mainRoofHeight(x,z,modeled=false){
  const roofZ=-202,front=-193;
  let y=null;
  const add=(height)=>{y=Math.max(y??0,height)};
  if(within(x,z,0,roofZ,42.97,9.45)){
    add(23.56);
    if(Math.abs(x)>41.9||Math.abs(z-roofZ)>8.58)add(24.34);
  }
  if(modeled){
    for(const [u,t,w,k,h] of [[39.32,-200.87,.43,.42,27.55],[41.82,-206.78,.43,.42,26.77],[39.61,-203.07,.85,.49,25.36]])if(within(x,z,u,t,w,k))add(h);
  }
  const d=Math.hypot(x,z-(-198.3));
  if(d<=4.97)add(25.1+Math.sqrt(Math.max(0,4.84**2-d**2)));
  for(const side of [-1,1]){
    if(modeled){
      if(within(x,z,side*34.425,-192.75,2.2,.92))add(24.4);
      for(const u of [12.15,20.25])if(within(x,z,side*u,-192.45,.5,.65))add(27.8);
      for(const u of [11.5,24])if(within(x,z,side*u,-193.02,1.92,.65))add(30.1);
      if(within(x,z,side*17.55,-195.96,9.75,3.9))add(25.95);
      if(within(x,z,side*18.225,-192.75,14.38,.7))add(24.4);
      if(within(x,z,0,-192.2,8.28,.95))add(24.4);
      continue;
    }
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

// Highest occupied surface of the photographed five-storey wings. The lattice
// stairs and aerial are local exceptions, not a 33 m ceiling across the yard.
export function redRoofHeight(x,z){
  let top=null;
  if(within(x,z,-132.5,-78.375,5.75,15.325))top=20.55;
  for(const cz of [-57.75,-99]){
    if(!within(x,z,-96,cz+1.30,42.45,7.50))continue;
    top=Math.max(top??0,x< -132?21.9:x> -66?21.95:20.7);
    if(x> -64&&z>cz+5.1)top=23.83;
    if(within(x,z,-54.04,cz+6.45,.46,.50))top=25.34;
  }
  return top;
}
