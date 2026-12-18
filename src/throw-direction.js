import {Vector3} from 'three';
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
export const THROW_GRAVITY=9.8;

// Toss from the avatar, never from an orbit camera that may face the avatar.
// Only virtual bin mouths are candidates. Avatars are not evaluated as targets.
export function campusTossPose(walker,base,power,openBins=[]){
  const {x,z,yaw}=walker, pitch=clamp(walker.pitch??0,-1.553,1.553);
  const flat=new Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
  const forward=new Vector3(flat.x*Math.cos(pitch),Math.sin(pitch),flat.z*Math.cos(pitch));
  const start=new Vector3(x,base+1.37,z).addScaledVector(flat,.38);
  const eye=new Vector3(x,base+1.57,z);
  const charge=clamp(power,0,1),speed=2.5+7.4*charge;
  const velocity=forward.clone().multiplyScalar(speed);
  velocity.y+=1.5+charge;
  let best=null, bestT=Infinity;
  if(forward.y<-.0001)for(const center of openBins){
    const t=(center.y-eye.y)/forward.y;
    if(t<=0||t>=bestT||start.distanceTo(center)>6||new Vector3().subVectors(center,start).dot(flat)<=.1)continue;
    const hit=eye.clone().addScaledVector(forward,t);
    if(Math.hypot(hit.x-center.x,hit.z-center.z)>.42)continue;
    best=center;bestT=t;
  }
  if(best){
    const distance=Math.hypot(best.x-start.x,best.z-start.z);
    const time=clamp(distance/speed,.20,1.35);
    velocity.copy(best).sub(start).multiplyScalar(1/time);
    velocity.y+=.5*THROW_GRAVITY*time;
  }
  return {start,velocity,bin:best};
}

export function reboundFromLid(position,previous,velocity,top){
  position.set(previous.x,top+.018,previous.z);
  velocity.x*=.64;
  velocity.z*=.64;
  velocity.y=clamp(-velocity.y*.24,.18,.82);
}
