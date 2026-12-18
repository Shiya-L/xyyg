import * as T from 'three';

// Confirmed by two photographs and the player's map pin near z=-100.6.
// Cropped just short of both existing field approaches; slopes and widths
// are estimated in game metres, not surveyed measurements.
export const trackWalk=Object.freeze({
  x:-150,start:-117.9,end:-42.1,width:4.88,formerWidth:8,y:.081,viewZ:-100.6,
  manholeZ:-93.7,manholeX:-149.984,ease:3.35,
});
export function trackWalkCut(north,south){
  const {start,end}=trackWalk;
  if(south<=start||north>=end)return [[north,south]];
  return [[north,Math.min(start,south)],[Math.max(end,north),south]].filter(x=>x[1]>x[0]);
}
const mid=(a,b)=>(a+b)/2;
export function trackWalkPaving(k,surfaces){
  const c=trackWalk;
  const core=[c.start+c.ease,c.end-c.ease];
  function hw(z){
    const t=Math.min(1,Math.max(0,Math.min(z-c.start,c.end-z)/c.ease));
    return c.formerWidth/2+(c.width-c.formerWidth)/2*t;
  }
  const material=new T.MeshLambertMaterial({vertexColors:true});
  const bedding=new T.MeshLambertMaterial({color:0x857b6e});
  surfaces.set(material,'concrete');surfaces.set(bedding,'concrete');
  const colour=new T.Color(0xb0a28e),col=new T.Color();
  const vp=[],vc=[],seam=[];
  function top(out,x0,x1,x2,x3,a,b,y){
    out.push(x0,y,a,x1,y,b,x2,y,b,x0,y,a,x2,y,b,x3,y,a);
  }
  const segments=[c.start,core[0]];
  for(let z=core[0]+3.09,i=0;z<core[1]-2.15;z+=3.14+0.42*Math.sin(++i*1.87))segments.push(z);
  segments.push(core[1],c.end);
  for(let i=0;i<segments.length-1;i++){
    const a=segments[i],b=segments[i+1];
    top(seam,c.x-hw(a),c.x-hw(b),c.x+hw(b),c.x+hw(a),a,b,c.y-.011);
    const j=.0095, x=c.x+.016, a2=a+(i===0?0:j), b2=b-(i===segments.length-2?0:j);
    for(const s of [-1,1]){
      const la=s<0?c.x-hw(a2):x+j,lb=s<0?c.x-hw(b2):x+j;
      const ra=s<0?x-j:c.x+hw(a2),rb=s<0?x-j:c.x+hw(b2);
      top(vp,la,lb,rb,ra,a2,b2,c.y);
      // Slight panel-to-panel wear, not alternating dark decorative stripes.
      col.copy(colour).multiplyScalar(.970+.055*(.5+.5*Math.sin(i*3.12+s*.71)));
      for(let q=0;q<6;q++)vc.push(col.r,col.g,col.b);
    }
  }
  function batch(name,points,mat,colors){
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(points,3));
    if(colors)geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geom.computeVertexNormals();
    const mesh=new T.Mesh(geom,mat);
    mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=false;
    k.scene.add(mesh);return mesh;
  }
  batch('运动区东林荫道 · 水泥板两列与真实凹缝',vp,material,vc);
  batch('运动区东林荫道 · 接缝深处的水泥结合层',seam,bedding);
  // Snap feet to the top of the visible slabs, including the narrowed
  // transitions, without assigning the adjacent planting bed a deck height.
  k.walkSurfaces.push([c.x,mid(c.start,c.end),c.formerWidth,c.end-c.start,
    (x,z)=>Math.abs(x-c.x)<=hw(z)+.001?c.y:0]);
  k.mark(c.x,mid(c.start,c.end),c.width,c.end-c.start,'road');

  for(const s of [-1,1]){
    const kerb=c.x+s*(c.width/2+.047);
    for(let z=core[0]+.40;z<core[1]-.38;z+=.74)
      k.box(kerb,.060,z,.088,.069,.726,0x999182,0,false);
  }
  const roadMetal=0x55534f,edge=0x424541;
  // One flush iron cover cuts across the longitudinal joint in the photograph.
  const x=c.manholeX,z=c.manholeZ,r=.355;
  k.cyl(x,c.y-.004,z,r+.044,.015,edge);
  k.cyl(x,c.y+.0005,z,r,.013,0x78736a);
  k.cyl(x,c.y+.0067,z,r-.029,.005,roadMetal);
  const ring=new T.RingGeometry(r-.038,r-.028,40).rotateX(-Math.PI/2);
  const ribs=new T.MeshLambertMaterial({color:0x77756b});
  const frame=new T.Mesh(ring,ribs);frame.name='水泥板纵缝上的圆井盖';frame.position.set(x,c.y+.010,z);
  frame.receiveShadow=true;k.scene.add(frame);
  for(let row=-4;row<=4;row++){
    const zz=row*.061,span=2*Math.sqrt((r-.071)**2-zz*zz);
    for(let j=-2;j<=2;j++){
      if(Math.abs(j*.085)+.030>span/2)continue;
      k.box(x+j*.085+(row%2)*.011,c.y+.0107,z+zz,.043,.003,.017,0x7c776e,0,false);
    }
  }
}
