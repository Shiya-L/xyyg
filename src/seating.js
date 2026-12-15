import {Ray,Vector3} from 'three';

export const SEATED_HIP=.56, SEATED_EYE=.81;
export function seatRoomAt(rooms,x,z){
  return rooms.find(r=>x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1);
}
export function createSeatPicker(rooms,reach=2.7){
  const origin=new Vector3(),dir=new Vector3(),point=new Vector3();
  const ray=new Ray(origin,dir);
  return function seatAt({x,z,yaw,pitch},eyeY){
    const room=seatRoomAt(rooms,x,z);if(!room)return null;
    origin.set(x,eyeY,z);
    const flat=Math.cos(pitch);
    dir.set(-Math.sin(yaw)*flat,Math.sin(pitch),-Math.cos(yaw)*flat);
    let best=null,nearest=reach*reach;
    for(const seat of room.seats){
      if(Math.abs(x-seat.x)>reach||Math.abs(z-seat.z)>reach)continue;
      if(!ray.intersectBox(seat.hit,point))continue;
      const distance=origin.distanceToSquared(point);
      if(distance<nearest){nearest=distance;best=seat}
    }
    if(!best)return null;
    for(const box of room.occluders){
      if(ray.intersectBox(box,point)&&origin.distanceToSquared(point)+.0001<nearest)return null;
    }
    return best;
  };
}
