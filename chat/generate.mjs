import {WIDTH, feeds, tensorNames, shuffleMap} from '../surface/experiment.mjs';

const present = tensorNames.map(name => 'present.'+name);
const LIMIT = 96;

function accumulate(trace, activations, gate, magnitude) {
  for (let i=0; i<activations.length; i++) {
    const j = i % WIDTH;
    const raw = Math.abs(activations[i]);
    trace[j] = .9 * trace[j] + .1 * raw * gate[i];
    if (magnitude) magnitude[j] += raw;
  }
}

function nextGate(trace, map, mode, gain) {
  const gate = new Float32Array(WIDTH);
  if (mode === 'plain' || gain === 0) return gate.fill(1);
  const scale = trace.reduce((a,b)=>a+b,0) / WIDTH || 1;
  for (let j=0; j<WIDTH; j++) {
    const donor = mode === 'shuffled' ? map[j] : j;
    gate[j] = Math.exp(-gain*trace[donor]/scale);
  }
  return gate;
}

function release(outputs) {
  for (const tensor of Object.values(outputs ?? {})) tensor.dispose();
}

// Start each reply from the visible transcript. Feed the last prompt token
// separately so the first generated token is already subject to the gate.
export async function generate(runtime, ids, mode, gain, stopIds, emit, limit=LIMIT) {
  const {ort,session,patch} = runtime;
  if (ids.length < 2 || !['plain','history','shuffled'].includes(mode) ||
      !Number.isFinite(gain) || gain < 0 || gain > 3) throw Error('Invalid chat input');
  const trace = new Float64Array(WIDTH), magnitude = new Float64Array(WIDTH);
  let cache, length = 0;
  async function advance(tokens, gate, readLogits) {
    const input = feeds(ort,tokens,length,cache,gate);
    let result;
    try {
      const wanted = [patch.activation,...present];
      if (readLogits) wanted.push('logits');
      result = await session.run(input,wanted);
    } finally {
      for (const [key,tensor] of Object.entries(input)) {
        if (!cache || !key.startsWith('past_key_values.')) tensor.dispose();
      }
    }
    release(cache);
    cache = result;
    length += tokens.length;
    accumulate(trace,result[patch.activation].data,gate,readLogits ? null : magnitude);
    result[patch.activation].dispose();
    delete result[patch.activation];
    if (readLogits) {
      const logits = result.logits.data;
      let best = 0;
      for (let i=1; i<logits.length; i++) if (logits[i] > logits[best]) best=i;
      if (!Number.isFinite(logits[best])) throw Error('Invalid model output');
      result.logits.dispose();
      delete result.logits;
      return best;
    }
  }
  try {
    while (length < ids.length-1) {
      const tokens = ids.slice(length,Math.min(length+48,ids.length-1));
      await advance(tokens,new Float32Array(tokens.length*WIDTH).fill(1),false);
    }
    const map = mode==='shuffled' ? shuffleMap(magnitude) : null;
    let current = ids.at(-1);
    for (let i=0; i<limit; i++) {
      const gate = nextGate(trace,map,mode,gain);
      current = await advance([current],gate,true);
      if (stopIds.has(current)) return 'end';
      emit(current,gate.reduce((a,b)=>a+b,0)/WIDTH);
    }
    return 'limit';
  } finally { release(cache); }
}
