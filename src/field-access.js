// West athletics area: use one footprint for paths, openings and collision.
export const fieldAccess=Object.freeze([
  {z:-121,west:-171.6,east:-148,width:6.2},
  {z:-38,west:-175.4,east:-148,width:6.2},
]);
export const eastFence=-168, westFence=-273, northFence=-188.5,southFence=-7.1;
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
