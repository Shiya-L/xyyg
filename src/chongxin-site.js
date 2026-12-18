// Registered northwest corner from the user's location in campus and the
// north-facing return in the QQ reference. Dimensions are proportional, not surveyed.
export const chongxinSite=Object.freeze({
  west:57, north:-231, south:-219, cutX:73.667, ceiling:4.02,
  porchStart:-221.4, porchEnd:-219, sill:.62,
  roadX:46, roadWidth:8, crossingZ:-223.05,
});

// Only this segment of the x=46 drive is interrupted by the documented
// west-to-east pedestrian crossing. The asphalt, route and lane stay put.
export function chongxinCrossing(k,walk,garden){
  const {roadX,roadWidth:width,crossingZ:z}=chongxinSite;
  const bright=0xeae9dd;
  // People cross east–west. Each painted stripe is parallel to the
  // north–south centreline, so the five stripes are distributed across X.
  // Keep their insets and lengths proportional to the actual street width.
  const pitch=(width-1.68)/4;
  for(let j=-2;j<=2;j++)k.slab(roadX+j*pitch,z,.66,3.15,bright,.095);
  // Paved landings interrupt verge grass, but do not displace the adjacent road.
  walk(51.29,z,2.42,4.22,0x978a79,.075);
  walk(40.63,z,2.64,4.18,0xaf9387,.075);
  walk(53.27,z,1.79,3.54,0xaaa296,.074);
  // Single visible flush curb grate on the camera side of the crossing.
  const gx=41.92, gz=z+.94;
  k.box(gx,.078,gz,.49,.032,.90,0x7e7e73,0,false);
  for(let i=0;i<8;i++)k.box(gx,.099,gz-.373+i*.107,.388,.015,.043,0x383b39,0,false);
  // The confirmed low hedge is in front of the windowed north return, not
  // across the arriving ramp or across the street.
  garden.hedge(62.8,-233.02,10.35,1.25,.58,0x486447);
}
