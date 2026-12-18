import * as T from 'three';
import signGeometry from './old-dining-signs.json' with {type:'json'};

// A26/A32/N04, west edge of the old canteen. Portal dimensions fit the 3 existing bays.
export function oldDiningEntrance(k, B, front, glass){
  const scaleX=23.06/17.98, scaleY=4.35/3.49;
  const X=u=>6.8*scaleX-11.53+u*scaleX;
  const H=y=>.47+(y-.46)*scaleY;
  const P=t=>front+.19-t;
  function brickBox(x,y,t,l,h,d,c,cast=true){B(X(x),H(y),P(t),l*scaleX,h*scaleY,d,c,cast);}
  const stone=[0x83868a,0x898c90,0x909398,0x7c8085];
  const steel=0x8e8d82, rubber=0x353c3b, yellow=0xd5ae42;
  const spans=[[-6.8,-1.22],[-.52,5.06],[5.81,11.18]];
  // Existing roof, side/upper windows and steps stay intact. Only doorway faces are replaced.
  for(const [x,w] of [[-7.10,.60],[-.87,.70],[5.435,.75],[11.29,.22]]){
    brickBox(x,2.205,.077,w,3.49,.42,0x777874);
    for(let row=0;row<15;row++){
      let start=x-w/2, next=start+.48*(row%2?.5:1);
      for(let i=0; start<x+w/2-.001;i++,next+=.48){
        const end=Math.min(x+w/2,next);
        if(end-start>.022){
          brickBox((start+end)/2,.46+(row+.5)*3.49/15,-.146,end-start-.014,3.49/15-.014,.057,stone[(row*11+i*5+Math.round(x*w))&3],false);
        }
        start=end;
      }
    }
  }
  for(let bay=0;bay<spans.length;bay++){
    const [a,b]=spans[bay], cell=(b-a)/6;
    for(let i=0;i<6;i++){
      const lo=a+i*cell,cx=lo+cell/2;
      glass(X(cx),H(1.46),P(-.076),(cell-.061)*scaleX,1.965*scaleY,bay<2?0xc4ccba:0x9cae96);
      brickBox(cx,1.466,-.034,cell-.031,2.03,.042,rubber,false);
      for(const zz of [.53,2.48])brickBox(cx,zz,-.089,cell,.083,.075,steel);
      for(const xx of [lo+.023,lo+cell-.023]) brickBox(xx,1.482,-.089,.039,2.03,.072,steel,false);
      brickBox(cx,1.43,-.128,cell-.066,.061,.006,yellow,false);
      brickBox(cx,1.335,-.128,cell-.066,.028,.006,yellow,false);
      glass(X(cx),H(3.225),P(-.075),(cell-.035)*scaleX,1.41*scaleY,0xaebba9);
      for(const zz of [2.535,3.42,3.925])brickBox(cx,zz,-.080,cell,.041,.062,steel,false);
      for(const xx of [lo+.015,lo+cell-.015])brickBox(xx,3.225,-.084,.033,1.4,.067,steel,false);
      if(!(i%2))for(const xx of [lo+cell-.104,lo+cell+.104]){
        brickBox(xx,1.34,-.189,.026,.34,.028,0xc4c1b4);
        for(const zz of [1.205,1.475])brickBox(xx,zz,-.142,.024,.023,.095,steel);
      }
    }
  }
  // Original location retained: pale lintel and right-offset unlit ticker.
  B(0,5.43,front+.265,23.2,1.13,.16,0xdedbd0);
  brickBox(1.99,3.94,-.34,7.72,.52,.45,0x211e1d);
  for(const z of [3.698,4.182])brickBox(1.99,z,-.574,7.72,.021,.028,steel);
  attachOldText(k.scene);
}

