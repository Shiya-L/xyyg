import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import sharp from 'sharp';
import {Scene} from 'three';
import {northWall, halls, entryDisplay, entryRear, entryPlanting, entryGreenHedges} from '../src/site-plan.js';
import {athletics, eastFence, besideAthletics} from '../src/field-access.js';
import {mapFrame} from '../src/navigation.js';
import {seed} from '../src/pavement.js';

const BAKE_VERSION = 'v5-merged-cb95d7c';
const CACHE_DIR = resolve('.cache/build/textures');

function shortHash(buf) {
  return createHash('sha256').update(buf).digest('hex').slice(0, 10);
}

async function fileIfExists(path) {
  try {
    return await readFile(path);
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
}

// Lightweight RGBA pixel rasterizer matching Canvas2D compositing semantics
function createBuffer(w, h, bg = [0, 0, 0, 0]) {
  const data = new Uint8ClampedArray(w * h * 4);
  if (bg[0] || bg[1] || bg[2] || bg[3]) {
    for (let i = 0; i < data.length; i += 4) {
      data[i] = bg[0];
      data[i + 1] = bg[1];
      data[i + 2] = bg[2];
      data[i + 3] = bg[3];
    }
  }
  return {w, h, data};
}

function blendPixel(buf, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= buf.w || y >= buf.h || a <= 0) return;
  const idx = (y * buf.w + x) * 4;
  if (a >= 0.999) {
    buf.data[idx] = r;
    buf.data[idx + 1] = g;
    buf.data[idx + 2] = b;
    buf.data[idx + 3] = 255;
    return;
  }
  const dstA = buf.data[idx + 3] / 255;
  const outA = a + dstA * (1 - a);
  if (outA <= 0) return;
  buf.data[idx] = (r * a + buf.data[idx] * dstA * (1 - a)) / outA;
  buf.data[idx + 1] = (g * a + buf.data[idx + 1] * dstA * (1 - a)) / outA;
  buf.data[idx + 2] = (b * a + buf.data[idx + 2] * dstA * (1 - a)) / outA;
  buf.data[idx + 3] = outA * 255;
}

function fillRect(buf, x0, y0, rw, rh, r, g, b, a = 1) {
  const ix0 = Math.max(0, Math.floor(x0));
  const iy0 = Math.max(0, Math.floor(y0));
  const ix1 = Math.min(buf.w, Math.ceil(x0 + rw));
  const iy1 = Math.min(buf.h, Math.ceil(y0 + rh));
  for (let y = iy0; y < iy1; y++) {
    for (let x = ix0; x < ix1; x++) {
      blendPixel(buf, x, y, r, g, b, a);
    }
  }
}

function fillRadialSpot(buf, cx, cy, rx, ry, r, g, b, stops) {
  const ix0 = Math.max(0, Math.floor(cx - rx));
  const iy0 = Math.max(0, Math.floor(cy - ry));
  const ix1 = Math.min(buf.w - 1, Math.ceil(cx + rx));
  const iy1 = Math.min(buf.h - 1, Math.ceil(cy + ry));
  const invRx = rx > 0 ? 1 / rx : 0;
  const invRy = ry > 0 ? 1 / ry : 0;
  for (let y = iy0; y <= iy1; y++) {
    const dy = (y + 0.5 - cy) * invRy;
    const dy2 = dy * dy;
    if (dy2 >= 1) continue;
    for (let x = ix0; x <= ix1; x++) {
      const dx = (x + 0.5 - cx) * invRx;
      const dist = Math.sqrt(dx * dx + dy2);
      if (dist >= 1) continue;
      let alpha = 0;
      for (let i = 0; i < stops.length - 1; i++) {
        const [t0, a0] = stops[i], [t1, a1] = stops[i + 1];
        if (dist >= t0 && dist <= t1) {
          const u = (dist - t0) / Math.max(1e-6, t1 - t0);
          alpha = a0 + (a1 - a0) * u;
          break;
        }
      }
      if (alpha > 0.001) blendPixel(buf, x, y, r, g, b, alpha);
    }
  }
}

function drawLine(buf, x0, y0, x1, y1, width, r, g, b, a) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
  const rad = Math.max(0.5, width * 0.5);
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t;
    fillRect(buf, px - rad, py - rad, rad * 2, rad * 2, r, g, b, a);
  }
}

function pointInPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

