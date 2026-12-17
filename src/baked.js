import * as T from 'three';
import {TEXTURES} from './asset-manifest.js';

const imageCache = new Map();
const pending = new Map();
const texturesByKey = new Map();
const listeners = new Set();

export function onBakedTextureReady(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notifyReady(key) {
  for (const fn of listeners) fn(key);
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load texture: ' + url));
    img.src = url;
  });
}

function solidCanvas(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 2;
  const ctx = c.getContext('2d');
  if (color && color !== 'transparent') {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 2, 2);
  }
  return c;
}

export function loadBakedImage(key) {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  const url = TEXTURES[key];
  if (!url) return Promise.resolve(null);
  if (imageCache.has(key)) return Promise.resolve(imageCache.get(key));
  if (!pending.has(key)) {
    pending.set(key, loadImage(url).then(img => {
      imageCache.set(key, img);
      pending.delete(key);
      const list = texturesByKey.get(key);
      if (list) {
        for (const tex of list) {
          tex.dispose();
          tex.image = img;
          tex.needsUpdate = true;
        }
      }
      notifyReady(key);
      return img;
    }).catch(err => {
      pending.delete(key);
      console.warn('Prebaked texture failed:', key, err.message);
      return null;
    }));
  }
  return pending.get(key);
}

export async function preloadBakedTextures(keys = Object.keys(TEXTURES)) {
  if (typeof Image === 'undefined') return;
  await Promise.all(keys.map(loadBakedImage));
}

export function getBakedImage(key) {
  return imageCache.get(key) ?? null;
}

// Returns a THREE.Texture backed by the pre-baked WebP URL without blocking startup.
// If defer=true, waits until loadBakedImage(key) is explicitly triggered later.
export function getBakedTexture(key, {
  colorSpace = T.SRGBColorSpace,
  repeat = false,
  anisotropy = 4,
  flipY = true,
  fallbackColor = '#ffffff',
  defer = false,
} = {}) {
  if (typeof Image === 'undefined' || !TEXTURES[key]) return null;
  const existing = imageCache.get(key);
  const tex = new T.Texture(existing ?? solidCanvas(fallbackColor));
  tex.colorSpace = colorSpace;
  tex.anisotropy = anisotropy;
  tex.flipY = flipY;
  if (repeat) tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.needsUpdate = true;
  if (!existing) {
    if (!texturesByKey.has(key)) texturesByKey.set(key, []);
    texturesByKey.get(key).push(tex);
    if (!defer) loadBakedImage(key);
  }
  return tex;
}
