import {measure} from './experiment.mjs';
import {initialize} from './runtime.mjs';

let runtime;
const status = text=>postMessage({type:'status',text});
self.onmessage = async ({data})=>{
  try {
    runtime ??= await initialize(status);
    for (const [n,job] of data.jobs.entries()) {
      status(runtime.backend+' · decision '+(n+1)+' of '+data.jobs.length);
      const result = await measure(runtime.ort,runtime.session,runtime.patch,job.trial,data.gain);
      postMessage({type:'result',index:job.index,result,backend:runtime.backend});
    }
    postMessage({type:'done'});
  } catch (e) { postMessage({type:'error',text:e?.message || String(e)}); }
};
