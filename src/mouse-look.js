const bound=(value,cap)=>Math.max(-cap,Math.min(cap,value));
export const mousePitch=value=>bound(value,76*Math.PI/180);
export function createMouseLook(){
  let dx=0,dy=0;
  return {
    add(x,y){
      // Reject recentering jumps instead of turning them into accumulated motion.
      if(!Number.isFinite(x)||!Number.isFinite(y)||Math.max(Math.abs(x),Math.abs(y))>180)return;
      dx=bound(dx+x,240);dy=bound(dy+y,80);
    },
    reset(){dx=dy=0},
    take(dt){
      const step=[dx,dy?bound(-dy*.00085,Math.max(0,Math.min(dt,1/30)*2)):0];
      dx=dy=0;return step;
    },
  };
}
