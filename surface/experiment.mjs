export const WIDTH = 4864;
export const modes = ['plain', 'history', 'shuffled'];

// All twins start from an ungated prefill. Bin by ordinary activity across that
// prefix, then permute recent-history values within each bin (deterministic).
export function traces(activation, seed = 2147) {
  const mean = new Float64Array(WIDTH);
  const recent = new Float64Array(WIDTH);
  const steps = activation.length / WIDTH;
  if (!Number.isInteger(steps) || !steps) throw Error('Unexpected block-12 activation shape');
  for (let t = 0; t < steps; t++) {
    for (let j = 0; j < WIDTH; j++) {
      const value = Math.abs(activation[t * WIDTH + j]);
      mean[j] += value / steps;
      recent[j] = .9 * recent[j] + .1 * value;
    }
  }
  // One scale per trial preserves the exact multiset in the shuffled twin.
  const scale = recent.reduce((a,b) => a+b, 0) / WIDTH || 1;
  const history = Float32Array.from(recent, x => x / scale);
  const map = shuffleMap(mean, seed);
  return {history, shuffled: Float32Array.from(map, i => history[i])};
}

// Assign donor units once using activity measured during the neutral prefix.
export function shuffleMap(mean, seed = 2147) {
  const map = Uint32Array.from(mean.keys());
  const order = Array.from(mean.keys()).sort((a,b) => mean[a]-mean[b]);
  for (let bin = 0; bin < WIDTH; bin += 64) {
    for (let i = Math.min(bin+64, WIDTH)-1; i > bin; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const k = bin + Math.floor((seed / 4294967296) * (i-bin+1));
      const a = order[i], b = order[k];
      [map[a], map[b]] = [map[b], map[a]];
    }
  }
  return map;
}

export function summarize(logits, trial) {
  let top = 0;
  for (let i=1; i<logits.length; i++) if (logits[i] > logits[top]) top = i;
  let total = 0;
  for (const x of logits) total += Math.exp(x-logits[top]);
  const target = logits[trial.target];
  const margin = target - logits[trial.alternative];
  if (!Number.isFinite(total+margin)) throw Error('Non-finite model scores');
  return {margin, probability: Math.exp(target-logits[top])/total, top,
          correct: top === trial.target};
}

export function patchModel(blob, patch) {
  if (blob.size !== patch.size) throw Error('Incomplete or different Qwen model download');
  let start = 0;
  const pieces = [];
  for (const edit of patch.edits) {
    pieces.push(blob.slice(start, edit.start), Uint8Array.from(atob(edit.insert), c=>c.charCodeAt(0)));
    start = edit.end;
  }
  pieces.push(blob.slice(start));
  return new Blob(pieces);
}

export const tensorNames = Array.from({length:24}, (_,i) => ['key','value'].map(part => i+'.'+part)).flat();
export function feeds(ort, ids, pastLength, cache, gate) {
  const n = ids.length;
  const ints = values => new ort.Tensor('int64', BigInt64Array.from(values, BigInt), [1, values.length]);
  const data = {input_ids:ints(ids), attention_mask:ints(Array(n+pastLength).fill(1)),
    position_ids:ints(ids.map((_,i)=>pastLength+i)),
    unit_gate:new ort.Tensor('float32', gate, [1,n,WIDTH])};
  for (const name of tensorNames) {
    data['past_key_values.'+name] = cache ? cache['present.'+name] :
      new ort.Tensor('float32', new Float32Array(0), [1,2,0,64]);
  }
  return data;
}

export async function measure(ort, session, patch, trial, gain) {
  const prior = trial.ids.slice(0,-1), final = trial.ids.slice(-1);
  const ones = n=>new Float32Array(n*WIDTH).fill(1);
  const pre = feeds(ort, prior, 0, null, ones(prior.length));
  let memory;
  try {
    memory = await session.run(pre, [patch.activation, ...tensorNames.map(n=>'present.'+n)]);
    const trace = traces(memory[patch.activation].data);
    const scores = {};
    for (const mode of modes) {
      const gate = mode === 'plain' ? ones(1) : Float32Array.from(trace[mode], x=>Math.exp(-gain*x));
      const next = feeds(ort, final, prior.length, memory, gate);
      try {
        const {logits} = await session.run(next, ['logits']);
        try { scores[mode] = summarize(logits.data,trial); }
        finally { logits.dispose(); }
      } finally {
        for (const [name,tensor] of Object.entries(next)) if (!name.startsWith('past_')) tensor.dispose();
      }
    }
    // Display a sample of the actual gains, paired by unit identity.
    return {scores, sample: Array.from({length:64}, (_,i)=>{
      const j = i*76;
      return [j,Math.exp(-gain*trace.history[j]),Math.exp(-gain*trace.shuffled[j])];
    })};
  } finally {
    for (const t of Object.values(memory || {})) t.dispose();
    for (const t of Object.values(pre)) t.dispose();
  }
}