// 1. pavement.js stoneField() — 256x256 compact WebP wear noise map
async function bakeStoneField() {
  const w = 256, h = 256;
  const d = new Uint8ClampedArray(w * h * 4);
  const r = seed(86214);
  for (let i = 0; i < d.length; i += 4) {
    d[i] = 40 + 175 * r();
    d[i + 1] = d[i + 2] = 128;
    d[i + 3] = 255;
  }
  const field = (n, channel, gain) => {
    const lattice = Float32Array.from({length: n * n}, () => r() - 0.5);
    for (let y = 0; y < h; y++) {
      const v = (y * n) / h, b = v | 0, lo = b * n, hi = ((b + 1) % n) * n, t = v - b, vy = t * t * (3 - 2 * t);
      for (let x = 0; x < w; x++) {
        const u = (x * n) / w, a = u | 0, z = (a + 1) % n, s = u - a, sx = s * s * (3 - 2 * s);
        const l = lattice[lo + a] * (1 - sx) + lattice[lo + z] * sx;
        const q = lattice[hi + a] * (1 - sx) + lattice[hi + z] * sx;
        d[4 * (x + y * w) + channel] += gain * (l + (q - l) * vy);
      }
    }
  };
  field(97, 1, 113);
  field(237, 1, 105);
  field(8, 2, 112);
  field(21, 2, 73);
  field(42, 2, 45);
  field(78, 2, 25);
  return sharp(Buffer.from(d.buffer), {raw: {width: w, height: h, channels: 4}})
    .webp({quality: 80, effort: 6})
    .toBuffer();
}

// 2. garden.js leafMap() — exact 128x128 dappled foliage map (lossless WebP)
async function bakeLeafMap() {
  let s = Math.imul(Math.round(7 * 100), 73856093) ^ Math.imul(Math.round(19 * 100), 19349663);
  const rand = () => {
    s = (s + 0x6d2b79f5) | 0;
    let a = Math.imul(s ^ (s >>> 15), s | 1);
    a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  };
  const n = 128;
  const tone = new Float32Array(n * n).fill(0.82);
  for (let cells = 4; cells <= n; cells *= 2) {
    const values = Float32Array.from({length: cells * cells}, () => rand() - 0.5);
    const value = (i, j) => values[(j % cells) * cells + (i % cells)];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const u = (i * cells) / n, v = (j * cells) / n, a = Math.floor(u), b = Math.floor(v);
      const left = value(a, b) + (value(a, b + 1) - value(a, b)) * (v - b);
      const right = value(a + 1, b) + (value(a + 1, b + 1) - value(a + 1, b)) * (v - b);
      tone[j * n + i] += (left + (right - left) * (u - a)) * 0.2;
    }
  }
  for (let i = 0; i < 1600; i++) {
    const x = (rand() * n) | 0, y = (rand() * n) | 0, sign = rand() < 0.5 ? 1 : -1;
    const light = 0.08 + rand() * 0.18;
    for (let j = -1; j <= 1; j++) {
      const row = y + Math.round(j * sign * 0.75), col = (x + n + j) % n;
      tone[((row + n) % n) * n + col] += light;
      tone[((row + n + 1) % n) * n + col] -= 0.7 * light;
    }
  }
  const rgba = new Uint8ClampedArray(n * n * 4);
  tone.forEach((v, i) => {
    rgba[i * 4] = 255 * (v * 1.18 - 0.14);
    rgba[i * 4 + 1] = 255 * v;
    rgba[i * 4 + 2] = 255 * (v * 0.78 + 0.16);
    rgba[i * 4 + 3] = 255;
  });
  return sharp(Buffer.from(rgba.buffer), {raw: {width: n, height: n, channels: 4}})
    .webp({quality: 86, effort: 6})
    .toBuffer();
}

