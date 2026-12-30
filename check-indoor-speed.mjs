import assert from 'node:assert/strict';
import {Scene} from 'three';
import {campus} from './src/campus.js';
import {seatRoomAt} from './src/seating.js';

// Smoke-test indoor detection used for movement speed.
// Classrooms should report a room; corridors and plazas between buildings should not.
globalThis.window={matchMedia:()=>({matches:false})};
globalThis.document={createElement:()=>({getContext:()=>({measureText:()=>({width:0})})})};
const scene=new Scene();
const world=campus(scene);

// Known classroom area (high-school class 19 approximate)
const indoor=seatRoomAt(world.seatRooms,77,-99);
assert.ok(indoor,'class 19 area should be detected as indoor');

// Passage between buildings 1 and 2 (approximate mid-point from navigation bounds)
const corridor=seatRoomAt(world.seatRooms,100,-70);
assert.equal(corridor,undefined,'corridor between buildings should not be treated as indoor');

// Open plaza
const plaza=seatRoomAt(world.seatRooms,0,-100);
assert.equal(plaza,undefined,'central plaza should not be treated as indoor');

console.log('Indoor detection: classrooms slow, corridors and plazas stay full speed.');
