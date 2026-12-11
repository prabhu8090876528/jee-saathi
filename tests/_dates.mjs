/* Batch 723 — one place for calendar days in the suites.
   Local dates only. Never toISOString().slice(0,10): that is UTC and shifts the day near midnight.
   When FAKE_NOW is set the browser clock is faked to it, so Node must use the same moment or the
   two disagree about what "today" is. */
export function now(){
  const f=process.env.FAKE_NOW;
  return f? new Date(f) : new Date();
}
export function isoLocal(d){
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
export function addDays(d,n){ const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()); x.setDate(x.getDate()+n); return x; }
/* the Monday of the week that contains `base` (Monday-based week) */
export function monday(base){
  const d=base?new Date(base.getFullYear(),base.getMonth(),base.getDate()):now();
  const off=((d.getDay()+6)%7);
  d.setDate(d.getDate()-off);
  return d;
}
/* at(weekOffset, dayIndex): the day `dayIndex` (0 = Monday) of the week `weekOffset` weeks from this week */
export function at(weekOffset, dayIndex){
  const m=monday(); m.setDate(m.getDate()+weekOffset*7+dayIndex); return isoLocal(m);
}
/* dk(n): today plus n days, in local dates — the helper the suites already used */
export function dk(n){ return isoLocal(addDays(now(), n)); }
export function today(){ return isoLocal(now()); }
