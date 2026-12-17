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

// expectedSize should be the uncompressed GLB byte length so progress stays
// accurate even when Nginx/server serves Content-Encoding: gzip or br.
export async function loadGlb(url, onProgress, expectedSize = 0) {
  const [loader, res] = await Promise.all([getLoader(), fetch(url)]);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const headerLen = Number(res.headers.get('content-length')) || 0;
  const encoded = !!res.headers.get('content-encoding');
  const total = expectedSize || (encoded ? 0 : headerLen);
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
      onProgress(loaded, total ? Math.max(total, loaded) : 0);
    }
    const merged = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    buffer = merged.buffer;
    onProgress(loaded, loaded);
  } else {
    buffer = await res.arrayBuffer();
    if (onProgress) onProgress(buffer.byteLength, buffer.byteLength);
  }
  return loader.parseAsync(buffer, '');
}
