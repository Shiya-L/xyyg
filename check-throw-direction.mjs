import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {campusTossPose,reboundFromLid,THROW_GRAVITY} from './src/throw-direction.js';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,[a,b]);
for(let yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5,-.68,1.22])for(let pitch of [-.64,0,.60])for(let power of [0,.45,1]){
 const out=campusTossPose({x:6,z:11,yaw,pitch},4,power);
 const f=new Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
 assert.ok(out.velocity.dot(f)>0);
 close(out.velocity.x*f.z-out.velocity.z*f.x,0);
 assert.ok(out.start.clone().sub(new Vector3(6,5.37,11)).dot(f)>.35);
 assert.equal(out.bin,null);
}
const w={x:0,z:0,yaw:0,pitch:Math.atan2(-.60,3)};
const front=new Vector3(0,.97,-3),behind=new Vector3(0,.97,3),side=new Vector3(-1.4,.97,-3);
const aim=campusTossPose(w,0,.52,[behind,side,front]);
assert.equal(aim.bin,front);
const time=(front.z-aim.start.z)/aim.velocity.z;
const impact=aim.start.clone().addScaledVector(aim.velocity,time);impact.y-=.5*THROW_GRAVITY*time*time;
assert.ok(impact.distanceTo(front)<1e-7);
assert.equal(campusTossPose(w,0,.52,[behind,side]).bin,null);
const prev=new Vector3(2,1.02,3),p=prev.clone(),v=new Vector3(-3,-2,-1);
reboundFromLid(p,prev,v,.94);
close(p.x,2);close(p.z,3);assert.ok(v.x<0&&v.z<0&&v.y>0);
console.log('54 avatar-facing trajectories, open bin geometry and no sideways lid jump verified.');
