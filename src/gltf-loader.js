import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

let loaderPromise = null;

async function getLoader() {
  if (!loaderPromise) {
    loaderPromise = Promise.resolve(MeshoptDecoder.ready).then(() => {
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      return loader;
    });
  }
  return loaderPromise;
}

export async function loadGlb(url, onProgress) {
  const [loader, res] = await Promise.all([getLoader(), fetch(url)]);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const total = Number(res.headers.get('content-length')) || 0;
  let buffer;
  if (onProgress && res.body) {
    const reader = res.body.getReader();
    const chunks = [];
    let loaded = 0;
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      onProgress(loaded, total);
    }
    const merged = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    buffer = merged.buffer;
  } else {
    buffer = await res.arrayBuffer();
    if (onProgress) onProgress(buffer.byteLength, total || buffer.byteLength);
  }
  return loader.parseAsync(buffer, '');
}
