import {MODES,fresh,addThread,pick,record,rate,recall,inspect,overlap} from './engine.mjs';
const $=id=>document.getElementById(id), key='return-loop-session-v1', colors=['#b4f5aa','#82c8dd','#dfa883','#c2a0de','#e3cb76'];
function element(tag,cls,text){const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;}
let s=fresh(),running=true,worker=null,ready=false,loading=false,pending=null,queued=null,timer=null,confirmReset=false;
try{const data=JSON.parse(localStorage.getItem(key));if(data?.version===1 && Array.isArray(data.threads) && Array.isArray(data.events))s=data;}catch{}
if(!s.threads.length)addThread(s,'What makes an idea worth revisiting?');
function save(){try{localStorage.setItem(key,JSON.stringify(s));}catch{$('save').textContent='Storage unavailable. Session is in memory.';}}
function say(role,text){s.chat.push({role,text});if(s.chat.length>40)s.chat.shift();}
function draw(){
  const c=$('chart'),dpr=window.devicePixelRatio||1,w=Math.max(1,c.clientWidth),h=c.clientHeight;
  c.width=w*dpr;c.height=h*dpr;const ctx=c.getContext('2d');ctx.scale(dpr,dpr);
  const rows=s.events.slice(-50), threads=s.threads.filter(t=>rows.some(e=>e.thread===t.id));
  for(let i=1;i<=3;i++){ctx.strokeStyle='#293b32';ctx.beginPath();ctx.moveTo(0,i*h/4);ctx.lineTo(w,i*h/4);ctx.stroke();}
  const max=Math.max(1,...rows.map(e=>e.fatigue));
  $('legend').replaceChildren();
  for(const t of threads){
    const color=colors[(t.id-1)%colors.length];let f=0;
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();
    rows.forEach((e,i)=>{f=e.thread===t.id?e.fatigue:.72*f;ctx.lineTo(5+i*(w-10)/Math.max(12,rows.length-1),h-5-f*(h-12)/max);});ctx.stroke();
    const label=element('span','',t.text);label.style.color=color;label.title=t.text;$('legend').append(label);
  }
}
function render(){
  $('state').textContent=pending?'Generating':running?'Running':'Paused';$('tick').textContent='Step '+s.tick;
  $('pause').textContent=running?'Pause':'Resume';$('step').disabled=!!pending;
  const log=$('events');log.replaceChildren();
  for(const e of s.events.slice(-14).reverse()){
    const n=element('article','event','');n.setAttribute('role','listitem');
    n.append(element('small','tag','#'+e.tick+' · '+MODES[e.mode]+' · '+e.source),element('p','topic',e.topic),element('p','',e.note));
    const vote=element('div','vote','');
    for(const [v,label] of [[1,'More like this'],[-1,'Less like this']]){
      const b=element('button','small',label);b.setAttribute('aria-pressed',String(e.rating===v));
      b.onclick=()=>{rate(s,e,v);save();render();};vote.append(b);
    }n.append(vote);log.append(n);
  }
  $('prefs').replaceChildren();
  s.preference.forEach((v,i)=>{const row=element('div','pref',''),m=document.createElement('meter');m.min=-2;m.max=2;m.value=v;m.setAttribute('aria-label',MODES[i]+' preference');row.append(element('span','',MODES[i]),m,element('small','',v.toFixed(2)));$('prefs').append(row);});
  $('comparison').textContent=s.differences+' of '+s.comparisons+' recorded choices differed from a neutral policy given the same topics and visit history. This compares the next decision only.';
  const box=$('messages'),atEnd=box.scrollTop+box.clientHeight>=box.scrollHeight-20;box.replaceChildren();
  if(!s.chat.length)box.append(element('p','hint','Send a topic to steer the reader. Enable Qwen for open-ended conversation.'));
  for(const m of s.chat){const n=element('div','bubble '+m.role,'');n.append(element('small','',m.role==='user'?'You':m.role==='assistant'?'Qwen':'Reader'),document.createTextNode(m.text));box.append(n);}
  if(atEnd)box.scrollTop=box.scrollHeight; draw();
}
function schedule(){clearTimeout(timer);if(running&&!pending&&!document.hidden)timer=setTimeout(()=>turn(),ready?8000:4000);}
function finish(choice,neutral,note,source,asked){
  const repeated=source==='Qwen' && choice.thread.notes.some(old=>overlap(old,note)>.78);
  const e=record(s,choice,neutral,note,source);
  if(repeated){s.preference[e.mode]=Math.max(-2,s.preference[e.mode]-.12);e.note+=' [High word overlap with an earlier note; preference −0.12.]';}
  if(asked)say(source==='Qwen'?'assistant':'reader',note);
  save();render();
  if(queued){const text=queued;queued=null;say('user',text);const next=addThread(s,text);save();turn(next);}
  else schedule();
}
function turn(forced=null){
  if(pending)return;
  const choice=pick(s,s.preference,forced),neutral=pick(s,[0,0],forced);
  if(!choice)return;
  if(!ready){finish(choice,neutral,inspect(s,choice),'Reader',!!forced);return;}
  clearTimeout(timer);
  const t=choice.thread,related=recall(s,t);
  const context='Topic: '+t.text+'\nEarlier notes on this topic: '+(t.notes.slice(-2).join(' | ')||'none')+
    '\nRelated topic: '+(related?.text||'none')+'\nOperation: '+(choice.mode===0?'Explore a specific possibility.':'Test a claim using a concrete example or counterexample.');
  const messages=[{role:'system',content:forced
    ? 'You are a helpful conversational assistant. Answer the latest user message directly and briefly. Use the previous conversation for follow-up questions.'
    : 'You write short research notebook entries. Be specific about uncertainty. Do not invent tests or results.'}];
  // Keep only complete past exchanges; the new user message is in the final turn.
  const prior=s.chat.slice(0,forced?-1:undefined).filter(m=>m.role!=='reader');
  const exchanges=[];
  for(let i=1;i<prior.length;i++)if(prior[i].role==='assistant'&&prior[i-1].role==='user')exchanges.push(prior.slice(i-1,i+1));
  for(const pair of exchanges.slice(-2))for(const m of pair)messages.push({role:m.role,content:m.text});
  if(forced){
    // Keep the human's actual message as the last turn. A notebook prompt here
    // caused the small model to answer the scaffolding instead of the user.
    const priorNote=t.notes.at(-1) || related?.notes.at(-1);
    if(priorNote)messages[0].content+=' Related notebook entry for context: '+priorNote;
    messages[0].content+=choice.mode===0?' Explore possibilities when useful.':' Check assumptions when useful.';
    messages.push({role:'user',content:t.text});
  }else messages.push({role:'user',content:context+'\nWrite one new notebook observation. Avoid repeating the earlier notes.'});
  pending={choice,neutral,asked:!!forced};render();worker.postMessage({type:'generate',messages});
}
function stopWorker(message){
  if(queued){$('message').value=queued;queued=null;}
  worker?.terminate();worker=null;pending=null;loading=false;ready=false;$('load').disabled=false;
  $('load').textContent='Enable Qwen chat';$('engine').textContent='Trace reader';$('modelInfo').textContent=message;
  render();schedule();
}
$('load').onclick=()=>{
  if(worker){stopWorker('Model stopped. You can enable it again.');return;}
  loading=true;$('load').textContent='Cancel download';$('modelInfo').textContent='Preparing model download…';
  worker=new Worker('./model.mjs',{type:'module'});
  worker.onerror=e=>stopWorker('Model unavailable. '+(e.message||'Retry on a supported browser.'));
  worker.onmessage=({data})=>{
    if(data.type==='progress')$('modelInfo').textContent=data.text;
    if(data.type==='ready'){loading=false;ready=true;$('load').textContent='Stop Qwen';$('engine').textContent='Qwen 0.5B';$('modelInfo').textContent='Local inference · '+data.device;render();schedule();}
    if(data.type==='failure'){stopWorker('Model unavailable. '+data.message);return;}
    if(data.type==='answer'&&pending){const p=pending;pending=null;finish(p.choice,p.neutral,data.answer,'Qwen',p.asked);}
  };
  worker.postMessage({type:'load'});
};
$('form').onsubmit=e=>{
  e.preventDefault();const v=$('message').value.trim();if(!v)return;
  if(pending){
    if(queued){$('save').textContent='One message queued. This draft is kept.';return;}
    queued=v;$('message').value='';$('save').textContent='Message queued for the next turn.';return;
  }
  $('save').textContent='Memory stays in this browser.';$('message').value='';say('user',v);const thread=addThread(s,v);save();turn(thread);$('messages').scrollTop=$('messages').scrollHeight;
};
$('pause').onclick=()=>{running=!running;render();schedule();};
$('step').onclick=()=>turn();
$('neutral').onclick=()=>{const p=$('comparison');p.hidden=!p.hidden;$('neutral').textContent=p.hidden?'Compare neutral':'Hide comparison';};
$('reset').onclick=()=>{
  if(!confirmReset){confirmReset=true;$('reset').textContent='Confirm clear memory';setTimeout(()=>{confirmReset=false;$('reset').textContent='Reset session';},5000);return;}
  if(pending)stopWorker('Model stopped during reset.');
  confirmReset=false;$('reset').textContent='Reset session';s=fresh();addThread(s,'What makes an idea worth revisiting?');save();render();schedule();
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else schedule();});
window.addEventListener('resize',draw);if(!s.events.length)turn();else{render();schedule();}
