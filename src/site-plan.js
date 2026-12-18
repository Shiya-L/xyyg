// Model metres. The annotated aerial gives relative footprints, not survey data.
export const northWall=-268;
export const eastGate=273;
export const halls={
  old:{x:218,z:-125,w:54,d:56,angle:-Math.PI/2},
  modern:{x:146,z:-17.5,w:42,d:23,angle:Math.PI}
};
export const courtGate=-226;

// Relative to the main entrance as the camera looks into campus. Photo 01
// confirms the order (roadside display, bollards, set-back boards), not metre coordinates.
export const entryDisplay={
  x:21.4,z:-37.7,yaw:.045,width:10.5,depth:.78,top:8.78,
  // Street view fixes the overlap/window and footings. The snow aerial
  // makes the four cases run nearly square to the LED, on the same island.
  // This is an estimated joint fit, not an exact surveyed distance.
  notice:{x:9.14,z:-41.52,yaw:1.60,step:2.105,top:2.33},
  infoDesk:{x:-6.7,z:-39.8,yaw:.45,top:2.42},
  // The original six stones stay along the road beside the LED.
  stones:Array.from({length:6},(_,i)=>[3.12+i*2.1,-36.32]),
  pole:[5.52,-38.03],
  walk:[30.65,-23.3,.908,.346]
};

// Project onto the actual frame axes. An axis-aligned flight barrier would
// miss the two ends of the screen and unnecessarily cover the sidewalk.
export function displayCeiling(x,z){
  const {x:cx,z:cz,yaw,width,depth,top}=entryDisplay;
  const c=Math.cos(yaw),s=Math.sin(yaw),dx=x-cx,dz=z-cz;
  return Math.abs(dx*c-dz*s)<width/2+.32&&Math.abs(dx*s+dz*c)<depth/2+.32?top+.46:0;
}
