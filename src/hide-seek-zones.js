// Shared campus zones & rule constants for Hide-and-Seek (used by both server.mjs and client).
export const HIDE_ZONES = Object.freeze([
  { id: 'sports', name: '田径场与北篮球场', x: -219, z: -145, w: 118, d: 235 },
  { id: 'red', name: '红楼庭院与示意教室', x: -106, z: -53, w: 108, d: 146 },
  { id: 'westNorth', name: '图书馆与科技实验楼', x: -106, z: -197, w: 108, d: 142 },
  { id: 'axis', name: '中心广场、正门与行政楼', x: 0, z: -124, w: 104, d: 288 },
  { id: 'teach', name: '东教学楼群与高三(19)班', x: 112, z: -124, w: 120, d: 288 },
  { id: 'east', name: '餐厅与东侧生活区', x: 239, z: -124, w: 134, d: 288 },
]);

export const HIDE_DEFAULTS = Object.freeze({
  hideSec: 35,
  seekSec: 300,
  caughtMode: 'infect', // 'infect' | 'spectate'
  allowedSeekSec: [180, 300, 420],
  tagReachClient: 3.5,
  tagReachServer: 4.5,
  regularClueSec: 25,
  midClueSec: 18,
  finalClueSec: 12,
  midThresholdSec: 120,
  finalThresholdSec: 60,
  stillLimitSec: 45,
  whistleCooldownMs: 8000,
  tauntSurviveMs: 20000,
});

export function zoneAt(x, z) {
  for (const zDef of HIDE_ZONES) {
    if (Math.abs(x - zDef.x) <= zDef.w / 2 && Math.abs(z - zDef.z) <= zDef.d / 2) return zDef;
  }
  let best = HIDE_ZONES[3];
  let bestDist = Infinity;
  for (const zDef of HIDE_ZONES) {
    const d = Math.hypot(x - zDef.x, z - zDef.z);
    if (d < bestDist) { bestDist = d; best = zDef; }
  }
  return best;
}

export function normalizeHideOptions(raw = {}) {
  const seekSec = HIDE_DEFAULTS.allowedSeekSec.includes(Number(raw?.seekSec))
    ? Number(raw.seekSec)
    : HIDE_DEFAULTS.seekSec;
  const caughtMode = raw?.caughtMode === 'spectate' ? 'spectate' : 'infect';
  return { seekSec, caughtMode };
}
