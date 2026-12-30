import assert from 'node:assert/strict';
import {Scene} from 'three';
import {campus} from './src/campus.js';
import {isIndoor, isOpenArea} from './src/areas.js';

globalThis.window = {matchMedia: () => ({matches: false})};
globalThis.document = {createElement: () => ({getContext: () => ({measureText: () => ({width: 0})})})};

const scene = new Scene();
const world = campus(scene);

assert.ok(isIndoor(world.seatRooms, 77, -99), 'class 19 indoor');
assert.ok(!isIndoor(world.seatRooms, 100, -70), 'corridor not indoor');
assert.ok(isOpenArea(0, -120), 'plaza open');
assert.ok(!isOpenArea(200, -200), 'far corner not open');

console.log('Area helpers: indoor and open area checks passed.');