function attachOldText(scene){
  // Registered meshes from Blender. Keep caps and boundary walls, not each baked bevel loop.
  // Three coordinates are world [Blender X, Blender Z, -Blender Y]. No font/bitmap/network dependency.
  for(const title of [true,false]){
    const pos=[],ind=[];
    for(const [,large,o,uv,ii] of signGeometry){
      if(large!==title)continue;
      const start=pos.length/3;
      for(let i=0;i<uv.length;i+=2)pos.push(o[0],o[1]+uv[i]*.0001,o[2]+uv[i+1]*.0001);
      for(const p of ii)ind.push(start+p);
      if(!title)continue;
      const edges=new Map();
      for(let i=0;i<ii.length;i+=3)for(let j=0;j<3;j++){
        const a=ii[i+j],b=ii[i+(j+1)%3],key=a<b?a+':'+b:b+':'+a;
        if(edges.has(key))edges.delete(key);else edges.set(key,[a,b]);
      }
      for(const [a,b] of edges.values()){
        const q=pos.length/3;
        const y1=o[1]+uv[2*a]*.0001,z1=o[2]+uv[2*a+1]*.0001;
        const y2=o[1]+uv[2*b]*.0001,z2=o[2]+uv[2*b+1]*.0001;
        pos.push(o[0],y1,z1,o[0],y2,z2,o[0]+.046,y2,z2,o[0]+.046,y1,z1);
        ind.push(q,q+2,q+1,q,q+3,q+2);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(ind);
    geo.computeVertexNormals();geo.computeBoundingSphere();
    const mat=new T.MeshLambertMaterial({color:title?0xab7638:0xe0b83c,side:T.DoubleSide});
    const mesh=new T.Mesh(geo,mat);
    mesh.name=title?'学生餐厅 · 立体金字':'学生餐厅 · 玻璃原文';
    mesh.castShadow=title;mesh.receiveShadow=true;
    scene.add(mesh);
  }
}

// N03/B28: warm soffit and compact folded drip lip at the existing roof, facing the forecourt.
export function newDiningEave(scene,X,Z,front,len,height){
  const p=[
    [.421,.168],[1.84,.168],[1.84,-.036],[1.811,-.058],[1.762,-.058],[1.762,-.03],
    [1.704,-.03],[1.704,-.103],[1.56,-.123],[.421,-.17],
  ];
  const pts=[],tris=[],g=new T.BufferGeometry(),n=p.length;
  for(const u of [-len/2-.423,len/2+.423])
    for(const [t,h] of p)pts.push(X(u,front+t),height+h,Z(u,front+t));
  const cap=T.ShapeUtils.triangulateShape(p.map(([t,h])=>new T.Vector2(t,h)),[]);
  for(const face of cap)tris.push(face[2],face[1],face[0]);
  for(const face of cap)tris.push(n+face[0],n+face[1],n+face[2]);
  g.addGroup(0,tris.length,1);
  for(let i=0;i<n;i++){
    const j=(i+1)%n,s=tris.length;
    tris.push(i,j,n+j,i,n+j,n+i);g.addGroup(s,6,[1,1,1,1,2,2,2,0,0,0][i]);
  }
  const colors=[0xbc9e6f,0xcfbd94,0x85724f];
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(tris);
  const flat=g.toNonIndexed();g.dispose();flat.computeVertexNormals();flat.computeBoundingSphere();
  const mesh=new T.Mesh(flat,colors.map(color=>new T.MeshLambertMaterial({color,side:T.DoubleSide})));
  mesh.name='千喜鹤新餐厅 · 暖金挑檐和滴水折边';
  mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
}

export function newDiningSash(box,X,Z,u,t,l,tilt){
  // Base sash follows the original pose; package profile/exterior inset glass on the same axis.
  const c=v=>new T.Vector3(...v).applyQuaternion(tilt)
    .add(new T.Vector3(X(u,t),7.28,Z(u,t)));
  const bar=(dx,dy,dz,w,h,d,color,sh=false)=>{
    const p=c([dx,dy,dz]);box(p.x,p.y,p.z,w,h,d,color,tilt,sh);
  };
  const w=l>1?.044:.038, bead=.009, f=0x35424a;
  bar(0,0,0,l,1,.064,0x506777);
  for(const dy of [-(1-w)/2,(1-w)/2])bar(0,dy,.038,l,w,.034,f,true);
  for(const dx of [-(l-w)/2,(l-w)/2])bar(dx,0,.038,w,1-2*w,.034,f,true);
  bar(0,0,.036,l-2*w,1-2*w,.012,0x26363f);
  bar(0,0,.044,l-2*(w+bead),1-2*(w+bead),.012,0x6b9cc2);
}
