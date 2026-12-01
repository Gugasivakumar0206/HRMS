const parse=value=>Date.parse(String(value).replace(' ','T')+( /(?:Z|[+-]\d\d:\d\d)$/.test(String(value))?'':'+05:30'));
export function punchTiming(punches,{date,shift,complete_pair=false,now=Date.now()}={}){
 const empty={early_in:false,early_in_minutes:null,late_in:false,late_in_minutes:null,early_out:false,early_out_minutes:null,timing_review:'Shift or verified direction unavailable'};
 if(!shift||!/^\d\d:\d\d/.test(shift.start_time||'')||!/^\d\d:\d\d/.test(shift.end_time||''))return empty;
 const start=parse(date+' '+shift.start_time.slice(0,5)+':00');let end=parse(date+' '+shift.end_time.slice(0,5)+':00');if(end<=start)end+=86400000;
 const ready=punches.filter(r=>!r.import_hold),ins=ready.filter(r=>r.direction==='IN').map(r=>parse(r.punch_time)).filter(Number.isFinite).sort((a,b)=>a-b),outs=ready.filter(r=>r.direction==='OUT').map(r=>parse(r.punch_time)).filter(Number.isFinite).sort((a,b)=>a-b);
 const first=ins[0],last=outs.at(-1),early=first===undefined?null:Math.max(0,Math.floor((start-first)/60000)),late=first===undefined?null:Math.max(0,Math.floor((first-start)/60000)),out=complete_pair&&last!==undefined&&now>=end?Math.max(0,Math.floor((end-last)/60000)):null;
 return {early_in:early>0,early_in_minutes:early,late_in:late>Number(shift.grace_minutes||0),late_in_minutes:late,early_out:out>0,early_out_minutes:out,timing_review:ready.some(r=>!['IN','OUT'].includes(r.direction))?'Unverified direction excluded':first===undefined?'Verified IN unavailable':!complete_pair?'Complete IN/OUT pair required for early OUT':now<end?'Shift in progress':''};
}
