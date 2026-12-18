import {Box3,BufferGeometry,Float32BufferAttribute,InstancedMesh,Matrix4,Vector3} from 'three';

// Two isolated samples cut from the already-loaded, audited Class 19 GLB.
// In the source, each material batch contains pieces across the whole room.
// These limits admit just one complete desk and one complete bare stool.
// Reuse source normals, wood UVs, baked color and materials; do not duplicate the asset.
const samples=[
  {name:'桌',x:79.14,z:-99.8869565,halfX:.257,halfZ:.37040,bottom:.143,top:.936,
    materials:['05','06','07','10','11','13']},
  {name:'凳',x:78.605215,z:-99.8869565,halfX:.197,halfZ:.202,bottom:.142,top:.606,
    materials:['08','15','17','18']},
];

const cache=new WeakMap();
export function class19Furniture(asset){
  if(!asset)return null;
  if(cache.has(asset))return cache.get(asset);
  const groups=[[],[]];
  asset.traverse(o=>{
    const id=/^Class19_(\d\d)/.exec(o.name)?.[1];
    if(!o.isMesh||!id||!o.geometry.index||Array.isArray(o.material))return;
    const g=o.geometry,p=g.getAttribute('position'),index=g.index;
    // The immutable source model stores world positions in identity nodes.
    if(!p)return;
    for(let type=0;type<samples.length;type++){
      const s=samples[type];if(!s.materials.includes(id))continue;
      const map=new Map(),keep=[],indices=[];
      const inside=i=>Math.abs(p.getX(i)-s.x)<=s.halfX&&Math.abs(p.getZ(i)-s.z)<=s.halfZ
        &&p.getY(i)>=s.bottom&&p.getY(i)<=s.top;
      for(let i=0;i<index.count;i+=3){
        const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
        if(!inside(a)||!inside(b)||!inside(c))continue;
        for(const j of [a,b,c]){
          if(!map.has(j)){map.set(j,keep.length);keep.push(j)}
          indices.push(map.get(j));
        }
      }
      if(!indices.length)continue;
      const geometry=new BufferGeometry();
      for(const name of ['position','normal','uv','uv1','color','tangent']){
        const attr=g.getAttribute(name);if(!attr)continue;
        const data=[];
        for(const i of keep)for(let k=0;k<attr.itemSize;k++){
          const offset=name==='position'?[s.x,.14,s.z][k]:0;
          data.push(attr.getComponent(i,k)-offset);
        }
        geometry.setAttribute(name,new Float32BufferAttribute(data,attr.itemSize));
      }
      geometry.setIndex(indices);geometry.computeBoundingBox();
      groups[type].push({id,geometry,material:o.material});
    }
  });
  // Fail completely back to the previously working furnishings if a different
  // input model has no matching verified pair; never swap to partly empty desks.
  const bounds=groups.map(parts=>parts.reduce((b,p)=>b.union(p.geometry.boundingBox),new Box3()));
  const [desk,stool]=bounds.map(b=>b.getSize(new Vector3()));
  const valid=groups.every((p,i)=>p.length===samples[i].materials.length)&&
    Math.abs(desk.x-.5)<.005&&Math.abs(desk.z-.74)<.008&&desk.y>.77&&desk.y<.80&&
    Math.abs(stool.x-.368)<.007&&Math.abs(stool.z-.389)<.008&&Math.abs(bounds[1].max.y-.465)<.004;
  const result=valid?{groups,desk:bounds[0],stool:bounds[1]}:null;
  if(!valid)for(const p of groups.flat())p.geometry.dispose();
  cache.set(asset,result);
  return result;
}

export function mountClass19Furniture(scene,kit,positions){
  const tm=new Matrix4();
  for(let type=0;type<2;type++)for(const part of kit.groups[type]){
    const m=new InstancedMesh(part.geometry,part.material,positions.length);
    m.name='室内 · 原十九班'+samples[type].name+' · '+part.id;
    m.userData.indoor=true;m.receiveShadow=true;m.castShadow=false;
    positions.forEach(([x,chair,y,z],i)=>m.setMatrixAt(i,tm.makeTranslation(type===0?x:chair,y,z)));
    m.computeBoundingSphere();
    scene.add(m);
  }
}