// 3. campus.js groundMaterial() x4 — exact PRNG sequence from kit.js initial state 1907
async function bakeGroundTextures() {
  let state = 1907;
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  async function bakeOne(lines = 0, grass = false) {
    const w = 512, h = 512;
    const buf = createBuffer(w, h, [0xf5, 0xf3, 0xef, 255]);
    if (lines) {
      const unit = w / lines;
      for (let i = 0; i < lines; i++) for (let j = 0; j < lines; j++) {
        const shade = 210 + rand() * 32;
        fillRect(buf, i * unit, j * unit, unit, unit, shade, shade, shade, 1);
        const x0 = Math.round(i * unit), y0 = Math.round(j * unit);
        const x1 = Math.round((i + 1) * unit), y1 = Math.round((j + 1) * unit);
        fillRect(buf, x0, y0, x1 - x0, 1, 0, 0, 0, 0x28 / 255);
        fillRect(buf, x0, y0, 1, y1 - y0, 0, 0, 0, 0x28 / 255);
      }
    }
    for (let i = 0; i < buf.data.length; i += 4) {
      const d = (rand() - 0.6) * (grass ? 92 : 28);
      for (let j = 0; j < 3; j++) buf.data[i + j] += d;
    }
    if (!lines && !grass) {
      // asphalt() from pavement.js
      const r = seed(8972);
      for (let i = 0; i < 5; i++) {
        let x = 42 + (w - 90) * r(), y = 44 + (h - 90) * r(), a = r() * 6.28;
        const pts = [[x, y]];
        for (let j = 0; j < 34; j++) {
          a += 1.48 * (r() - 0.5);
          x += Math.cos(a) * (1 + r() * 3);
          y += Math.sin(a) * (1 + r() * 3);
          if (x < 15 || y < 15 || x > w - 15 || y > h - 15) break;
          pts.push([x, y]);
          if (r() < 0.11) {
            const bx = x + 8 * Math.cos(a + 1.3), by = y + 7 * Math.sin(a + 1.3);
            drawLine(buf, x, y, bx, by, 2.2, 0x79, 0x6e, 0x64, 0x22 / 255);
            drawLine(buf, x, y, bx, by, 0.7, 0x44, 0x3e, 0x37, 0x31 / 255);
          }
        }
        for (let k = 0; k < pts.length - 1; k++) {
          drawLine(buf, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], 2.2, 0x79, 0x6e, 0x64, 0x22 / 255);
          drawLine(buf, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], 0.7, 0x44, 0x3e, 0x37, 0x31 / 255);
        }
      }
      for (let i = 0; i < 3900; i++) {
        const px = r() * w, py = r() * h, rw = 0.35 + r(), rh = 0.28 + r() * 0.77;
        if (i % 2) fillRect(buf, px, py, rw, rh, 0x65, 0x56, 0x45, 0x56 / 255);
        else fillRect(buf, px, py, rw, rh, 0xff, 0xff, 0xff, 0xe8 / 255);
      }
    }
    if (lines) {
      const step = w / lines, r = seed(lines + 102);
      for (let i = 0; i < lines; i++) for (let j = 0; j < lines; j++) {
        const u = i * step, p = j * step;
        fillRect(buf, u + 0.9, p + 0.93, step - 1.9, 1, 0xfd, 0xfb, 0xf0, 0xa8 / 255);
        fillRect(buf, u + 0.9, p + 0.93, 1, step - 1.93, 0xfd, 0xfb, 0xf0, 0xa8 / 255);
        fillRect(buf, u + step * 0.72 * r(), p - 0.4, 2.3 * r(), 1.1 + r(), 0x63, 0x56, 0x44, 0x27 / 255);
      }
    }
    if (grass) {
      for (let i = 0; i < 6000; i++) {
        const dark = rand() < 0.5;
        const px = rand() * 512, py = rand() * 512;
        if (dark) fillRect(buf, px, py, 2, 7, 0x34, 0x51, 0x32, 0x1a / 255);
        else fillRect(buf, px, py, 2, 7, 0xfc, 0xff, 0xc7, 0x21 / 255);
      }
    }
    return sharp(Buffer.from(buf.data.buffer), {raw: {width: w, height: h, channels: 4}})
      .webp({quality: 78, effort: 6})
      .toBuffer();
  }
  const turf = await bakeOne(0, true);
  const tile = await bakeOne(12, false);
  const brick = await bakeOne(22, false);
  const tar = await bakeOne(0, false);
  return {'ground-turf': turf, 'ground-tile': tile, 'ground-brick': brick, 'ground-tar': tar};
}

