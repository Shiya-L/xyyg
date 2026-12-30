import assert from 'node:assert/strict';
import {Scene} from 'three';
import {campus} from './src/campus.js';
import {seatRoomAt} from './src/seating.js';
import {groundPace} from './src/movement.js';

globalThis.window = {matchMedia: () => ({matches: false})};
globalThis.document = {createElement: () => ({getContext: () => ({measureText: () => ({width: 0})})})};

const scene = new Scene();
const world = campus(scene);

// Classroom should be slow
const indoor = seatRoomAt(world.seatRooms, 77, -99);
assert.ok(indoor, 'class 19 should be indoor');
assert.equal(groundPace(world.seatRooms, 77, -99), 2.5, 'indoor pace should be half');

// Corridor between buildings should be full speed
assert.equal(seatRoomAt(world.seatRooms, 100, -70), undefined, 'corridor should not be indoor');
assert.equal(groundPace(world.seatRooms, 100, -70), 5, 'corridor pace should be full');

// Plaza full speed
assert.equal(groundPace(world.seatRooms, 0, -100), 5, 'plaza pace should be full');

console.log('Movement pace: indoor half, corridor and plaza full.');
