// Model metres. The annotated aerial gives relative footprints, not survey data.
export const northWall=-268;
export const eastGate=273;
export const halls={
  old:{x:218,z:-125,w:54,d:56,angle:-Math.PI/2},
  modern:{x:146,z:-17.5,w:42,d:23,angle:Math.PI}
};
export const courtGate=-226;

// Looking from the gate into the plaza (-Z), left is -X. Place the
// stone row by the clear opening, never by the offset of the LED screen.
const halfLane=8, count=6, pitch=2*halfLane/count;
export const entryDisplay={
  x:21.4,z:-37.7,yaw:.045,width:10.5,depth:.78,bottom:2.36,top:8.78,
  postOffset:.06,postSpan:5.44,
  halfLane,
  notice:{x:-halfLane+.18,z:-41.51,yaw:Math.PI/2,step:1.938,top:2.24,lightTop:2.36},
  // Placed along the east edge of the plaza entrance just north of the bollard zone, facing west into the avenue.
  infoDesk:{x:7.95,z:-51.2,yaw:-Math.PI/2,top:2.42},
  stones:Array.from({length:count},(_,i)=>[(i-(count-1)/2)*pitch,-36.32]),
  // Left return of the threshold, supporting all five feet of the sign.
  sill:{left:-halfLane,right:-halfLane+.55,back:-45.8,front:-39},
  // Turf in the redundant right-side paving pocket. Keep one metre of
  // pavement along the existing curb and preserve the LED apron to its east.
  greenInset:{left:10,right:14.26,back:-45.82,front:-36.65,height:.146},
  kerbStart:[-halfLane,-35.65],
  kerb:[
    [42,[-.58,-35.65],[6.84,-35.65],[14.26,-35.65]],
    [2,[14.55,-35.65],[14.73,-35.52],[14.83,-35.23]],
    [13,[15.24,-34.04],[16.01,-33.45],[18.77,-33.77]],
    [22,[22.12,-34.16],[26.3,-35],[28,-35]]
  ],
  // The guide shows both sides of the opening; the former street-photo
  // pose remains available separately for calibrating the LED frame.
  walk:[10.8,-20.4,.476,.055],
  guide:{x:14.5,y:8.2,z:-14.8,yaw:.126,pitch:-.259,roll:0,fov:57,aspect:1.6},
  photo:{x:34.700,y:2.13538,z:-21.25815,yaw:.95207837,pitch:.24734272,
    roll:.01849772,fov:55.93272,aspect:1706/1279}
};

// The sloping back edge is fixed to the LED apron, not the start of the kerb.
export const entryRear=x=>Math.max(-45.8,-39-Math.max(0,x-8.43)*4.04,
  Math.min(-41.8,-45.8+(x-12)*1.2));

// x, z, width, depth, height, path-facing side, dedicated leaf detail.
// Use the same
// limits on the mini-map, for the root beds, clipping and for collisions.
export const entryPlanting=[
  [-halfLane-1.5,-41.65,3,10.5,1.12,1],
  [halfLane+1,-41.15,2,9.5,1.08,-1],
  [11.97,-46.60,4.8,1.56,1.36,0,true],[15.43,-43.64,3.18,1.56,1.52],
  [21.52,-40.85,13.18,1.82,1.39],[28.84,-39.6,1.49,1.56,1.45]
];

// Four sides around the turf bay: west and north reuse entryPlanting[1:3].
// The east edge is inset to clear the existing trunk and the LED-side
// shrubs. South stays inside the grass, leaving a broad paved walk outside.
const wrap=entryDisplay.greenInset, edge=.76, eastInner=12.30, southOuter=wrap.front-.16;
export const entryGreenHedges=[
  [eastInner+edge/2,(wrap.back+southOuter)/2,edge,southOuter-wrap.back,.64],
  [(wrap.left+eastInner)/2,southOuter-edge/2,eastInner-wrap.left,edge,.64],
];
export const entryGreenJoins=[
  [wrap.left,southOuter-edge/2,1,edge],
  [eastInner,southOuter-edge/2,1,edge],
  [eastInner+edge/2,wrap.back,0,edge],
];

// Project onto the actual frame axes. An axis-aligned flight barrier would
// miss the two ends of the screen and unnecessarily cover the sidewalk.
export function displayCeiling(x,z){
  const {x:cx,z:cz,yaw,width,depth,top}=entryDisplay;
  const c=Math.cos(yaw),s=Math.sin(yaw),dx=x-cx,dz=z-cz;
  return Math.abs(dx*c-dz*s)<width/2+.32&&Math.abs(dx*s+dz*c)<depth/2+.32?top+.46:0;
}