// 4. pavement.js insetBrick() — 1536x512 alpha-clipped brick courtyard
async function bakeCourtyardInset() {
  const w = 1536, h = 512;
  const buf = createBuffer(w, h, [0, 0, 0, 0]);
  const poly = [[70, 34], [w - 70, 34], [w - 24, 96], [w - 24, h - 96], [w - 70, h - 34], [70, h - 34], [24, h - 96], [24, 96]];
  for (let y = 34; y < h - 34; y++) {
    for (let x = 24; x < w - 24; x++) {
      if (pointInPoly(x + 0.5, y + 0.5, poly)) {
        const idx = (y * w + x) * 4;
        buf.data[idx] = 0x97;
        buf.data[idx + 1] = 0x6e;
        buf.data[idx + 2] = 0x62;
        buf.data[idx + 3] = 255;
      }
    }
  }
  const r = seed(8319);
  for (let y = 0; y < h; y += 5) {
    for (let x = -10; x < w; x += 10) {
      const d = r() * 24 + 7 * Math.sin(x * 0.017 + y * 0.041) + 4 * r();
      const cr = Math.min(255, Math.round(159 + d));
      const cg = Math.min(255, Math.round(117 + d));
      const cb = Math.min(255, Math.round(98 + d));
      const bx = x + 5 * ((y / 5) % 2);
      const ix0 = Math.max(24, Math.floor(bx));
      const ix1 = Math.min(w - 24, Math.ceil(bx + 9.51));
      const iy0 = Math.max(34, y);
      const iy1 = Math.min(h - 34, Math.ceil(y + 4.58));
      for (let py = iy0; py < iy1; py++) {
        for (let px = ix0; px < ix1; px++) {
          const idx = (py * w + px) * 4;
          if (buf.data[idx + 3] === 255) {
            buf.data[idx] = cr;
            buf.data[idx + 1] = cg;
            buf.data[idx + 2] = cb;
          }
        }
      }
    }
  }
  return sharp(Buffer.from(buf.data.buffer), {raw: {width: w, height: h, channels: 4}})
    .webp({quality: 82, effort: 6})
    .toBuffer();
}

// 5. classroom.js floorTexture() — 1152x1104 for class19 (modeled/legacy) and sample room
function classroomSeats(add, special) {
  if (special) {
    for (let row = 0; row < 7; row++) for (const sign of [-1, 1])
      for (const offset of [0.85, 1.56, 2.94, 3.65]) add(2.62 + row * 1.12, sign * offset, row);
    return;
  }
  for (let row = 0; row < 6; row++)
    for (const group of [-3.83, -1.53, 1.53, 3.83])
      for (const offset of [-0.37, 0.37]) add(2.79 + 1.19 * row, group + offset);
}

async function bakeClassroomFloor(special, modeled) {
  const w = 1152, h = 1104;
  const buf = createBuffer(w, h, [0xa9, 0xa8, 0x9e, 255]);
  const r = seed(1907);
  const tiles = [[0xdc, 0xd8, 0xc9], [0xe3, 0xdd, 0xcd], [0xe2, 0xdc, 0xcf], [0xdf, 0xdb, 0xce]];
  for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) {
    const [cr, cg, cb] = tiles[(r() * 4) | 0];
    fillRect(buf, i * 57.6, j * 57.6, 56.9, 56.9, cr, cg, cb, 1);
  }
  for (let i = 0; i < 25000; i++) {
    const x = r() * w, y = r() * h, rw = 2 * r(), rh = 1.7 * r();
    if (i % 2) fillRect(buf, x, y, rw, rh, 0x63, 0x5f, 0x57, 0x28 / 255);
    else fillRect(buf, x, y, rw, rh, 0xff, 0xff, 0xff, 0x55 / 255);
  }
  // South window daylight shafts (scale 96, translate y +5.75)
  const south = [2.1, 6, 9.9];
  for (const sx of south) for (let i = -1; i <= 1; i++) {
    const a = sx + i * 1.04;
    const poly = [
      [(a - 0.35) * 96, (5.18 + 5.75) * 96],
      [(a + 0.61) * 96, (5.18 + 5.75) * 96],
      [(a + 2.2) * 96, (-0.5 + 5.75) * 96],
      [(a + 1.25) * 96, (-0.5 + 5.75) * 96],
    ];
    const minX = Math.max(0, Math.floor(Math.min(...poly.map(p => p[0]))));
    const maxX = Math.min(w - 1, Math.ceil(Math.max(...poly.map(p => p[0]))));
    const minY = Math.max(0, Math.floor(Math.min(...poly.map(p => p[1]))));
    const maxY = Math.min(h - 1, Math.ceil(Math.max(...poly.map(p => p[1]))));
    for (let py = minY; py <= maxY; py++) {
      // Linear gradient from y=(5.75+5.75)*96 (#fffdeac0) to y=(-1+5.75)*96 (#ffebbc00)
      const my = py / 96 - 5.75;
      const t = Math.max(0, Math.min(1, (5.75 - my) / 6.75));
      const gr = 255, gg = 253 + (235 - 253) * t, gb = 234 + (188 - 234) * t;
      const ga = (0xc0 / 255) * (1 - t);
      for (let px = minX; px <= maxX; px++) {
        if (pointInPoly(px + 0.5, py + 0.5, poly)) blendPixel(buf, px, py, gr, gg, gb, ga);
      }
    }
  }
  const shade = (x, z, a, b, alpha) => {
    fillRadialSpot(buf, x * 96, (z + 5.75) * 96, a * 96, b * 96, 81, 56, 38, [[0, alpha], [1, 0]]);
  };
  classroomSeats((x, z) => {
    shade(x, z, 0.83, 0.67, modeled ? 0.57 : 0.48);
    shade(x + 0.53, z, 0.54, 0.48, modeled ? 0.43 : 0.33);
    if (modeled) {
      for (const side of [-1, 1]) {
        shade(x, z + 0.312 * side, 0.37, 0.105, 0.56);
        shade(x + 0.51, z + 0.156 * side, 0.32, 0.078, 0.32);
        for (const d of [-1, 1]) shade(x + 0.218 * d, z + 0.312 * side, 0.087, 0.063, 0.76);
      }
    }
    for (const a of [-0.19, 0.19, 0.39, 0.69]) for (const b of [-1, 1])
      shade(x + a, z + b * (a < 0.3 ? 0.29 : 0.18), 0.095, 0.09, 0.52);
  }, special);
  for (let i = 0; i <= 12; i += 0.25) {
    shade(i, -5.65, 0.53, 0.49, 0.16);
    shade(i, 5.65, 0.53, 0.49, 0.16);
    shade(0.09, i - 5.75, 0.54, 0.57, 0.16);
    shade(11.91, i - 5.75, 0.75, 0.57, 0.25);
  }
  shade(1, 0, 1.1, 4, 0.5);
  return sharp(Buffer.from(buf.data.buffer), {raw: {width: w, height: h, channels: 4}})
    .webp({quality: 80, effort: 6})
    .toBuffer();
}

