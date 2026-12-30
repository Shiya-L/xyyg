// Flight floor and altitude helpers.
// Keeps roof / obstacle height checks separate from the main loop.

import {mainRoofHeight, redRoofHeight} from './main-roof.js';
import {marketRoofAt} from './indoor-market.js';
import {displayCeiling} from './site-plan.js';

/**
 * Minimum safe flight altitude at a given position.
 * Returns Infinity outside the campus bounds.
 */
export function flightFloor(x, z, world, models, northWall) {
  if (x < -273 || x > 301 || z < northWall + 3 || z > 19) return Infinity;

  const roof = mainRoofHeight(x, z, !!models.main)
    ?? (models.teaching ? redRoofHeight(x, z) : null);
  if (roof !== null) return roof + 0.28;

  const groundRoof = world.plans.some(p =>
    ['building', 'red'].includes(p.kind) &&
    Math.abs(x - p.x) < p.w / 2 + 0.45 &&
    Math.abs(z - p.z) < p.d / 2 + 0.45
  );
  if (groundRoof) return 33;

  const market = marketRoofAt(x, z);
  if (market) return market + 0.20;

  return Math.max(displayCeiling(x, z), world.obstacleHeight(x, z));
}

/**
 * Can the player take off here?
 */
export function canTakeOff(x, z, world, models, northWall) {
  return flightFloor(x, z, world, models, northWall) <= 0;
}
