import {patchModel} from './experiment.mjs';

const cdn = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.3/dist/';
export async function initialize(status) {
  const patch = await (await fetch(new URL('./patch.json',import.meta.url))).json();
  const ort = await import(cdn+'ort.webgpu.min.mjs');
  ort.env.wasm.wasmPaths = cdn;
  ort.env.wasm.numThreads = 1;
  let cache;
  try { cache = await caches.open('qwen-surface-q4-v1'); } catch { /* private browsing */ }
  let response = await cache?.match(patch.url);
  let blob;
  if (response) blob = await response.blob();
  if (blob?.size !== patch.size) {
    status('Downloading Qwen · 786 MB');
    response = await fetch(patch.url);
    if (!response.ok) throw Error('Model download failed · HTTP '+response.status);
    blob = await response.blob();
    if (blob.size !== patch.size) throw Error('Partial download. Retry the local run.');
    try { await cache?.put(patch.url,new Response(blob)); } catch { /* storage is optional */ }
  }
  status('Opening the patched Qwen graph…');
  const bytes = await patchModel(blob,patch).arrayBuffer();
  let session, backend = 'WebAssembly';
  if (navigator.gpu) {
    try {
      if (await navigator.gpu.requestAdapter()) {
        session = await ort.InferenceSession.create(bytes,{executionProviders:['webgpu','wasm']});
        backend = 'WebGPU / WASM';
      }
    } catch { status('Opening the WebAssembly fallback…'); }
  }
  if (!session) session = await ort.InferenceSession.create(bytes,{executionProviders:['wasm']});
  return {ort,patch,session,backend};
}
