import {onRoll,inService} from './workforce-tools.mjs';
export function dashboardSummary(profiles,raw,attendance,date){
 const employees=profiles.filter(p=>onRoll(p)&&inService(p,date)),ids=new Set(employees.map(p=>Number(p.id))),punches=raw.filter(p=>String(p.attendance_date||p.punch_time).slice(0,10)===date),finals=new Map();
 for(const a of attendance){if(a.att_date!==date||!ids.has(Number(a.emp_id)))continue;const id=Number(a.emp_id);if(!finals.has(id))finals.set(id,[]);finals.get(id).push(a);}
 const out={day:date,total_profiles:profiles.length,on_roll:employees.length,employees:employees.length,punched:new Set(punches.filter(p=>!p.import_hold&&ids.has(Number(p.emp_id))).map(p=>Number(p.emp_id))).size,present:0,absent:0,other:0,review:0,unprocessed:0,rawEvents:punches.length,heldEvents:punches.filter(p=>p.import_hold).length,lastPunch:punches.map(p=>String(p.punch_time)).sort().at(-1)||'',departments:[]},departments=new Map();
 for(const p of employees){departments.set(p.department||'Unassigned',(departments.get(p.department||'Unassigned')||0)+1);const rows=finals.get(Number(p.id))||[];out[!rows.length?'unprocessed':rows.length>1?'review':['Present','Half Day','Late','OnDuty','OD','Duty'].includes(rows[0].status)?'present':rows[0].status==='Absent'?'absent':'other']++;}
 out.departments=[...departments].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count);return out;
}
