// Each worker has a single pipe. The UI serializes generation requests.
let pipe;
self.onmessage=async ({data})=>{
  try {
    if(data.type==='load') {
      const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js');
      env.allowLocalModels=false;
      env.backends.onnx.wasm.numThreads=1;
      const adapter=await navigator.gpu?.requestAdapter().catch(()=>null);
      const devices=adapter?['webgpu','wasm']:['wasm'];
      for(const device of devices) {
        try {
          pipe=await pipeline('text-generation','onnx-community/Qwen2.5-0.5B-Instruct',{
            device,dtype:'q4',progress_callback:p=>{
              if(p.status==='progress')self.postMessage({type:'progress',text:'Loading '+p.file.split('/').pop()+' · '+Math.round(p.progress||0)+'%'});
            }
          });
          self.postMessage({type:'ready',device});return;
        } catch(err){if(device==='wasm')throw err;}
      }
    } else {
      const result=await pipe(data.messages,{max_new_tokens:88,do_sample:false,return_full_text:false});
      const text=result[0].generated_text;
      const answer=(typeof text==='string'?text:text.at(-1)?.content)?.trim();
      if(!answer) throw Error('Empty model response');
      self.postMessage({type:'answer',answer});
    }
  }catch(err){self.postMessage({type:'failure',message:String(err.message||err)});}
};
