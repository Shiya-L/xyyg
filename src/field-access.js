// The player identified the oval immediately west of the concrete lane.
// Keep its own scale and Z axis; the separate northern basketball courts do not move.
export const athleticsShiftX=12.8;
export const athletics=Object.freeze({
  x:-217.5+athleticsShiftX,z:-98,width:94,depth:178,
  standX:-267.6+athleticsShiftX,roadX:-150,roadWest:-154,
});
export const eastFence=-168+athleticsShiftX, westFence=-273+athleticsShiftX;
export const northFence=-188.5,southFence=-7.1;
export const besideAthletics=z=>z>=northFence&&z<=southFence;
export const fieldAccess=Object.freeze([
  {z:-121,west:-171.6+athleticsShiftX,east:-148,width:6.2},
  {z:-38,west:-175.4+athleticsShiftX,east:-148,width:6.2},
]);
export const fenceHeight=3.05;
export const openings=fieldAccess.map(({z,width})=>[z-width/2,z+width/2]).sort((a,b)=>a[0]-b[0]);
export function approachReserved(x,z,extra=0){
  return fieldAccess.some(p=>x>=p.west-extra&&x<=p.east+extra&&Math.abs(z-p.z)<=p.width/2+extra);
}
export const meshRuns=(()=>{
  const runs=[[westFence,northFence,eastFence,northFence],[westFence,southFence,eastFence,southFence],
    [westFence,northFence,westFence,southFence]];
  let cursor=northFence;
  for(const [a,b] of openings){runs.push([eastFence,cursor,eastFence,a]);cursor=b;}
  runs.push([eastFence,cursor,eastFence,southFence]);return runs;
})();
