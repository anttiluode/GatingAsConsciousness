export const MODES = ['Explore', 'Test'];
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const words = text => new Set((text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []).filter(w => !['the','and','for','what','that','with','this','does','have','how','you','your','when','into','can','are'].includes(w)));
export function overlap(a, b) {
  const x = words(a), y = words(b);
  return [...x].filter(w => y.has(w)).length / Math.max(1, new Set([...x,...y]).size);
}
export function fresh() {
  return {version:1, tick:0, threads:[], events:[], chat:[], preference:[0,0], visits:[0,0], comparisons:0, differences:0, next:1};
}
export function addThread(s, text) {
  const same = s.threads.find(x=>x.text.toLowerCase() === text.toLowerCase());
  if(same) return same;
  const t = {id:s.next++, text, fatigue:0, notes:[], visits:0};
  s.threads.push(t);
  if(s.threads.length>12) s.threads.shift();
  return t;
}
export function pick(s, prefs=s.preference, forced=null) {
  const pool=forced ? [forced] : s.threads;
  if(!pool.length) return null;
  let best=null;
  for(const t of pool) {
    for(let i=0;i<2;i++) {
      const previous = s.events.filter(e=>e.thread===t.id && e.mode===i).slice(-4);
      const recent = previous.reduce((n,e)=>n+Math.pow(.72,s.tick-e.tick),0);
      const score = prefs[i] - .9*t.fatigue - .55*recent + 1/(2+t.visits);
      if(!best || score>best.score) best={thread:t,mode:i,score};
    }
  }
  return best;
}
export function record(s, choice, neutral, note, source) {
  const t=choice.thread;
  for(const thread of s.threads) thread.fatigue *= .72;
  t.fatigue+=1; t.visits++; s.visits[choice.mode]++; s.tick++;
  s.comparisons++;
  if(choice.mode!==neutral.mode || t.id!==neutral.thread.id) s.differences++;
  const e={tick:s.tick,thread:t.id,topic:t.text,mode:choice.mode,fatigue:t.fatigue,
    neutralMode:neutral.mode,neutralThread:neutral.thread.id,note,source,rating:0};
  t.notes.push(note); if(t.notes.length>5)t.notes.shift();
  s.events.push(e); if(s.events.length>80)s.events.shift();
  return e;
}
export function rate(s,e,value) {
  if(value===e.rating) value=0;
  s.preference[e.mode]=clamp(s.preference[e.mode]+.4*(value-e.rating),-2,2);
  e.rating=value;
}
export function recall(s,topic) {
  return s.threads.filter(t=>t!==topic).map(t=>({t, score:overlap(topic.text,t.text)}))
    .filter(x=>x.score>0).sort((a,b)=>b.score-a.score)[0]?.t;
}
export function inspect(s,choice) {
  const t=choice.thread, related=recall(s,t);
  if(choice.mode===0 && related) return 'Shared terms connect this topic to “'+related.text+'”.';
  if(choice.mode===0) return 'Checked '+(s.threads.length-1)+' other saved topics. No shared content words found.';
  return 'This topic has '+t.visits+' previous visit'+(t.visits===1?'':'s')+'. Its current fatigue is '+t.fatigue.toFixed(2)+'.';
}