// 6. pavement.js footMap() — 2048x1024 site AO from live campus obstacles & plans
async function bakeFootMap(obstacles, plans) {
  const w = 2048, h = 1024;
  const sx = w / 640, sy = h / 320, ox = w / 2, oy = (h * 286) / 320;
  const buf = createBuffer(w, h, [255, 255, 255, 255]);
  const spot = (x, z, rw, rh, power) => {
    fillRadialSpot(buf, ox + x * sx, oy + z * sy, rw * sx, rh * sy, 0, 0, 0, [
      [0, power], [0.44, power * 0.6], [1, 0],
    ]);
  };
  for (const [a, b, p, q] of obstacles) {
    const x = 0.5 * (a + b), z = 0.5 * (p + q), u = b - a, v = q - p;
    if (u > 4 || v > 4) {
      if (u > 6 && v > 5) {
        for (const [feather, alpha] of [[2, 0.04], [1, 0.06], [0.52, 0.09], [0.22, 0.12]]) {
          fillRect(buf, ox + (a - feather) * sx, oy + (p - feather) * sy, (u + 2 * feather) * sx, (v + 2 * feather) * sy, 0, 0, 0, alpha);
        }
      } else {
        fillRect(buf, ox + (a - 0.09) * sx, oy + (p - 0.09) * sy, (u + 0.18) * sx, (v + 0.18) * sy, 0, 0, 0, 0.24);
        fillRect(buf, ox + (a - 0.36) * sx, oy + (p - 0.36) * sy, (u + 0.72) * sx, (v + 0.72) * sy, 0, 0, 0, 0.09);
      }
      continue;
    }
    spot(x, z, 0.76 * u + 0.5, 0.76 * v + 0.5, 0.48);
    spot(x, z, 0.54 * u + 0.135, 0.54 * v + 0.135, 0.6);
  }
  for (const {x, z, w: rw, d: rd, kind} of plans) {
    if (kind !== 'road') continue;
    const vertical = rd > rw;
    const length = Math.max(rw, rd), width = Math.min(rw, rd);
    for (const side of [-1, 1]) {
      const edge = side * width * 0.5;
      for (const [u, p] of [[0.95, 0.04], [0.48, 0.06], [0.18, 0.12]]) {
        if (!vertical) {
          fillRect(buf, ox + (x - length / 2) * sx, oy + (z + edge - u) * sy, length * sx, u * 2 * sy, 0, 0, 0, p);
        } else {
          fillRect(buf, ox + (x - edge - u) * sx, oy + (z - length / 2) * sy, u * 2 * sx, length * sy, 0, 0, 0, p);
        }
      }
      if (width > 6) for (const offset of [-0.78, 0.78]) {
        const range = side * width * 0.235 + offset;
        if (!vertical) spot(x, z + range, length * 0.62, 0.52, 0.145);
        else spot(x - range, z, 0.52, length * 0.62, 0.145);
      }
    }
  }
  return sharp(Buffer.from(buf.data.buffer), {raw: {width: w, height: h, channels: 4}})
    .webp({quality: 86, effort: 6})
    .toBuffer();
}

