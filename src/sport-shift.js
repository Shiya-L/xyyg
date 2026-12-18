import {BufferAttribute,BufferGeometry, Matrix4} from 'three';

// The original 37-node sport.glb shares mesh materials with the basketball
// grounds. Audited: no triangle straddles this clear gap in world Z.
const ATHLETICS_DIVIDE=-192;
const DEFAULT_ROAD_EDGE=-154;
const identity=new Matrix4();

function shiftedGeometry(geom,dx,localLimit,changes) {
  const source=geom.getAttribute('position'),index=geom.index,n=index.count;
  const indices=[],splits=[],clippedEdges=new Map();
  const px=i=>source.getX(i),pz=i=>source.getZ(i);
  const replacement=()=>geom.clone();
  const road=Number.isFinite(localLimit);
  const append=(a,b)=>{
    const key=a<b?a+':'+b:b+':'+a;
    if(clippedEdges.has(key))return clippedEdges.get(key);
    const t=(localLimit-px(a))/(px(b)-px(a));
    if(t<=1e-6)return a;
    if(t>=1-1e-6)return b;
    const i=source.count+splits.length;
    splits.push([a,b,t]);clippedEdges.set(key,i);return i;
  };
  for(let i=0;i<n;i+=3) {
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    const A=pz(a)>ATHLETICS_DIVIDE,B=pz(b)>ATHLETICS_DIVIDE,C=pz(c)>ATHLETICS_DIVIDE;
    if(!A&&!B&&!C){indices.push(a,b,c);changes.fixed++;continue;}
    if(!(A&&B&&C))throw Error('sport.glb: geometry crosses unverified venue split');
    changes.athletics++;
    if(!road||(px(a)<=localLimit&&px(b)<=localLimit&&px(c)<=localLimit)){indices.push(a,b,c);continue;}
    const cz=(pz(a)+pz(b)+pz(c))/3;
    if(Math.abs(cz+121)>6.5&&Math.abs(cz+38)>6.5)
      throw Error('sport.glb: clipping outside the two verified access aprons');
    if(px(a)>localLimit&&px(b)>localLimit&&px(c)>localLimit){changes.cut++;continue;}
    changes.clipped++;
    const v=[a,b,c],out=[];
    for(let j=0;j<3;j++){
      const A=v[(j+2)%3],B=v[j],ain=px(A)<=localLimit,bin=px(B)<=localLimit;
      if(ain!==bin)out.push(append(A,B));
      if(bin)out.push(B);
    }
    for(let j=1;j<out.length-1;j++){
      const a=out[0],b=out[j],c=out[j+1];
      if(a!==b&&b!==c&&c!==a)indices.push(a,b,c);
    }
  }
  // Keep original basketball-only geometry and object identity entirely intact.
  if(!changes.athletics)return null;
  if(!changes.fixed&&!changes.cut&&!changes.clipped)return {translate:true};
  if(!changes.cut&&!changes.clipped){
    const g=replacement(),p=g.getAttribute('position');
    for(let i=0;i<p.count;i++)if(p.getZ(i)>ATHLETICS_DIVIDE)p.setX(i,p.getX(i)+dx);
    p.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
    return {geometry:g};
  }
  if(geom.groups.length||Object.keys(geom.morphAttributes).length)
    throw Error('sport.glb: unexpected groups or morph targets in service aprons');

  // Re-interpolate every shipped attribute, including texture UV and baked
  // normalized COLOR_0, at the exact side of the preserved road. Data in
  // unaffected vertices is copied without resampling.
  const g=new BufferGeometry();
  g.name=geom.name;g.userData={...geom.userData};
  for(const [name,attr] of Object.entries(geom.attributes)){
    const src=attr.isInterleavedBufferAttribute?attr.data.array:attr.array;
    const array=new src.constructor((attr.count+splits.length)*attr.itemSize);
    const newAttr=new BufferAttribute(array,attr.itemSize,attr.normalized);
    newAttr.gpuType=attr.gpuType??newAttr.gpuType;
    newAttr.name=attr.name;
    newAttr.setUsage(attr.isInterleavedBufferAttribute?attr.data.usage:attr.usage);
    if(!attr.isInterleavedBufferAttribute)array.set(src);
    else for(let i=0;i<attr.count;i++)
      for(let c=0;c<attr.itemSize;c++)newAttr.setComponent(i,c,attr.getComponent(i,c));
    for(const [j,[a,b,t]] of splits.entries())
      for(let c=0;c<attr.itemSize;c++){
        const v=attr.getComponent(a,c);
        newAttr.setComponent(attr.count+j,c,v+(attr.getComponent(b,c)-v)*t);
      }
    if(name==='position'){
      // Keep out-of-service vertices unreferenced after clipping. Draw and
      // culling bounds fit the retained mesh, not the removed apron tail.
      for(let i=0;i<newAttr.count;i++)if(newAttr.getZ(i)>ATHLETICS_DIVIDE)
        newAttr.setX(i,Math.min(newAttr.getX(i),localLimit)+dx);
    }
    g.setAttribute(name,newAttr);
  }
  g.setIndex(indices);
  g.computeBoundingBox();g.computeBoundingSphere();
  return {geometry:g};
}

// One pass, no external dependency or edition of original .glb. Call on the
// loaded sport Scene from campus-models; source nodes are identity transforms.
export function shiftAthleticsAsset(asset,dx,opts={}) {
  if(!asset?.isObject3D||!Number.isFinite(dx)||dx<=0||dx>13.7)
    throw Error('Expected registered sports asset and safe positive east translation');
  const limit=(opts.roadWestEdge??DEFAULT_ROAD_EDGE)-.04;
  if(!Number.isFinite(limit)||-167.80+dx>limit)
    throw Error('East translation would shave the confirmed running-track fence');
  const last=asset.userData.athleticsShift;
  if(last){
    if(last.dx===dx&&last.apronLimit===limit)return last;
    throw Error('The source athletics transform already applied; reload source');
  }
  const fixes=[],sum={athletics:0,fixed:0,cut:0,clipped:0},byMesh=[];
  asset.updateWorldMatrix(true,true);
  asset.traverse(mesh=>{
    if(!mesh.isMesh)return;
    if(!mesh.matrixWorld.equals(identity)||!mesh.geometry.index)
      throw Error('sport.glb: unverified render transform/index');
    const before={athletics:0,fixed:0,cut:0,clipped:0};
    const after=shiftedGeometry(mesh.geometry,dx,limit-dx,before);
    byMesh.push({name:mesh.name,...before});
    for(const k of Object.keys(sum))sum[k]+=before[k];
    if(after)fixes.push({mesh,...after});
  });
  if(!sum.athletics||!sum.fixed||!fixes.length||!sum.cut||!sum.clipped)
    throw Error('sport.glb: verified athletics/court/apron cohorts are missing');
  for(const {mesh,translate,geometry} of fixes) {
    if(translate)mesh.position.x+=dx;
    if(geometry)mesh.geometry=geometry;
  }
  const report={dx,divide:ATHLETICS_DIVIDE,apronLimit:limit,...sum,changedMeshes:fixes.length,byMesh};
  asset.userData.athleticsShift=report;
  return report;
}
