// Shared rules, 40x64 pitch grid, Go-style enclosure flood-fill, and RLE codec
// for Playground Territory Duel ("操场围地博弈 · 断链反杀"). Used by server.mjs and client.

export const TERR_GRID = Object.freeze({
  cols: 40,
  rows: 64,
  total: 40 * 64,
  cellSize: 1.5,
  cx: -206.8, // Soccer grass center X = athletics.x (-204.7) - 2.1
  cz: -94.0,  // Soccer grass center Z = athletics.z (-98.0) + 4.0
  width: 60,  // 40 * 1.5m (fits cleanly inside 67m soccer grass)
  depth: 96,  // 64 * 1.5m (fits cleanly inside 114m soccer grass)
  x0: -236.8, // cx - width/2
  z0: -142.0, // cz - depth/2
});

export const TERR_DEFAULTS = Object.freeze({
  durationSec: 180,
  allowedDurations: Object.freeze([120, 180, 300]),
  teamMode: 'auto', // 'auto' | 'teams' | 'ffa'
  allowedTeamModes: Object.freeze(['auto', 'teams', 'ffa']),
  winPct: 65,
  respawnSec: 4,
  baseHalf: 2, // 5x5 = 25 starting tiles per base
  fallbackHalf: 1, // 3x3 = 9 tiles emergency respawn enclave if wiped out
  goldenCount: 3,
  goldenBonus: 40, // Equivalent to +40 bonus territory points per held golden node
  goldenFirstSec: 15,
  goldenRotateSec: 45,
  cutBoostMs: 1500,
});

// Refined low-saturation campus palettes (indices 1..8 match faction IDs)
export const TERR_FACTIONS = Object.freeze([
  null,
  { id: 1, name: '红队', short: '红', fill: '#d95b4c', trail: '#ff8a7c', rgb: [217, 91, 76], trailRgb: [255, 138, 124] },
  { id: 2, name: '蓝队', short: '蓝', fill: '#2c9b8f', trail: '#5ce8d8', rgb: [44, 155, 143], trailRgb: [92, 232, 216] },
  { id: 3, name: '金队', short: '金', fill: '#dfa23b', trail: '#ffd46e', rgb: [223, 162, 59], trailRgb: [255, 212, 110] },
  { id: 4, name: '紫队', short: '紫', fill: '#8d6cc8', trail: '#c4a6ff', rgb: [141, 108, 200], trailRgb: [196, 166, 255] },
  { id: 5, name: '绿队', short: '绿', fill: '#5aa469', trail: '#8be89f', rgb: [90, 164, 105], trailRgb: [139, 232, 159] },
  { id: 6, name: '橙队', short: '橙', fill: '#e07b42', trail: '#ffad78', rgb: [224, 123, 66], trailRgb: [255, 173, 120] },
  { id: 7, name: '青队', short: '青', fill: '#4a89dc', trail: '#85beff', rgb: [74, 137, 220], trailRgb: [133, 190, 255] },
  { id: 8, name: '粉队', short: '粉', fill: '#d96b94', trail: '#ffa3c5', rgb: [217, 107, 148], trailRgb: [255, 163, 197] },
]);

export function normalizeTerritoryOptions(raw = {}) {
  const durationSec = TERR_DEFAULTS.allowedDurations.includes(Number(raw?.durationSec))
    ? Number(raw.durationSec)
    : TERR_DEFAULTS.durationSec;
  const teamMode = TERR_DEFAULTS.allowedTeamModes.includes(raw?.teamMode)
    ? raw.teamMode
    : TERR_DEFAULTS.teamMode;
  return { durationSec, teamMode };
}

export function cellIndex(col, row) {
  return row * TERR_GRID.cols + col;
}

export function indexToColRow(idx) {
  const col = idx % TERR_GRID.cols;
  const row = (idx - col) / TERR_GRID.cols;
  return [col, row];
}

export function worldToCell(x, z) {
  const rawCol = Math.floor((x - TERR_GRID.x0) / TERR_GRID.cellSize);
  const rawRow = Math.floor((z - TERR_GRID.z0) / TERR_GRID.cellSize);
  const inside = rawCol >= 0 && rawCol < TERR_GRID.cols && rawRow >= 0 && rawRow < TERR_GRID.rows;
  const col = Math.max(0, Math.min(TERR_GRID.cols - 1, rawCol));
  const row = Math.max(0, Math.min(TERR_GRID.rows - 1, rawRow));
  return { col, row, idx: row * TERR_GRID.cols + col, inside };
}