// 7. navigation.js static campus map base (1920x996 & 640x332 WebP via sharp SVG)
async function bakeCampusMaps(plans) {
  const {x: left, z: top, w, d} = mapFrame;
  const out = [];
  const rect = (x, z, l, h, fill, r = 0, extra = '') =>
    out.push(`<rect x="${(x - l / 2).toFixed(3)}" y="${(z - h / 2).toFixed(3)}" width="${l.toFixed(3)}" height="${h.toFixed(3)}" rx="${r}" ry="${r}" fill="${fill}"${extra}/>`);
  const strokeRect = (x, z, l, h, stroke, sw) =>
    out.push(`<rect x="${x.toFixed(3)}" y="${z.toFixed(3)}" width="${l.toFixed(3)}" height="${h.toFixed(3)}" fill="none" stroke="${stroke}" stroke-width="${sw}"/>`);

  rect(left + w / 2, top + d / 2, w, d, '#e6ebde');
  rect(13, northWall / 2, 584, 2 - northWall, '#b3cda9', 5);
  rect(72, -127, 450, 245, '#eae4d2', 4);
  rect(-95, -79, 79, 40, '#ddbaa7');
  rect(106, -79, 91, 25, '#dfc1ad');
  for (const s of [-1, 1]) rect(s * 24, -52, 31, 31, '#87b27e', 5);
  for (const z of [-219, -194, -57, -32]) rect(222, z, 64, 9, '#99bf8a', 2);

  const colors = {road: '#fffdf5', plaza: '#fff9ea', field: '#c87456', court: '#ae9c83', building: '#799593', red: '#bd664c', fence: '#598565'};
  for (const type of Object.keys(colors)) for (const p of plans) {
    if (p.kind !== type) continue;
    const {x, z, w: l, d: h} = p;
    if (type === 'field') {
      out.push(`<g transform="translate(${x} ${z}) scale(1 0.78)">`);
      rect(0, 0, l, h / 0.78, colors.field, l / 2);
      rect(0, 0, l - 12, h / 0.78 - 12, '#88b576', l / 2 - 6);
      for (let i = 1; i <= 3; i++) {
        const rw = l - i * 3.2, rh = h / 0.78 - i * 3.2, rr = l / 2 - i * 1.6;
        out.push(`<rect x="${(-rw / 2).toFixed(3)}" y="${(-rh / 2).toFixed(3)}" width="${rw.toFixed(3)}" height="${rh.toFixed(3)}" rx="${rr.toFixed(3)}" ry="${rr.toFixed(3)}" fill="none" stroke="#fffbe0" stroke-width="1"/>`);
      }
      out.push('</g>');
      const px = x - 2.1, pz = z + 4;
      rect(px, pz, 67, 114, '#88b576');
      strokeRect(px - 32.5, pz - 56, 65, 112, '#fffbe0', 1);
      for (const sign of [-1, 1]) {
        const y0 = sign > 0 ? pz + 56 - 16 : pz - 56;
        strokeRect(px - 18, y0, 36, 16, '#fffbe0', 1);
      }
      out.push(`<circle cx="${px}" cy="${pz}" r="9" fill="none" stroke="#fffbe0" stroke-width="1"/>`);
      rect(px, pz, 65, 1, '#fffbe0');
      rect(athletics.standX - 1.4, z + 5.5, 6, 27, '#667d78');
    } else if (type === 'court') {
      rect(x, z, l, h, colors.court, 2);
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
        const u = x + (i - 2.5) * 17, t = z + s * 14.75;
        rect(u, t, 15.7, 26, i === 3 ? '#b7c6ba' : '#d3c8ac');
        rect(u, t, 15.7, 0.9, '#fff8e6');
        out.push(`<circle cx="${u}" cy="${t}" r="3" fill="none" stroke="#fffbe0" stroke-width="1"/>`);
      }
    } else if (type === 'building' || type === 'red') {
      const dining = (x === halls.old.x && z === halls.old.z) || (x === halls.modern.x && z === halls.modern.z);
      rect(x + 1, z + 2, l, h, 'rgba(64,89,82,0.26)', 1);
      rect(x, z, l, h, dining ? '#d89a52' : x > 180 ? '#9890a4' : colors[type], 1);
      rect(x, z - h / 2 + 0.7, l, 1.3, 'rgba(255,255,255,0.45)');
    } else {
      rect(x, z, Math.max(l, 1), Math.max(h, 1), colors[type]);
    }
  }
  for (const s of [-1, 1]) for (let j = 0; j < 13; j++) {
    for (const u of [35, 40]) rect(s * u, -76 - j * 7.45, 4.6, 4.6, '#619364', 2.3);
  }
  for (const x of [-156, -143, -51, 51, 169, 183, 265]) {
    for (let z = -47; z > -246; z -= 8) {
      if (x === -156 && besideAthletics(z)) {
        const plantedX = eastFence + 1.15;
        if (z > -116 && z < -43 && !plans.some(p => p.kind === 'road' && Math.abs(plantedX - p.x) < p.w / 2 + 0.55 && Math.abs(z - p.z) < p.d / 2 + 1)) {
          rect(plantedX, z, 1.85, 2.2, '#82a977', 0.92);
        }
        continue;
      }
      if (plans.some(p => p.kind === 'road' && Math.abs(x - p.x) < p.w / 2 + 1 && Math.abs(z - p.z) < p.d / 2 + 1)) continue;
      rect(x, z, 4, 4, '#82a977', 2);
    }
  }
  rect(0, -162, 10, 8, '#b18d60', 1);
  rect(0, -53.825, 2 * entryDisplay.halfLane, 36.35, '#fff8e6');
  const {notice, stones, sill, kerbStart, kerb} = entryDisplay;
  const kerbPath = [`M ${kerbStart[0]} ${kerbStart[1]}`];
  for (const [, b, p, end] of kerb) kerbPath.push(`C ${b[0]} ${b[1]} ${p[0]} ${p[1]} ${end[0]} ${end[1]}`);
  for (const x of [kerb.at(-1)[3][0], 16, 12, 10.12, 8.43, sill.right]) kerbPath.push(`L ${x} ${entryRear(x)}`);
  kerbPath.push(`L ${sill.right} ${sill.back}`, `L ${sill.left} ${sill.back}`, 'Z');
  out.push(`<path d="${kerbPath.join(' ')}" fill="#dac9b6"/>`);
  const {left: gx, right: gu, front: gf, back: gb} = entryDisplay.greenInset;
  rect((gx + gu) / 2, (gf + gb) / 2, gu - gx, gf - gb, '#83a777');
  for (const [x, z, pw, pd] of [...entryPlanting, ...entryGreenHedges]) rect(x, z, pw, pd, '#58805c', 0.1);
  for (const {x, z, yaw, width, depth} of [entryDisplay, {...notice, width: notice.step * 4, depth: 0.8}]) {
    const deg = (-yaw * 180) / Math.PI;
    out.push(`<g transform="translate(${x} ${z}) rotate(${deg.toFixed(3)})">`);
    rect(0, 0, width, depth, '#594e47');
    out.push('</g>');
  }
  for (const [x, z] of stones) rect(x, z, 0.8, 0.8, '#978b78', 0.4);
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) rect(s * (34 + 3 * i), -22, 1, 5, '#b6b8af');
  out.push(`<text x="319" y="-240" fill="#345d55" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="10">N</text>`);
  out.push(`<path d="M319 -268 L325 -253 L319 -256 L313 -253 Z" fill="#345d55"/>`);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 3}" height="${d * 3}" viewBox="${left} ${top} ${w} ${d}">${out.join('')}</svg>`;
  const svgBuf = Buffer.from(svg);
  const large = await sharp(svgBuf).webp({quality: 88, effort: 6}).toBuffer();
  const small = await sharp(svgBuf).resize(w, d, {kernel: 'lanczos3'}).webp({quality: 84, effort: 6}).toBuffer();
  return {'map-large': large, 'map-small': small};
}

