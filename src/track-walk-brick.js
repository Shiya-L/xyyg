import * as T from 'three';
import {eastFence} from './field-access.js';

import paverData from './assets/track-walk-detail-mesh.json' with {type:'json'};

// Same evaluated mesh as the editable Blender asset and companion GLB.
// The renderer adds neither new faces nor any geometry to the hole.
function loadPaver(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(paverData.position,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(paverData.normal,3));
  g.setIndex(paverData.index);
  return g;
}

// The two flanks are brick per the onsite correction. The reference doesn't
// establish a uniform bond: preserve the existing staggered pavers elsewhere;
// the video supports the small guard-block detail, not a site-wide replacement.
export function trackWalkBrick(k,c,surfaces,requestedPockets) {
  const top=.064, soilY=.051, gap=.0055, bw=.108, bl=.218;
  const z0=c.start+c.ease,z1=c.end-c.ease;
  const mid=(a,b)=>(a+b)*.5;
  const palette=[0xa4644e,0xa9725d,0xb17b65,0xaa6a54,0xae725b,0xab7059,0x9f6652];
  const name='运动区东林荫道 · ';
  const clay=new T.MeshLambertMaterial({color:0xffffff});
  clay.name='旧陶红砖 · 哑光自然色差';
  const joints=new T.MeshLambertMaterial({color:0x756156});
  joints.name='红砖缝 · 退低接合层';
  const soil=new T.MeshLambertMaterial({color:0x614c3b});
  soil.name='回填土 · 暗色颗粒';
  const edging=new T.MeshLambertMaterial({color:0x966d58});
  edging.name='齐地树池 · 暖灰收边';
  surfaces.set(clay,'brick');surfaces.set(joints,'brick');
  // Use the existing weathered-ground shading without introducing any meadow
  // hue or turf geometry into a planting opening.
  surfaces.set(soil,'brick');surfaces.set(edging,'brick');
  const blockGeo=new T.BoxGeometry(1,1,1),flat=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const root=new T.Group();root.name=name+'低边树池与种植穴';root.userData.pockets=[];k.scene.add(root);
  const temp=new T.Object3D(),color=new T.Color(),patchTint=new T.Color(),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const nearPaverPalette=[0x9d5b4e,0xa46557,0xa97261,0x985c51,0xa16151,0xa96c5d];
  const mesh=(parent,geom,mat,title,x,y,z,w,h,d)=>{
    const o=new T.Mesh(geom,mat);o.name=title;o.position.set(x,y,z);o.scale.set(w,h,d);
    o.receiveShadow=true;parent.add(o);return o;
  };
  function squareGuard(p,tree){
    // The original tree and pocket stay where they are. Fit the inset inside
    // the original edge and leave a soil collar rather than covering the roots.
    const w=p.x1-p.x0,d=p.z1-p.z0,x=mid(p.x0,p.x1),z=mid(p.z0,p.z1),margin=.042;
    const nx=Math.floor((w-2*margin)/.164),nz=Math.floor((d-2*margin)/.164);
    if(nx<4||nz<5)return;
    const dx=(w-2*margin)/nx,dz=(d-2*margin)/nz,soilCollar=.270;
    const tiles=[];
    for(let u=0;u<nx;u++)for(let v=0;v<nz;v++){
      const tx=x+(u-(nx-1)*.5)*dx,tz=z+(v-(nz-1)*.5)*dz;
      const ox=Math.max(0,Math.abs(tx-tree[0])-dx*.5),oz=Math.max(0,Math.abs(tz-tree[1])-dz*.5);
      if(ox*ox+oz*oz<soilCollar*soilCollar)continue;
      tiles.push([tx,tz,u,v]);
    }
    if(tiles.length<10)return;
    const stone=new T.MeshLambertMaterial({color:0xffffff});
    stone.name='泥灰色混凝土 · 磨旧开孔树池砖';surfaces.set(stone,'concrete');
    const batch=new T.InstancedMesh(loadPaver(),stone,tiles.length), tones=[0x939083,0x8e8b80,0x99968b,0x8e9184,0xa29e90];
    batch.name=name+'一处圆孔混凝土树池砖';batch.receiveShadow=true;
    tiles.forEach(([tx,tz,i,j],id)=>{
      temp.position.set(tx,top-.003,tz);temp.scale.set(dx-.006,.019,dz-.006);temp.updateMatrix();
      batch.setMatrixAt(id,temp.matrix);
      color.setHex(tones[(i*39+j*31+i*j*7)%tones.length]).multiplyScalar(.975+((i*19+j*13)%17)*.0032);
      batch.setColorAt(id,color);
    });
    batch.computeBoundingBox();batch.computeBoundingSphere();root.add(batch);
  }

  for(const sign of [-1,1]){
    const edge=c.x+sign*c.width/2;
    // Leave room for the original pale curb; neither strip crosses the field
    // fence or the original concrete edge. Both finish short of field access.
    const x0=sign<0?eastFence+.10:edge+.094;
    const x1=sign<0?edge-.094:edge+3.69;
    const nx=Math.round((x1-x0)/bw),dx=(x1-x0)/nx;
    const xAt=i=>x0+i*dx;
    const pockets=[];
    for(const [x,z,w,d,kind] of requestedPockets){
      if(x<=x0||x>=x1||z<=z0+.16||z>=z1-.16)continue;
      const L=xAt(clamp(Math.floor((x-w*.5-x0)/dx),1,nx-2));
      const R=xAt(clamp(Math.ceil((x+w*.5-x0)/dx),2,nx-1));
      let p={x0:L,x1:R,z0:Math.max(z0+.12,z-d*.5),z1:Math.min(z1-.12,z+d*.5),kind};
      // Nearby roots can share a pocket, not overlapping layers of soil.
      // Nothing automatically joins merely consecutive shrubs into a long bed.
      for(let q=0;q<pockets.length;){
        const o=pockets[q];
        if(o.x0<p.x1+.04&&o.x1>p.x0-.04&&o.z0<p.z1+.04&&o.z1>p.z0-.04){
          p={x0:Math.min(p.x0,o.x0),x1:Math.max(p.x1,o.x1),z0:Math.min(p.z0,o.z0),z1:Math.max(p.z1,o.z1),
            kind:p.kind==='tree'||o.kind==='tree'?'tree':'shrub'};
          pockets.splice(q,1);q=0;
        }else q++;
      }
      if(p.z1-p.z0>.25&&p.x1-p.x0>=dx*2-.001)pockets.push(p);
    }
    root.userData.pockets.push(...pockets);
    const example=sign===1?pockets
      .filter(p=>p.kind==='tree'&&p.x1-p.x0>=.77&&p.z1-p.z0>=1.06&&p.z1-p.z0<=1.60)
      .map(p=>({p,members:requestedPockets.filter(([x,z])=>x>p.x0&&x<p.x1&&z>p.z0&&z<p.z1)}))
      .filter(({members})=>members.length===1&&members[0][4]==='tree')
      .sort((a,b)=>Math.abs(a.members[0][1]-c.viewZ)-Math.abs(b.members[0][1]-c.viewZ))[0]:null;
    const title=name+(sign<0?'西侧':'东侧')+'错缝红砖';
    const cells=[];
    for(let u=0;u<nx;u++){
      const xa=xAt(u),xb=xAt(u+1),span=pockets.filter(p=>p.x0<xb-1e-5&&p.x1>xa+1e-5);
      for(let a=z0-(u%2)*bl*.5,j=0;a<z1;a+=bl,j++){
        const l=Math.max(z0,a),r=Math.min(z1,a+bl);
        let parts=[[l,r]];
        for(const h of span)parts=parts.flatMap(([f,t])=>t<=h.z0||f>=h.z1?[[f,t]]:[[f,Math.min(t,h.z0)],[Math.max(f,h.z1),t]]);
        for(const [f,t] of parts)if(t-f>.023)
          cells.push([mid(xa,xb),mid(f,t),dx-gap,t-f-gap,(u*1699+j*439+(u*j%317)*37+(sign+1)*83)>>>0]);
      }
    }
    const mat=clay,bricks=new T.InstancedMesh(blockGeo,mat,cells.length);
    bricks.name=title;bricks.receiveShadow=true;
    for(const [i,[x,z,w,d,h]] of cells.entries()){
      temp.position.set(x,top-.016,z);temp.scale.set(w,.032,d);temp.updateMatrix();
      bricks.setMatrixAt(i,temp.matrix);
      const n=(Math.imul(h+101,3266489917)>>>0);
      color.setHex(palette[(n>>>7)%palette.length]).multiplyScalar(.962+(n&255)*.00029);
      if(example){
        const p=example.p;
        const dist=Math.hypot(Math.max(p.x0-x,0,x-p.x1),Math.max(p.z0-z,0,z-p.z1));
        if(dist<.57){
          patchTint.setHex(nearPaverPalette[(n>>>14)%nearPaverPalette.length]);
          color.lerp(patchTint,((.57-dist)/.57)*(.48+((n>>>26)&3)*.14));
        }
      }
      bricks.setColorAt(i,color);
    }
    bricks.computeBoundingBox();bricks.computeBoundingSphere();k.scene.add(bricks);
    bricks.userData.bounds={x0,x1,z0,z1,top};
    bricks.userData.bond='staggered running bond; 5.5 mm geometric mortar joints';
    mesh(k.scene,flat,joints,title+' · 凹缝基层',mid(x0,x1),.046,mid(z0,z1),x1-x0,1,z1-z0);
    for(const p of pockets){
      const x=mid(p.x0,p.x1),z=mid(p.z0,p.z1),w=p.x1-p.x0,d=p.z1-p.z0,b=.031;
      mesh(root,flat,soil,p.kind==='tree'?'树穴回填土':'灌木根部回填土',x,soilY,z,w,1,d);
      for(const s of [-1,1]){
        mesh(root,blockGeo,edging,'齐地树穴压边',x+s*(w-b)/2,top-.016,z,b,.030,d);
        mesh(root,blockGeo,edging,'齐地树穴压边',x,top-.016,z+s*(d-b)/2,w-b*2,.030,b);
      }
    }
    if(example)squareGuard(example.p,example.members[0]);
    k.walkSurfaces.push([mid(x0,x1),mid(z0,z1),x1-x0,z1-z0,
      (x,z)=>pockets.some(p=>x>p.x0+.03&&x<p.x1-.03&&z>p.z0+.03&&z<p.z1-.03)?soilY:top]);
  }
  return root;
}
