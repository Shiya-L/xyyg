// Replace only the visual skin of a stock facade. The original solid collision,
// unrelated materials and unsupported/legacy builds are completely unchanged.
// Coordinates are in game space: positive Y is up. Each aperture is a shallow
// non-playable recess, capped by a neutral backing from the Blender window.
import design from './exterior-window-register.json' with {type:'json'};

const eps=.00008;
function overlap(a,b){
  const lo=a.slice(0,3).map((v,i)=>Math.max(v,b[i]));
  const hi=a.slice(3).map((v,i)=>Math.min(v,b[i+3]));
  return hi.every((v,i)=>v-lo[i]>eps)?[...lo,...hi]:null;
}
function minus(a,b){
  const cut=overlap(a,b);if(!cut)return [a];
  const pieces=[],core=[...a];
  for(let j=0;j<3;j++){
    if(core[j]<cut[j]-eps){const p=[...core];p[j+3]=cut[j];pieces.push(p);core[j]=cut[j];}
    if(core[j+3]>cut[j+3]+eps){const p=[...core];p[j]=cut[j+3];pieces.push(p);core[j+3]=cut[j+3];}
  }
  return pieces;
}
export function withBlenderWindows(k,mounted){
  if(!mounted)return k;
  const cuts=design.cuts, decorated=[...cuts,...design.strip];
  const metric={trimmed:0,removed:0,sheets:0};
  const over=(p,thin=false)=>(thin?decorated:cuts).filter(c=>p[0]<c[3]-eps&&p[3]>c[0]+eps&&p[1]<c[4]-eps&&p[4]>c[1]+eps&&p[2]<c[5]-eps&&p[5]>c[2]+eps);
  const box=(x,y,z,w,h,d,col,a=0,cast=true,surface)=>{
    if(typeof a!=='number'||Math.abs(Math.sin(2*a))>.0001)return k.box(x,y,z,w,h,d,col,a,cast,surface);
    const flipped=Math.abs(Math.sin(a))>.5, wx=flipped?d:w,dz=flipped?w:d;
    const bounds=[x-wx/2,y-h/2,z-dz/2,x+wx/2,y+h/2,z+dz/2];
    const hits=over(bounds,Math.min(wx,dz)<.40);if(!hits.length)return k.box(x,y,z,w,h,d,col,a,cast,surface);
    let pieces=[bounds];
    for(const c of hits)pieces=pieces.flatMap(p=>minus(p,c));
    if(pieces.length)metric.trimmed++;else metric.removed++;
    for(const p of pieces)k.box((p[0]+p[3])*.5,(p[1]+p[4])*.5,(p[2]+p[5])*.5,p[3]-p[0],p[4]-p[1],p[5]-p[2],col,0,cast,surface);
  };
  const panel=(x,y,z,w,h,a,m,col)=>{
    if(typeof a==='number'&&Math.abs(Math.sin(2*a))<.0001){
      const flipped=Math.abs(Math.sin(a))>.5,wx=flipped?.01:w,dz=flipped?w:.01;
      const p=[x-wx/2,y-h/2,z-dz/2,x+wx/2,y+h/2,z+dz/2];
      const oldWindow=over(p,true).some(c=>{
        const j=flipped?2:0;const cw=Math.min(p[j+3],c[j+3])-Math.max(p[j],c[j]);
        const ch=Math.min(p[4],c[4])-Math.max(p[1],c[1]);
        return cw>Math.min(w,c[j+3]-c[j])*.5&&ch>Math.min(h,c[4]-c[1])*.5;
      });
      if(oldWindow){metric.sheets++;return;}
    }
    return k.panel(x,y,z,w,h,a,m,col);
  };
  mounted.userData.visualReplacement=metric;
  return {...k,box,panel};
}
