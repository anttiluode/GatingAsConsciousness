// npm install --no-save onnxruntime-node@1.24.3 ; node reference.mjs /path/to/model_q4.onnx
import * as ort from 'onnxruntime-node';
import {openAsBlob,createWriteStream,createReadStream} from 'node:fs';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {createHash} from 'node:crypto';
import {measure,patchModel,summarize} from './experiment.mjs';

const file = name => new URL(name,import.meta.url);
const patch = JSON.parse(await readFile(file('patch.json')));
const trials = JSON.parse(await readFile(file('cases.json')));
const path = process.argv[2];
const hash = createHash('sha256');
for await (const chunk of createReadStream(path)) hash.update(chunk);
if (hash.digest('hex') !== patch.sha256) throw Error('Model fingerprint mismatch');
const temp = await mkdtemp(join(tmpdir(),'surface-'));
const opts = {executionProviders:['cpu'],intraOpNumThreads:3,interOpNumThreads:1};
const gain = 1;
try {
  const stock = await ort.InferenceSession.create(path,opts);
  const parity = [];
  try {
    for (const t of trials.slice(0,2)) {
      const n = t.ids.length;
      const ints = a => new ort.Tensor('int64',BigInt64Array.from(a,BigInt),[1,n]);
      const feed = {input_ids:ints(t.ids),attention_mask:ints(Array(n).fill(1)),position_ids:ints(t.ids.map((_,i)=>i))};
      for (const key of stock.inputNames.filter(k=>k.startsWith('past_key_values.'))) {
        feed[key] = new ort.Tensor('float32',new Float32Array(0),[1,2,0,64]);
      }
      const {logits} = await stock.run(feed,['logits']);
      parity.push(summarize(logits.data.subarray(-logits.dims[2]),t));
      logits.dispose();
      for (const v of Object.values(feed)) v.dispose();
    }
  } finally { await stock.release(); }
  const model = join(temp,'surface.onnx');
  await pipeline(patchModel(await openAsBlob(path),patch).stream(),createWriteStream(model));
  const session = await ort.InferenceSession.create(model,opts);
  const runs = [];
  try {
    for (const [i,trial] of trials.entries()) {
      const result = await measure(ort,session,patch,trial,gain);
      if (i < parity.length && (parity[i].top !== result.scores.plain.top ||
          Math.abs(parity[i].margin-result.scores.plain.margin) > .005)) throw Error('Stock parity failed');
      runs.push(result);
      console.error('Scored',i+1,'/',trials.length);
    }
  } finally { await session.release(); }
  await writeFile(file('reference.json'),JSON.stringify({backend:'ONNX Runtime 1.24.3 · CPU',gain,parity,runs})+'\n');
} finally { await rm(temp,{force:true,recursive:true}); }
