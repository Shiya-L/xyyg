// Five-zone Blender total assembly, registered east corner of Tanwei Hall.
// Blender (X,Y,Z) = Three (X,-Z,Y). Values in metres. Never apply a second
// scene translation: the embedded GLB already contains world coordinates.
export const TANWEI_CUT=-69.23;
const TANWEI_FRONT=-53.73, TANWEI_SOUTH=-137;
const LOCAL_WIDTH=4/3, PLINTH_SCALE=4.02/4.3;

// The original solid box used to cover the rebuilt bays. Keep its western
// span and the recessed solid core; expose only the photographed porch,
// not an inferred route through the full building or through the bridge.
export function tanweiCore(B,lock,x,totalLen,h){
  const west=x-totalLen/2,east=x+totalLen/2;
  const parts=[[west,TANWEI_CUT,-6,6],[TANWEI_CUT,east,-6,2.02]];
  for(const [l,r,n,s] of parts){
    B((l+r)/2-x,h/2,(n+s)/2,r-l,h,s-n);
    lock((l+r)/2-x,(n+s)/2,r-l,s-n);
  }
}

export function tanweiPorch(k){
  const toWorld=(x,y)=>[TANWEI_FRONT-y,TANWEI_SOUTH-x*LOCAL_WIDTH];
  function area(x0,x1,y0,y1){
    const [x,z]=toWorld((x0+x1)/2,(y0+y1)/2);
    return [x,z,y1-y0,(x1-x0)*LOCAL_WIDTH];
  }
  function solid(x0,x1,y0,y1,h){
    k.block(...area(x0,x1,y0,y1),h);
  }
  // These four rectangles are the front wall, its return and the actual
  // structural plinth columns. Stop at the photographed recess back wall.
  solid(2.9,10.8,0,.34,20.07);
  solid(10.48,10.8,.34,2.1,20.07);
  solid(0,.38,.01,.48,20.07);
  solid(0,.38,6.09,6.5,20.07);
  solid(2.55,2.91,0,.45,20.07);
  solid(2.62,2.93,6.08,6.5,20.07);
  solid(.28,2.62,6.18,6.5,4.02);
  solid(.35,2.67,3.55,3.75,4.02);
  // The rising stair treads use the same registered mesh footprints. Leave
  // the walk path width true to the model instead of blocking the entire bay.
  for(let i=0;i<5;i++){
    const run=(4-i)*.355;
    k.walkSurfaces.push([...area(-.42-run,4.50,-.51-run,7.20),.15*(i+1)*PLINTH_SCALE]);
  }
}
// Local old-wing meshes are axis aligned. Preserve shared procedural batches
// and the north gallery/bridge; clip only the last stretch of the south side.
export function clipTanweiWingBox(x,z,u,y,t,w,h,d){
  const wx=x+u,wz=z+t,l=wx-w/2,r=wx+w/2;
  if(r<=TANWEI_CUT+.005)return [u,w];
  if(l>=-54.52&&wz>-151.62&&wz< -136.35&&y>.22)return null;
  if(wz+d/2> -138.21&&wz-d/2> -138.66&&y>.23){
    if(l>=TANWEI_CUT-.005)return null;
    return [(l+TANWEI_CUT)/2-x,TANWEI_CUT-l];
  }
  if(l>=-59.05&&y-h/2>=19.53&&wz>=-151.5&&wz<=-136.70)return null;
  return [u,w];
}
