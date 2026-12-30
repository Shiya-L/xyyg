// Area helpers that prefer real geometry over navigation indices.
// Use these instead of hard-coding nearestPlace() results.

import {seatRoomAt} from './seating.js';

/** True when the walker is inside a registered classroom seat room. */
export function isIndoor(seatRooms, x, z) {
  return !!seatRoomAt(seatRooms, x, z);
}

/** True when the walker is on a broad open surface (plaza / wide path). */
export function isOpenArea(x, z) {
  // Plaza core
  if (Math.abs(x) < 42 && z > -174 && z < -68) return true;
  // Main north-south roads
  if (Math.abs(x) < 6 && z > -250 && z < -20) return true;
  return false;
}