// Capture live campus plans & obstacles by running campus() in smoke mode
async function extractCampusLayout() {
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const noop = () => {};
  const gradient = () => ({addColorStop: noop});
  const pen = new Proxy({
    createRadialGradient: gradient,
    createLinearGradient: gradient,
    measureText: text => ({width: [...text].length * 9.6}),
    getImageData: () => ({data: new Uint8ClampedArray(0)}),
  }, {get: (o, k) => o[k] ?? noop});
  globalThis.window = {matchMedia: () => ({matches: false})};
  globalThis.document = {createElement: () => ({getContext: () => pen})};
  try {
    const {campus} = await import('../src/campus.js');
    const scene = new Scene();
    const dummy = () => new Scene();
    const models = {gate: dummy(), main: dummy(), teaching: dummy(), sport: dummy(), classroom: dummy(), mainGate: dummy(), chongliPlinth: dummy(), classWings: dummy(), exteriorWindows: dummy(), fictionalPassage: dummy(), tanwei: dummy()};
    const world = campus(scene, dummy(), models);
    return {plans: world.plans, obstacles: world.obstacles};
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
  }
}

async function computeSourceHash() {
  const files = [
    'scripts/bake-textures.mjs',
    'src/pavement.js',
    'src/campus.js',
    'src/garden.js',
    'src/classroom.js',
    'src/navigation.js',
    'src/site-plan.js',
    'src/buildings.js',
    'src/sports.js',
    'blender/exterior-polish/clay-albedo.png',
    'blender/exterior-polish/clay-normal.png',
    'output/Skydive/claw-icon.png',
  ];
  const h = createHash('sha256').update(BAKE_VERSION);
  for (const f of files) {
    h.update(f);
    h.update(await readFile(resolve(f)));
  }
  return h.digest('hex').slice(0, 16);
}

