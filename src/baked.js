import * as T from 'three';
import {TEXTURES} from './asset-manifest.js';

const imageCache = new Map();
const pending = new Map();

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load texture: ' + url));
    img.src = url;
  });
}

export async function preloadBakedTextures(keys = Object.keys(TEXTURES)) {
  if (typeof Image === 'undefined') return;
  await Promise.all(keys.map(async key => {
    const url = TEXTURES[key];
    if (!url || imageCache.has(key)) return;
    if (!pending.has(key)) {
      pending.set(key, loadImage(url).then(img => {
        imageCache.set(key, img);
        pending.delete(key);
        return img;
      }).catch(err => {
        pending.delete(key);
        console.warn('Prebaked texture fallback:', key, err.message);
        return null;
      }));
    }
    await pending.get(key);
  }));
}

export function getBakedImage(key) {
  return imageCache.get(key) ?? null;
}

export function getBakedTexture(key, {
  colorSpace = T.SRGBColorSpace,
  repeat = false,
  anisotropy = 4,
  flipY = true,
} = {}) {
  const img = imageCache.get(key);
  if (!img) return null;
  const tex = new T.Texture(img);
  tex.colorSpace = colorSpace;
  tex.anisotropy = anisotropy;
  tex.flipY = flipY;
  if (repeat) tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
