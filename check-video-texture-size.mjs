import assert from 'node:assert/strict';
import {entryVideoTextureSize as resize,entryVideoFit} from './src/entry-screen-video.js';
for(const [source, expected] of [[[3840,2160],[1920,1080]],[[2560,1440],[1920,1080]],[[2160,3840],[1080,1920]],[[7680,4320],[1920,1080]],[[1280,720],[1280,720]],[[3840,2160,1024],[1024,576]],[[1920,1920],[1440,1440]],[[NaN,1080],[0,0]]]) assert.deepEqual(resize(...source),expected);
assert.deepEqual(entryVideoFit(16/9,2160,3840),[(9/16)/(16/9),1]);
console.log('Video texture cap: portrait, landscape, 4K, 8K, lower GPU cap and original aspect checks passed.');