export function cellToWorld(col, row) {
  return {
    x: TERR_GRID.x0 + (col + 0.5) * TERR_GRID.cellSize,
    z: TERR_GRID.z0 + (row + 0.5) * TERR_GRID.cellSize,
  };
}

export function clampToArena(x, z, margin = 0.65) {
  const minX = TERR_GRID.x0 + margin;
  const maxX = TERR_GRID.x0 + TERR_GRID.width - margin;
  const minZ = TERR_GRID.z0 + margin;
  const maxZ = TERR_GRID.z0 + TERR_GRID.depth - margin;
  return [
    Math.max(minX, Math.min(maxX, x)),
    Math.max(minZ, Math.min(maxZ, z)),
  ];
}

// 4-connected step rasterizer from (c0, r0) to (c1, r1), excluding start cell.
// Ensures fast sprinting or 15Hz sync never skips diagonally over a 1-cell enemy trail.
export function rasterizeStep(c0, r0, c1, r1) {
  const out = [];
  let c = c0, r = r0;
  const dc = Math.abs(c1 - c0), dr = Math.abs(r1 - r0);
  const sc = c0 < c1 ? 1 : -1, sr = r0 < r1 ? 1 : -1;
  let err = dc - dr;
  let guard = 0;
  while ((c !== c1 || r !== r1) && guard++ < 64) {
    const e2 = err * 2;
    if (e2 > -dr && e2 < dc) {
      // Diagonal step: break into two orthogonal 4-connected steps so trails cannot be tunnelled through
      err -= dr;
      c += sc;
      out.push([c, r]);
      err += dc;
      r += sr;
      out.push([c, r]);
    } else if (e2 > -dr) {
      err -= dr;
      c += sc;
      out.push([c, r]);
    } else {
      err += dc;
      r += sr;
      out.push([c, r]);
    }
  }
  return out;
}

// Symmetric spawn anchors in grid coordinates for 2..8 bases
export function spawnAnchors(count, isTeams) {
  if (isTeams) {
    return [
      [20, 8],  // North base (Red)
      [20, 55], // South base (Blue)
    ];
  }
  const presets = {
    2: [[20, 9], [20, 54]],
    3: [[20, 9], [9, 51], [30, 51]],
    4: [[9, 10], [30, 10], [9, 53], [30, 53]],
    5: [[20, 8], [8, 24], [31, 24], [11, 53], [28, 53]],
    6: [[10, 9], [29, 9], [7, 32], [32, 32], [10, 54], [29, 54]],
    7: [[20, 7], [8, 19], [31, 19], [7, 39], [32, 39], [12, 55], [27, 55]],
    8: [[10, 8], [29, 8], [6, 24], [33, 24], [6, 40], [33, 40], [10, 55], [29, 55]],
  };
  return presets[Math.max(2, Math.min(8, count))] || presets[2];
}

// Stamp a square base of radius `half` onto ownerGrid for `factionId`
export function stampBase(ownerGrid, col, row, half, factionId) {
  const { cols, rows } = TERR_GRID;
  for (let dr = -half; dr <= half; dr++) {
    const r = row + dr;
    if (r < 0 || r >= rows) continue;
    for (let dc = -half; dc <= half; dc++) {
      const c = col + dc;
      if (c < 0 || c >= cols) continue;
      ownerGrid[r * cols + c] = factionId;
    }
  }
}

// True Go-style enclosure capture:
// 1. Commits all `trailCells` to `factionId`.
// 2. Flood-fills from all 4 outer board edges through cells NOT owned by `factionId`.
// 3. Any cell not reached by the exterior flood-fill (whether empty OR an enclosed enemy island
//    with zero liberty to the edge) is captured by `factionId`!
export function resolveEnclosure(ownerGrid, factionId, trailCells) {
  const { cols, rows, total } = TERR_GRID;
  let trailGained = 0;
  let trailStole = 0;
  const changed = [];
  for (const idx of trailCells) {
    const prev = ownerGrid[idx];
    if (prev !== factionId) {
      ownerGrid[idx] = factionId;
      changed.push(idx);
      trailGained++;
      if (prev !== 0) trailStole++;
    }
  }

  // BFS from board perimeter through non-factionId cells
  const outside = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0, tail = 0;
  const enqueue = idx => {
    if (outside[idx] || ownerGrid[idx] === factionId) return;
    outside[idx] = 1;
    queue[tail++] = idx;
  };
  for (let c = 0; c < cols; c++) {
    enqueue(c);
    enqueue((rows - 1) * cols + c);
  }
  for (let r = 1; r < rows - 1; r++) {
    enqueue(r * cols);
    enqueue(r * cols + (cols - 1));
  }
  while (head < tail) {
    const idx = queue[head++];
    const c = idx % cols;
    const r = (idx - c) / cols;
    if (c > 0) enqueue(idx - 1);
    if (c < cols - 1) enqueue(idx + 1);
    if (r > 0) enqueue(idx - cols);
    if (r < rows - 1) enqueue(idx + cols);
  }

  let emptyFilled = 0;
  let islandsCaptured = 0;
  for (let i = 0; i < total; i++) {
    if (!outside[i] && ownerGrid[i] !== factionId) {
      const prev = ownerGrid[i];
      ownerGrid[i] = factionId;
      changed.push(i);
      if (prev === 0) emptyFilled++;
      else islandsCaptured++;
    }
  }

  return {
    gained: trailGained + emptyFilled + islandsCaptured,
    trailGained,
    emptyFilled,
    islandsCaptured,
    trailStole,
    changed,
  };
}