export async function buildTextures(distAssetsDir) {
  const texturesDir = join(distAssetsDir, 'textures');
  await mkdir(texturesDir, {recursive: true});
  await mkdir(CACHE_DIR, {recursive: true});

  const srcHash = await computeSourceHash();
  const cacheManifestPath = join(CACHE_DIR, `manifest-${srcHash}.json`);
  const cachedManifestRaw = await fileIfExists(cacheManifestPath);
  if (cachedManifestRaw) {
    const cachedList = JSON.parse(cachedManifestRaw.toString('utf8'));
    let allPresent = true;
    const manifest = {};
    const stats = [];
    for (const entry of cachedList) {
      const buf = await fileIfExists(join(CACHE_DIR, entry.file));
      if (!buf) { allPresent = false; break; }
      await writeFile(join(texturesDir, entry.file), buf);
      manifest[entry.key] = `assets/textures/${entry.file}`;
      stats.push({key: entry.key, webpKB: Math.round(buf.length / 1024), cached: true});
    }
    if (allPresent) return {manifest, stats};
  }

  const {plans, obstacles} = await extractCampusLayout();
  const [stoneField, leafMap, ground, courtyardInset, footAo, maps, floor19Model, floor19Legacy, floorRoom, clayAlbedo, clayNormal, skydiveIcon] = await Promise.all([
    bakeStoneField(),
    bakeLeafMap(),
    bakeGroundTextures(),
    bakeCourtyardInset(),
    bakeFootMap(obstacles, plans),
    bakeCampusMaps(plans),
    bakeClassroomFloor(true, true),
    bakeClassroomFloor(true, false),
    bakeClassroomFloor(false, false),
    sharp(resolve('blender/exterior-polish/clay-albedo.png')).webp({quality: 84, effort: 6}).toBuffer(),
    sharp(resolve('blender/exterior-polish/clay-normal.png')).webp({quality: 90, effort: 6}).toBuffer(),
    sharp(resolve('output/Skydive/claw-icon.png')).webp({quality: 90, effort: 6}).toBuffer(),
  ]);

  const buffers = {
    'stone-field': stoneField,
    'leaf-map': leafMap,
    ...ground,
    'courtyard-inset': courtyardInset,
    'foot-ao': footAo,
    ...maps,
    'floor-class19-model': floor19Model,
    'floor-class19-legacy': floor19Legacy,
    'floor-room': floorRoom,
    'clay-albedo': clayAlbedo,
    'clay-normal': clayNormal,
    'skydive-icon': skydiveIcon,
  };

  const manifest = {};
  const cacheList = [];
  const stats = [];
  for (const [key, buf] of Object.entries(buffers)) {
    const file = `${key}-${shortHash(buf)}.webp`;
    await Promise.all([
      writeFile(join(texturesDir, file), buf),
      writeFile(join(CACHE_DIR, file), buf),
    ]);
    manifest[key] = `assets/textures/${file}`;
    cacheList.push({key, file});
    stats.push({key, webpKB: Math.round(buf.length / 1024), cached: false});
  }
  await writeFile(cacheManifestPath, JSON.stringify(cacheList));
  return {manifest, stats};
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/')}`) {
  const {stats} = await buildTextures(resolve('dist/assets'));
  console.table(stats);
}
