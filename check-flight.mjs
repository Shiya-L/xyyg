import assert from 'node:assert/strict';
import {mainRoofHeight as roof} from './src/main-roof.js';
import {creativeFlightPose as pose} from './src/walker.js';
assert.equal(roof(0,-183),null);
assert.equal(roof(38,-202),23.56);
assert.ok(roof(0,-198.3)>29.8&&roof(0,-198.3)<30.1);
assert.ok(roof(4,-198.3)<roof(0,-198.3));
for(let z=-184;z>=-218;z-=.05){
  assert.ok((roof(0,z)??0)+.28<31,'crossing the dome at 31 m must be unobstructed');
}
assert.ok((roof(0,-198.3)??0)+.28>28,'the solid dome still blocks at 28 m');
assert.notDeepEqual(pose(0,1),pose(Math.PI/2,1));
assert.notDeepEqual(pose(0,0),pose(0,1));
console.log('Main roof: clear at 31 m, dome solid at 28 m; creative-flight pose changes with movement.');
