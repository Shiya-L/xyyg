import assert from 'node:assert/strict';
import {entryVideoFit,entryVideoVolume} from './src/entry-screen-video.js';
const aspect=16/9;
assert.deepEqual(entryVideoFit(aspect,1920,1080),[1,1]);
assert.deepEqual(entryVideoFit(aspect,1080,1920),[(9/16)/aspect,1]);
assert.deepEqual(entryVideoFit(aspect,2560,1080),[1,.75]);
let previous=entryVideoVolume(0);
assert.equal(previous,.38);
for(let m=0;m<=27;m++){const val=entryVideoVolume(m);assert.ok(Number.isFinite(val)&&val>=0&&val<=previous);previous=val;}
assert.equal(entryVideoVolume(25),0);
assert.equal(entryVideoVolume(NaN),0);
console.log('Original-aspect wide/portrait/16:9 and distance attenuation verified.');
