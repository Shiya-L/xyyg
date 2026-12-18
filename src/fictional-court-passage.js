import model from '../blender/fictional-passage/fictional-court-passage.json' with {type:'json'};

// Virtual public canopy, intentionally detached from classrooms and any
// existing doors. These are authored game coordinates, not survey data.
const PX=119,PY=.078,PZ=-77.8;
export function mountFictionalPassage(k,scene){
  const root=scene?.getObjectByName('FictionalCourtPassage');
  const {surface,solids,width}=model;
  if(!root||model.schema!==1||surface.length<2||!Number.isFinite(width))return false;
  scene.position.set(PX,PY,PZ);
  scene.name='虚构公共雨棚廊';
  scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  k.scene.add(scene);
  const [left]=surface[0], [right]=surface.at(-1);
  k.walkSurfaces.push([PX+(left+right)*.5,PZ,right-left,width,x=>{
    const u=x-PX;
    for(let i=1;i<surface.length;i++){
      const [b,hi]=surface[i];
      if(u<=b){
        const [a,lo]=surface[i-1];
        return PY+lo+(hi-lo)*Math.max(0,(u-a)/(b-a));
      }
    }
    return PY+surface.at(-1)[1];
  }]);
  for(const [x,z,w,d,h] of solids)k.block(PX+x,PZ+z,w,d,PY+h);
  return true;
}
