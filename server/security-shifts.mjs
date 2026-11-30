export function securityDutyReview(employee,shift,first,last){
 if(!/^security$/i.test(String(employee.category||''))||Number(shift.duration_hours)!==12||!first||!last)return null;
 const at=v=>{const s=String(v).replace(' ','T');return Date.parse(/[zZ]$|[+-]\d\d:\d\d$/.test(s)?s:s+'+05:30');},hours=(at(last)-at(first))/3600000;
 return !Number.isFinite(hours)||hours<12?'Security duration below required 12 hours':null;
}
