// Tiny vector pool to reduce per-frame allocations in hot paths.
// Call release() at the end of the frame if you want to reuse.

import {Vector3} from 'three';

const pool = [];
let used = 0;

export function getVec() {
  if (used < pool.length) return pool[used++];
  const v = new Vector3();
  pool.push(v);
  used++;
  return v;
}

export function releaseVecs() {
  used = 0;
}

/** Convenience: get a vector already set to x,y,z. */
export function vec(x = 0, y = 0, z = 0) {
  return getVec().set(x, y, z);
}
