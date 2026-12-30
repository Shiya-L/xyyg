// Movement helpers extracted from main.js.
// Keeps collision stepping, indoor speed, and flight altitude separate from UI.

import {seatRoomAt} from './seating.js';

/**
 * Step a walker along a direction, resolving collisions axis by axis.
 * @param {object} walker - {x, z, yaw}
 * @param {number} sx - local strafe
 * @param {number} sz - local forward
 * @param {function} clear - (x, z) => boolean
 * @param {function} onMove - optional callback after successful step
 */
export function stepWalker(walker, sx, sz, clear, onMove) {
  const px = walker.x, pz = walker.z;
  const speed = Math.hypot(sx, sz);
  const n = Math.max(1, Math.ceil(speed / 0.18));
  const c = Math.cos(walker.yaw), s = Math.sin(walker.yaw);
  const dx = (sx * c + sz * s) / n;
  const dz = (sz * c - sx * s) / n;
  for (let step = 0; step < n; step++) {
    if (clear(walker.x + dx, walker.z)) walker.x += dx;
    if (clear(walker.x, walker.z + dz)) walker.z += dz;
  }
  const actual = Math.hypot(walker.x - px, walker.z - pz);
  if (onMove && actual > 0.001) onMove(actual);
  return actual;
}

/**
 * Ground movement pace.
 * Classrooms (seat rooms) slow down; corridors and plazas stay full speed.
 */
export function groundPace(seatRooms, x, z, base = 5) {
  return seatRoomAt(seatRooms, x, z) ? base * 0.5 : base;
}

/**
 * Apply keyboard/stick input to ground or flight movement.
 * Returns the speed multiplier used (for animation).
 */
export function applyInput(walker, input, dt, opts) {
  const {shift, freeFly, landing, seatRooms, clear, flightAlt, flightFloor} = opts;
  const {x, z} = input;
  if (!x && !z) return 0;

  const sprint = shift ? 2.35 : 1;
  const speed = dt * sprint / Math.max(1, Math.hypot(x, z));

  if (freeFly) {
    const pace = dt * 28 / Math.max(1, Math.hypot(x, z));
    stepWalker(walker, x * pace, z * pace, (px, pz) => flightAlt >= flightFloor(px, pz));
    return sprint;
  }

  if (!landing) {
    const pace = groundPace(seatRooms, walker.x, walker.z);
    stepWalker(walker, x * speed * pace, z * speed * pace, clear);
    return sprint;
  }
  return 0;
}