// Pick 3 golden nodes in North Penalty, Center Circle, and South Penalty zones
export function pickGoldenNodes(randFn = Math.random, avoidSet = null) {
  const bands = [
    { cMin: 8, cMax: 31, rMin: 11, rMax: 20 },  // North penalty zone
    { cMin: 10, cMax: 29, rMin: 27, rMax: 36 }, // Center circle zone
    { cMin: 8, cMax: 31, rMin: 43, rMax: 52 },  // South penalty zone
  ];
  const nodes = [];
  for (const b of bands) {
    let picked = cellIndex(Math.floor((b.cMin + b.cMax) / 2), Math.floor((b.rMin + b.rMax) / 2));
    for (let attempt = 0; attempt < 24; attempt++) {
      const c = b.cMin + Math.floor(randFn() * (b.cMax - b.cMin + 1));
      const r = b.rMin + Math.floor(randFn() * (b.rMax - b.rMin + 1));
      const idx = cellIndex(c, r);
      if (avoidSet?.has(idx)) continue;
      picked = idx;
      break;
    }
    nodes.push(picked);
  }
  return nodes;
}

// Compute live faction scores (owned tiles + golden node bonuses)
export function computeScores(ownerGrid, goldenNodes, factionIds) {
  const tiles = new Map();
  const golden = new Map();
  for (const id of factionIds) {
    tiles.set(id, 0);
    golden.set(id, 0);
  }
  for (let i = 0; i < ownerGrid.length; i++) {
    const f = ownerGrid[i];
    if (f && tiles.has(f)) tiles.set(f, tiles.get(f) + 1);
  }
  for (const idx of goldenNodes) {
    const f = ownerGrid[idx];
    if (f && golden.has(f)) golden.set(f, golden.get(f) + 1);
  }
  const out = [];
  for (const id of factionIds) {
    const t = tiles.get(id) || 0;
    const g = golden.get(id) || 0;
    const score = t + g * TERR_DEFAULTS.goldenBonus;
    const pct = Number(((t / TERR_GRID.total) * 100).toFixed(1));
    out.push({ faction: id, tiles: t, golden: g, score, pct });
  }
  out.sort((a, b) => b.score - a.score || b.tiles - a.tiles || a.faction - b.faction);
  return out;
}

// Compact RLE encoder/decoder for Uint8Array(2560) grids -> base64 string (~100-350 bytes)
export function encodeGrid(u8) {
  const bytes = [];
  let i = 0;
  const n = u8.length;
  while (i < n) {
    const val = u8[i];
    let run = 1;
    while (i + run < n && u8[i + run] === val && run < 255) run++;
    bytes.push(run, val);
    i += run;
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let bin = '';
  for (let k = 0; k < bytes.length; k++) bin += String.fromCharCode(bytes[k]);
  return btoa(bin);
}

export function decodeGrid(str, target = new Uint8Array(TERR_GRID.total)) {
  if (!str) { target.fill(0); return target; }
  let raw;
  if (typeof Buffer !== 'undefined') {
    raw = Buffer.from(str, 'base64');
  } else {
    const bin = atob(str);
    raw = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) raw[k] = bin.charCodeAt(k);
  }
  let pos = 0;
  for (let i = 0; i + 1 < raw.length && pos < target.length; i += 2) {
    const run = raw[i], val = raw[i + 1];
    const end = Math.min(target.length, pos + run);
    target.fill(val, pos, end);
    pos = end;
  }
  if (pos < target.length) target.fill(0, pos);
  return target;
}
