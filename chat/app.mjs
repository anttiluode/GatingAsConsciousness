const $=id=>document.getElementById(id);
const labels={plain:'Plain Qwen',history:'Own history',shuffled:'Shuffled history'};
const turns=[];
let worker, active;
function textNode(parent,tag,cls,value) {
  const el=document.createElement(tag);
  el.className=cls; el.textContent=value; parent.append(el);
  return el;
}
function controls() {
  const busy=Boolean(active);
  for(const id of ['mode','send','replay','reset']) $(id).disabled=busy;
  $('stop').hidden=!busy;
  $('gain').disabled=busy || $('mode').value==='plain';
  $('replay').disabled=busy || !turns.length;
  $('reset').disabled=busy || !turns.length;
  $('turns').textContent=turns.length ? 'Turn '+turns.length : 'New chat';
}
function chart(values) {
  const points=values.map((v,i)=>[12+i*280/95,80-70*v]);
  $('trace').setAttribute('points',points.map(p=>p.join(',')).join(' '));
  $('count').textContent=values.length+' tokens';
  $('point').setAttribute('visibility',values.length?'visible':'hidden');
  if(values.length){
    const [x,y]=points.at(-1);
    $('point').setAttribute('cx',x); $('point').setAttribute('cy',y);
  }
  $('mean').textContent=values.length?'Mean unit gain on latest token · '+values.at(-1).toFixed(3):
    'Mean unit gain by token, from 0 (silent) to 1 (fully open).';
}
function stop(message,discardWorker) {
  if(discardWorker){worker?.terminate();worker=null;}
  if(active && !active.completed) active.label.textContent=active.name+' · incomplete';
  active=null; $('status').textContent=message; controls();
}
function begin(turn) {
  const mode=$('mode').value, gain=mode==='plain'?0:Number($('gain').value);
  const name=labels[mode]+' · G = '+gain;
  const box=textNode(turn.el,'div','answer','');
  const label=textNode(box,'p','author','Qwen · '+name);
  const body=textNode(box,'p','message','');
  const run={name:'Qwen · '+name,box,label,body,values:[],completed:false};
  active=run;
  controls(); chart([]); $('status').textContent='Starting local chat…';
  const messages=[];
  for(const item of turns){
    if(item===turn) break;
    if(item.reply) messages.push({role:'user',content:item.prompt},{role:'assistant',content:item.reply.body.textContent});
  }
  messages.push({role:'user',content:turn.prompt});
  try {
    worker ??= new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'});
    worker.onerror=e=>stop('Chat worker failed. '+(e.message||'Try again.'),true);
    worker.onmessage=({data})=>{
      if(active!==run) return;
      if(data.type==='status') $('status').textContent=data.text;
      if(data.type==='error') {stop('Chat stopped. '+data.text,true);return;}
      if(data.type==='token'){
        const log=$('messages');
        const follow=log.scrollTop+log.clientHeight>=log.scrollHeight-55 || data.count===1;
        body.textContent=data.text;
        run.values.push(data.mean);chart(run.values);
        if(follow) log.scrollTop=log.scrollHeight;
        if(data.count===1) $('status').textContent='Qwen is replying…';
      }
      if(data.type==='done'){
        run.completed=true;
        if(turn.reply) turn.reply.box.classList.add('previous');
        turn.reply=run;
        if(!run.values.length) label.textContent=run.name+' · immediate end token';
        const reason=data.reason==='limit'?' · reply limit reached':' · end token';
        stop(data.info+reason,false);
        $('message').focus();
      }
    };
    worker.postMessage({messages,mode,gain});
  } catch(e){stop('Chat stopped. '+e.message,true);}
}
$('form').onsubmit=event=>{
  event.preventDefault();
  const prompt=$('message').value.trim();
  if(!prompt || active) return;
  const el=textNode($('messages'),'article','turn','');
  textNode(el,'p','author','You');textNode(el,'p','message',prompt);
  const turn={el,prompt,reply:null};turns.push(turn);
  $('message').value='';begin(turn);
};
$('message').onkeydown=event=>{
  if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){
    event.preventDefault(); if(!active) $('form').requestSubmit();
  }
};
$('replay').onclick=()=>{if(turns.length&&!active) begin(turns.at(-1));};
$('stop').onclick=()=>stop('Stopped. You can replay this message or send a new one.',true);
$('reset').onclick=()=>{
  if(active)return;
  turns.length=0;$('messages').replaceChildren();chart([]);controls();
  $('status').textContent='New conversation.';$('message').focus();
};
$('gain').oninput=()=>{$('amount').value=$('gain').value;};
$('mode').onchange=()=>{$('amount').value=$('mode').value==='plain'?'0':$('gain').value;controls();};
controls();
