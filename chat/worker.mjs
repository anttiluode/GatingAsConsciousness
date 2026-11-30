import {initialize} from '../surface/runtime.mjs';
import {generate} from './generate.mjs';

let runtime, tokenizer;
const status=text=>postMessage({type:'status',text});
const stops=new Set([151643,151645]); // Qwen2.5 <|endoftext|> and <|im_end|>
const system={role:'system',content:'You are Qwen, created by Alibaba Cloud. You are a helpful assistant.'};

async function loadTokenizer() {
  const {AutoTokenizer,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js');
  env.allowLocalModels=false;
  return AutoTokenizer.from_pretrained('onnx-community/Qwen2.5-0.5B-Instruct',{
    revision:'22942cb7d7ba4cc81bb4673549ca4d4614469b5e'
  });
}
self.onmessage=async ({data})=>{
  try {
    status('Opening the Qwen tokenizer…');
    tokenizer ??= await loadTokenizer();
    let messages=data.messages.slice();
    let ids;
    while(messages.length) {
      ids=tokenizer.apply_chat_template([system,...messages],{add_generation_prompt:true,tokenize:true,return_tensor:false});
      if(ids.length<=768) break;
      if(messages.length<3) throw Error('This message is too long for the 768-token chat window. Shorten it and retry.');
      messages=messages.slice(2);
    }
    runtime ??= await initialize(status);
    const info=runtime.backend+' · '+ids.length+' prompt tokens'+(messages.length<data.messages.length?' · oldest turns omitted':'');
    status(info+' · reading prompt…');
    const tokens=[];
    const reason=await generate(runtime,ids,data.mode,data.gain,stops,(id,mean)=>{
      tokens.push(id);
      postMessage({type:'token',text:tokenizer.decode(tokens,{skip_special_tokens:true,clean_up_tokenization_spaces:false}),count:tokens.length,mean});
    });
    postMessage({type:'done',info,reason});
  } catch(e){postMessage({type:'error',text:e?.message || String(e)});}
};
