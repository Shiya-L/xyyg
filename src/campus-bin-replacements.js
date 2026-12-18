// Temporary retirement of bins baked into the two original Blender exports.
// Only known faces are removed, never adjacent paving, even if a GLB changes.
const baked={
  teaching:{box:[-53.83,.45,-90.94,-53.13,1.53,-90.24],materials:{
    '16 Plinth':88,'08 Skirt':236,'23 Safety':56,'33 Waste':147,'34 Waste':52}},
  sport:{box:[-169.505,.026,-222.269,-168.815,1.10,-221.611],materials:{
    'XY_Sport_Gym':28,'XY_Sport_GymEdge':28,'XY_Sport_GymShade':116,'XY_Sport_Night':88,'XY_Sport_Slate':56}}
};
export function retireBakedBin(scene,id){
  const spec=baked[id];if(!spec)return;
  const [x0,y0,z0,x1,y1,z1]=spec.box,tally={},pending=[];
  const inside=(p,j)=>p.getX(j)>=x0&&p.getX(j)<=x1&&p.getY(j)>=y0&&p.getY(j)<=y1&&p.getZ(j)>=z0&&p.getZ(j)<=z1;
  scene.traverse(o=>{
    if(!o.isMesh)return;
    const material=o.material?.name||'';
    const key=id==='sport'?(Object.hasOwn(spec.materials,material)?material:null):Object.keys(spec.materials).find(k=>material.includes(k));
    const g=o.geometry,positions=g.getAttribute('position'),index=g.getIndex();
    if(!key||!positions||!index)return;
    const keep=[];
    let retired=0;
    for(let i=0;i<index.count;i+=3){
      const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
      if(inside(positions,a)&&inside(positions,b)&&inside(positions,c))retired++;
      else keep.push(a,b,c);
    }
    if(retired){pending.push([o,keep]);tally[key]=(tally[key]||0)+retired;}
  });
  if(Object.entries(spec.materials).some(([k,n])=>tally[k]!==n))return;
  for(const [o,keep] of pending){
    const clone=o.geometry.clone();clone.setIndex(keep);o.geometry=clone;
  }
  scene.userData.interactiveBinRetired=true;
}
