import * as T from 'three';

// Photo 1, 5# 崇新楼: left = north end of the west face; right = south / 5# door.
// This uses model metres estimated from the photographed 4 stair risers; not a site survey.
export const chongxinAccess={
  x:57, z:-231, yaw:-Math.PI/2, // local (u,n): u to the right, n outward toward the crossing
  base:.09, high:.62,
  ramp:[3.25,9.60,.21,2.11],  // u0 u1 n0 n1
  porch:[9.60,12.0,-1.47,2.11],
  stepRun:.32, steps:4,
};

// Continuous surface evaluator used by walkHeight for this sloping rectangle only.
export const accessRampHeight=(u,config=chongxinAccess)=>{
  const [left,right]=config.ramp, t=Math.max(0,Math.min(1,(u-left)/(right-left)));
  return config.base+(config.high-config.base)*t;
};

export function chongxinRamp(k, overrides={}){
  const a={...chongxinAccess,...overrides};
  const [u0,u1,n0,n1]=a.ramp,[p0,p1,pBack,pFront]=a.porch;
  const c=Math.round(Math.cos(a.yaw)),s=Math.round(Math.sin(a.yaw));
  const X=(u,n)=>a.x+c*u+s*n,Z=(u,n)=>a.z-s*u+c*n;
  const pt=(u,y,n)=>new T.Vector3(X(u,n),y,Z(u,n));
  const U=(x,z)=>(x-a.x)*c-(z-a.z)*s;
  const H=u=>accessRampHeight(u,a);
  const M=(lo,hi)=>(lo+hi)/2;
  const B=(u,y,n,w,h,d,col,shadow=true)=>k.box(X(u,n),y,Z(u,n),w,h,d,col,a.yaw,shadow);
  function support(l,r,b,f,h){
    const w=r-l+.002,d=f-b+.002;
    k.walkSurfaces.push([X(M(l,r),M(b,f)),Z(M(l,r),M(b,f)),Math.abs(c)*w+Math.abs(s)*d,Math.abs(s)*w+Math.abs(c)*d,h]);
  }
  function solid(l,r,b,f,bottom,top,col){
    B(M(l,r),M(bottom,top),M(b,f),r-l,top-bottom,f-b,col);
  }
  const walkY=(a.base+a.high)/2;
  // True wedge; faces have explicit orientations, not floating flat treads or a wall in the ramp path.
  const corners=[[u0,n0],[u1,n0],[u1,n1],[u0,n1]];
  const vertices=corners.flatMap(([u,n])=>pt(u,.063,n).toArray())
      .concat(corners.flatMap(([u,n])=>pt(u,H(u),n).toArray()));
  const triangles=[0,1,2,0,2,3,4,6,5,4,7,6,
    0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0];
  const indexed=new T.BufferGeometry();indexed.setAttribute('position',new T.Float32BufferAttribute(vertices,3));indexed.setIndex(triangles);
  indexed.addGroup(0,6,1);indexed.addGroup(6,6,0);indexed.addGroup(12,24,1);
  const shape=indexed.toNonIndexed();indexed.dispose();shape.computeVertexNormals();shape.computeBoundingSphere();
  const rampMesh=new T.Mesh(shape,[new T.MeshLambertMaterial({color:0x8b8c88}),new T.MeshLambertMaterial({color:0x727873})]);
  rampMesh.name='5号崇新楼 · 同一条可走的左低右高坡道';rampMesh.castShadow=true;rampMesh.receiveShadow=true;k.scene.add(rampMesh);
  support(u0,u1,n0,n1,(x,z)=>H(U(x,z)));

  // Continuous upper landing: the stairs + ramp both back onto the same entrance floor.
  const far=pFront+a.stepRun*a.steps;
  solid(p0,p1,pBack,pFront,.07,a.high-.034,0x767874);
  solid(p0,p1,pBack,pFront,a.high-.034,a.high,0x949590);
  support(p0,p1,pBack,pFront,a.high);
  for(let i=0;i<a.steps;i++){
    const back=far-(i+1)*a.stepRun,front=far-i*a.stepRun, h=a.base+(i+1)*(a.high-a.base)/a.steps;
    solid(p0,p1,back,front,.068,h-.036,0x747975);
    solid(p0,p1,back,front,h-.036,h,0x999c94);
    // Lighter front chamfer catches ambient light without painting it white.
    B(M(p0,p1),h-.023,front+.004,p1-p0,.015,.014,0xa7aaa1,false);
    support(p0,p1,back,front,h);
  }
  // Fine joints on gray stone treads and exposed landing; no painted stripes.
  const tone=0x666b65;
  for(let i=0;i<a.steps;i++){
    const n=far-(i+.5)*a.stepRun, h=a.base+(i+1)*(a.high-a.base)/a.steps;
    for(let j=1;j<4;j++)B(p0+j*(p1-p0)/4+(i%2?.11:0),h+.0007,n,.009,.002,a.stepRun-.025,tone,false);
  }
  for(let i=1;i<4;i++)B(p0+i*(p1-p0)/4,a.high+.0007,M(pBack,pFront),.01,.002,pFront-pBack-.016,tone,false);
  for(let j=1;j<5;j++)B(M(p0,p1),a.high+.0008,pBack+j*(pFront-pBack)/5,p1-p0-.02,.002,.009,tone,false);
  // Ramp left foot lies at pavement level; 60 cm neutral paving nose, not a curb to jump over.
  solid(u0-.57,u0,n0,n1,.068,a.base,0x838680);
  support(u0-.57,u0,n0,n1,a.base);

  // One photographically visible handrail, bright top and dark pickets. The low left end loops back.
  // No second mirrored guard: wall side is the existing building and right stairs remain open.
  const railL=u0+.21,railR=u1-.06,railN=n1-.024,railY=.89;
  const top=0xb9c1bb,steel=0x69736b;
  const along=(u,h)=>pt(u,H(u)+h,railN);
  k.line(along(railL,railY),along(railR,railY),.029,top);
  k.line(along(railL,.067),along(railR,.067),.024,steel);
  const bars=Math.ceil((railR-railL)/.142);
  for(let i=0;i<=bars;i++){
    const u=railL+i*(railR-railL)/bars, major=i===0||i===bars||i%8===0;
    k.line(along(u,.033),along(u,railY),major?.021:.011,steel);
    if(major)B(u,H(u)+.017,railN,.096,.031,.090,0x838d85,false);
  }
  const rad=.117;
  let prior=along(railL,railY);
  for(let i=1;i<=10;i++){
    const phi=Math.PI*i/10;
    const next=pt(railL-rad*Math.sin(phi),H(railL)+railY-rad*(1-Math.cos(phi)),railN);
    k.line(prior,next,.029,top);prior=next;
  }
  k.line(prior,along(railL+.14,railY-2*rad),.028,top);
  // Collision width excludes both entries and the stair approach. Existing obstacle margin is .29 m.
  // Height is the rail top, not a ceiling, so flight can pass above it.
  const railSpan=railR-railL-.095;
  k.block(X(M(railL+.095,railR),railN),Z(M(railL+.095,railR),railN),
    Math.abs(c)*railSpan+Math.abs(s)*.062,Math.abs(s)*railSpan+Math.abs(c)*.062, a.high+railY);
  return {
    low:[X(u0-.33,M(n0,n1)),Z(u0-.33,M(n0,n1)),a.base],
    ramp:[X(M(u0,u1),M(n0,n1)),Z(M(u0,u1),M(n0,n1)),walkY],
    landing:[X(M(p0,p1),.47),Z(M(p0,p1),.47),a.high],
    stairs:[X(M(p0,p1),far-a.stepRun*.5),Z(M(p0,p1),far-a.stepRun*.5),a.base+(a.high-a.base)/a.steps],
  };
}
