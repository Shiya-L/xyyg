import {BoxGeometry, DoubleSide, LatheGeometry, MeshLambertMaterial, Vector2, BufferGeometry, Float32BufferAttribute} from 'three';

// N05: the pots stand at the front foot of the Confucius monument. The count
// and exact spacing are visual inference; the inscription and monument stay fixed.
export function sageFlowers(k, monumentZ) {
  const clay = new MeshLambertMaterial();
  const leaves = new MeshLambertMaterial({side: DoubleSide});
  const boards = new MeshLambertMaterial();
  const support = new BoxGeometry();
  const pot = new LatheGeometry(
    [[0,0],[.090,0],[.096,.017],[.124,.177],[.139,.183],[.139,.208],
      [.130,.212],[.122,.205],[.119,.182],[0,.181]].map(p => new Vector2(...p)), 16);
  const soil = new LatheGeometry([[0,.179],[.110,.179],[.118,.175]].map(p=>new Vector2(...p)),16);
  const form = [];
  for (let shape=0; shape<3; shape++) {
    const verts=[], faces=[];
    for (const [ring,n,R,H] of [[0,11,.152,.067],[1,9,.139,.090],[2,8,.106,.106],[3,7,.063,.123]]) {
      for(let i=0;i<n;i++) {
        const off=ring*2.12 + shape*.49 + (Math.sin(i*7.21+shape*3.8+ring)*.17);
        const a=2*Math.PI*i/n+off, ca=Math.cos(a), sa=Math.sin(a);
        const rr=R*(.92+.13*Math.sin(i*4+shape*3+ring));
        const start=verts.length/3;
        for(const [step,[t,width]] of [[0,.003],[.29,.028],[.49,.043],[.69,.044],[.86,.030],[.96,.015],[1,.004]].entries()) {
          const f=(.18+.82*t)*rr;
          const ridge=H*(.32+.79*Math.sin(.85*Math.PI*t))+.021+.008*ring;
          for(const sign of [-1,0,1]) {
            const turn=.010*Math.sin(shape+i*3.3167+step*2.14);
            const r=(width*(1-.095*ring)+turn*t)*sign;
            verts.push(f*ca-r*sa,ridge+Math.abs(sign)*.007*Math.sin(t*Math.PI*2),f*sa+r*ca);
          }
          if(step)for(let col=0;col<2;col++){const p=start+(step-1)*3+col,q=p+3;faces.push(p,p+1,q,p+1,q+1,q);}
        }
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(verts,3));
    geo.setIndex(faces);geo.computeVertexNormals();
    form.push(geo);
  }
  const pigments=[0x782a49,0x6a243b,0x813850,0x792e50,0x682539,0x7e3650];
  const ceramic=[0x924627,0x9a4b2c,0xa0502b,0x803d23], dirt=0x352925;
  k.shadow(0,monumentZ+2.0,5.10,1.24,.106);
  // Height .115 clears the existing plaza pavers. Front row spreads farther
  // than the back and remains low so it does not conceal the name on the stone.
  for(const [row,count] of [17,15,13].entries()) {
    const z=monumentZ+2.32-row*.326, gap=.302, w=gap*count+.035, y=.115+row*.115;
    for(const dz of [-.115,.115])k.push(support,boards,0,y-.018,z+dz,w,.033,.047,0x543221,0,false);
    for(const x of [-w/2+.035,-w/4,0,w/4,w/2-.035])
      k.push(support,boards,x,(y+.082)/2,z,.05,y-.079,.273,0x5a3926,0,false);
    for(let i=0;i<count;i++){
      const seed=i*11+row*61, x=(i-(count-1)/2)*gap+.004*Math.sin(seed*3.0), zz=z+.004*Math.sin(seed*5.122);
      const s=.967+.065*(.5+.5*Math.sin(seed*1.73));
      k.push(pot,clay,x,y,zz,s,s,s,ceramic[seed%4],0,false);
      k.push(soil,clay,x,y,zz,s,s,s,dirt,0,false);
      k.push(form[seed%3],leaves,x,y+.172*s,zz,s,s,s,pigments[seed%6],seed*.884,false);
    }
  }
}
