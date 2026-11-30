const $ = id=>document.getElementById(id);
const modes = ['plain','history','shuffled'];
const names = ['Plain Qwen','Own history','Shuffled history'];
const pct = x=> (100*x).toLocaleString(undefined,{maximumFractionDigits:3})+'%';
const signed = x=>(x>=0?'+':'')+x.toFixed(3);
let cases, saved, index = 0, worker, busy = false, runGain, backend;
let local = new Map();
const val = id=>$(id).value;
function option(select,value,label) { select.add(new Option(label,value)); }
function tableRow(parent,values) {
  const tr = parent.insertRow();
  for (const value of values) tr.insertCell().textContent = value;
}
function draw(sample) {
  const svg = $('plot'), ns = 'http://www.w3.org/2000/svg';
  svg.replaceChildren();
  function add(tag,attrs,label) {
    const el = document.createElementNS(ns,tag);
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    if (label) el.textContent=label;
    svg.append(el);
  }
  const y = gain=>198-gain*167;
  for (const level of [0,.25,.5,.75,1]) {
    add('line',{x1:44,x2:700,y1:y(level),y2:y(level),stroke:'#d3ddd1'});
    add('text',{x:35,y:y(level)+4,'text-anchor':'end'},String(level));
  }
  sample.forEach(([unit,own,shuffled],i)=>{
    const x=48+i*10.25;
    add('line',{x1:x-1.5,x2:x+1.5,y1:y(own),y2:y(shuffled),stroke:'#96a69a'});
    for (const [value,offset,color] of [[own,-1.5,'#19697a'],[shuffled,1.5,'#ae531d']]) {
      add('circle',{cx:x+offset,cy:y(value),r:2.7,fill:color});
    }
    if (i%16===0 || i===63) add('text',{x,y:224,'text-anchor':'middle'},String(unit));
  });
}
function update() {
  const trial = cases[index];
  const live = local.get(index);
  const result = live ?? saved.runs[index];
  $('origin').textContent = (live ? backend+' · live' : 'Saved CPU run')+' · G = '+(live ? runGain : saved.gain);
  $('decision').textContent = 'Decision '+(index+1)+' / '+cases.length;
  $('prompt').textContent = trial.prompt+'\n\nSupplied first line\n'+trial.first;
  const target = trial.rule==='repeat'?trial.first:trial.other;
  $('task').textContent = 'After “'+trial.first+'”, the instruction calls for “'+target+'”.';
  draw(result.sample);
  $('rows').replaceChildren();
  for (const [i,mode] of modes.entries()) {
    const r=result.scores[mode];
    const top=r.top===trial.target?target:r.top===trial.alternative?(trial.rule==='repeat'?trial.other:trial.first):'Token '+r.top;
    tableRow($('rows'),[names[i],pct(r.probability),signed(r.margin),top]);
  }
  const entries = local.size ? [...local] : saved.runs.map((r,i)=>[i,r]);
  $('summarySource').textContent = (local.size ? backend+' · live' : 'Saved CPU run')+' · G = '+(local.size?runGain:saved.gain);
  $('summaryInfo').textContent = entries.length+' of '+cases.length+' decisions measured.';
  $('totals').replaceChildren();
  for (const rule of ['repeat','switch']) {
    const data=entries.filter(([i])=>cases[i].rule===rule).map(([,r])=>r.scores);
    const correct = modes.map(m=>data.length ? data.filter(s=>s[m].correct).length+' / '+data.length:'—');
    const avg = data.reduce((sum,s)=>sum+s.history.margin-s.shuffled.margin,0)/data.length;
    tableRow($('totals'),[rule==='repeat'?'Repeat':'Switch',...correct,data.length?signed(avg):'—']);
  }
}
function selectCase() {
  const pair = cases[Number(val('pair'))].order;
  const first = pair[Number(val('first'))];
  const order = pair[Number(val('order'))];
  index = cases.findIndex(t=>t.first===first && t.order[0]===order && t.rule===val('rule'));
  update();
}
function updateFirst() {
  $('first').replaceChildren();
  cases[Number(val('pair'))].order.forEach((word,i)=>option($('first'),i,word));
  selectCase();
}
function state(running) {
  busy=running;
  for(const id of ['one','all','gain']) $(id).disabled=running;
  $('cancel').hidden=!running;
}
function finish(message,terminate=false) {
  if (terminate) { worker?.terminate(); worker=null; }
  state(false); $('status').textContent=message;
}
function run(indices) {
  if (busy) return;
  const gain=Number(val('gain'));
  if (gain!==runGain) local=new Map();
  runGain=gain;
  state(true); update(); $('status').textContent='Starting the local model…';
  try {
    worker ??= new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{
      if(data.type==='status') $('status').textContent=data.text;
      if(data.type==='result'){ backend=data.backend; local.set(data.index,data.result); update(); }
      if(data.type==='done') finish('Local run complete.');
      if(data.type==='error') finish('Local run failed. '+data.text,true);
    };
    worker.onerror=e=>finish('Local worker failed. '+(e.message||'Check browser memory and network access.'),true);
    worker.postMessage({gain,jobs:indices.map(i=>({index:i,trial:cases[i]}))});
  } catch(e) { finish('Local run failed. '+e.message,true); }
}
try {
  [cases,saved]=await Promise.all(['cases.json','reference.json'].map(async file=>{
    const response=await fetch(new URL(file,import.meta.url));
    if (!response.ok) throw Error(file+' · HTTP '+response.status);
    return response.json();
  }));
  for(let i=0;i<cases.length;i+=8) option($('pair'),i,cases[i].order.join(' / '));
  $('pair').onchange=updateFirst;
  for(const id of ['order','first','rule']) $(id).onchange=selectCase;
  $('gain').oninput=()=>{$('gainOut').value=val('gain');};
  $('one').onclick=()=>run([index]); $('all').onclick=()=>run(cases.map((_,i)=>i));
  $('cancel').onclick=()=>finish('Local run stopped. Completed decisions remain available.',true);
  updateFirst(); finish('Showing the measured reference run.');
} catch(e) { $('status').textContent='Could not open the saved experiment. '+e.message; }
