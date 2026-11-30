import {rosterForEmployee} from './roster-selection.mjs';
import {version,problem,insert,write,stamp} from './store.mjs';
import {validDay} from './validation.mjs';
const dateOf=ms=>new Date(ms+19800000).toISOString().slice(0,10);
const at=(date,time)=>Date.parse(date+'T'+String(time).slice(0,5)+':00+05:30');
const rawAt=value=>{const text=String(value).replace(' ','T');return Date.parse(/[zZ]$|[+-]\d{2}:\d{2}$/.test(text)?text:text+'+05:30');};
export const payloadOf=row=>typeof row.payload==='string'?JSON.parse(row.payload):row.payload;
export function activePolicy(records,employeeId,date){return records.filter(r=>r.module==='common-shift-policy'&&r.status==='Approved').sort((a,b)=>Number(b.id)-Number(a.id)).find(r=>{const p=payloadOf(r);return p.employee_ids.includes(Number(employeeId))&&p.effective_from<=date&&(!p.effective_to||p.effective_to>=date);});}
export function detectSessions(events,policies,shifts,employeeId){
 const sessions=[],holds=[],byTime=new Map();let current=null;
 for(const event of [...events].sort((a,b)=>String(a.punch_time).localeCompare(String(b.punch_time)))){
  const ms=rawAt(event.punch_time);if(!Number.isFinite(ms)){holds.push({punch_id:event.id,reason:'Invalid punch timestamp'});continue;}
  if(byTime.has(ms)){byTime.get(ms).punches.push(event);continue;}
  if(current&&ms<=current.end+current.exit_buffer_minutes*60000&&(!current.closed||event.direction==='OUT')){
   current.punches.push(event);byTime.set(ms,current);
   if(event.direction==='OUT'||(event.direction!=='IN'&&ms>=current.end-current.exit_buffer_minutes*60000))current.closed=true;
   continue;
  }
  current=null;if(event.direction==='OUT'){holds.push({punch_id:event.id,reason:'OUT punch without a matching shift entry'});continue;}
  const candidates=[];let stalePolicy=false;
  for(const delta of [-1,0,1]){
   const date=dateOf(ms+delta*86400000),policy=activePolicy(policies,employeeId,date);if(!policy)continue;
   const p=payloadOf(policy);
   if(p.shift_ids.some(id=>{const row=shifts.find(s=>Number(s.id)===Number(id));return !row||p.shift_versions[String(id)]!==version(row);})){stalePolicy=true;continue;}
   for(const shift of shifts.filter(s=>p.shift_ids.includes(Number(s.id)))){
    if(p.shift_versions[String(shift.id)]!==version(shift))continue;
    const start=at(date,shift.start_time),offset=(ms-start)/60000;
    if(offset>=-p.early_minutes&&offset<=p.late_minutes){let end=at(date,shift.end_time);if(end<=start)end+=86400000;candidates.push({employee_id:employeeId,date,shift,policy_id:policy.id,policy_version:version(policy),start,end,exit_buffer_minutes:p.exit_buffer_minutes,punches:[event],closed:false});}
   }
  }
  if(candidates.length!==1){holds.push({punch_id:event.id,reason:candidates.length?'Ambiguous common shift; HR review required':stalePolicy?'Shift timings changed; common policy revalidation required':'No approved common shift matches this entry',candidates:candidates.map(c=>c.shift.shift_name+' / '+c.date).join(', ')});continue;}
  current=candidates[0];sessions.push(current);byTime.set(ms,current);
 }
 const duplicates=new Set();for(const s of sessions)if(sessions.filter(x=>x.date===s.date).length>1)duplicates.add(s.date);
 for(const date of duplicates)holds.push({date,reason:'Multiple shifts for one employee/work date; review continuous/double-shift attendance'});
 return {sessions:sessions.filter(s=>!duplicates.has(s.date)),holds};
}
export async function commonGroups(w,people,shifts,from,to){
 const records=await w.all('module_records'),policies=records.filter(r=>r.module==='common-shift-policy'&&r.status==='Approved'),handled=new Set(),groups=[],holds=[];
 const raw=await w.all('raw_punches'),lower=Date.parse(from)-86400000,upper=Date.parse(to)+172800000;
 const candidates=people.filter(p=>!p.shift_id&&policies.some(r=>payloadOf(r).employee_ids.includes(Number(p.id))));
 for(const employee of candidates){
  handled.add(Number(employee.id));
  const events=raw.filter(r=>{if(r.import_hold)return false;const time=rawAt(r.punch_time);return time>=lower&&time<upper&&(r.emp_id!=null?Number(r.emp_id)===Number(employee.id):[employee.emp_code,employee.machine_id].some(c=>c&&String(c)===String(r.employee_code))&&people.filter(p=>[p.emp_code,p.machine_id].some(c=>c&&String(c)===String(r.employee_code))).length===1);});
  const result=detectSessions(events,policies,shifts,Number(employee.id));
  groups.push(...result.sessions.filter(s=>s.date>=from&&s.date<=to).map(s=>({...s,employee,allocation_mode:'Common shift'})));
  holds.push(...result.holds.map(h=>({...h,employee_code:employee.emp_code})));
 }
 return {handled,groups,holds};
}
export async function saveCommonPolicy(w,input){
 await w.permit('hr','onboarding','create');const draft=input.draft===true,people=await w.all('employees'),shifts=await w.all('shift_timings');
 if(!Array.isArray(input.employee_ids)||input.employee_ids.length>5000||!Array.isArray(input.shift_ids)||input.shift_ids.length>100)problem(422,'Choose valid employee and shift lists.');
 const employee_ids=[...new Set((input.employee_ids||[]).map(Number))],shift_ids=[...new Set((input.shift_ids||[]).map(Number))];
 if(!employee_ids.length||!shift_ids.length)problem(422,'Select employees and the common shift pool.');
 const targets=employee_ids.map(id=>people.find(p=>Number(p.id)===id&&['Active','Rejoined'].includes(p.status)));
 if(targets.some(p=>!p||p.shift_id))problem(422,'Select active employees without a fixed shift. Existing staff allocations are retained.');
 if(shift_ids.some(id=>!shifts.some(s=>Number(s.id)===id)))problem(422,'Choose shifts from this unit.');
 for(const key of ['early_minutes','late_minutes','exit_buffer_minutes'])if(input[key]===null||input[key]===undefined||input[key]===''||!Number.isInteger(Number(input[key]))||Number(input[key])<0||Number(input[key])>240)problem(422,'Matching windows must be 0 to 240 minutes.');
 if(!draft&&(!validDay(input.effective_from)||(input.effective_to&&!validDay(input.effective_to))||(input.effective_to&&input.effective_to<input.effective_from)))problem(422,'Choose a valid effective period.');
 if(!draft&&input.confirmed!==true)problem(422,'Confirm the shift pool and matching windows before submission.');
 const payload={employee_ids,shift_ids,effective_from:input.effective_from||null,effective_to:input.effective_to||null,early_minutes:Number(input.early_minutes),late_minutes:Number(input.late_minutes),exit_buffer_minutes:Number(input.exit_buffer_minutes),shift_versions:Object.fromEntries(shifts.filter(s=>shift_ids.includes(Number(s.id))).map(s=>[s.id,version(s)])),employee_versions:Object.fromEntries(targets.map(p=>[p.id,version([p.id,p.shift_id,p.category,p.status])])),reason:String(input.reason||'').slice(0,1000)};
 if(!draft)payload._approval=await w.flow('hr','common-shift-policy',payload,input.reviewer_id);
 let old=null;if(input.id){old=await w.record(input.id);w.checkVersion(old,input.version);if(old.module!=='common-shift-policy'||old.status!=='Draft'||Number(old.created_by)!==Number(w.actor.id))problem(403,'Only your own common shift draft can be edited.');}
 const row={workspace_key:w.scope,area:'hr',module:'common-shift-policy',payload:JSON.stringify(payload),status:draft?'Draft':'Pending',created_by:w.actor.id,created_at:old?.created_at||stamp(),updated_at:stamp()};
 const record=old?await write(w.db,w.scope,'module_records',{...old,...row},w.actor,'common_shift_draft_updated'):await insert(w.db,w.scope,'module_records',row,w.actor,draft?'common_shift_draft_saved':'common_shift_submitted');
 if(!draft)await w.notify(payload._approval.stages[0].user_id,'Common shift policy #'+record.id+' needs approval.');return w.publicRecord(record);
}
export async function validateCommonApproval(w,p){
 const people=await w.all('employees'),shifts=await w.all('shift_timings');
 for(const id of p.employee_ids){const person=people.find(e=>Number(e.id)===Number(id));if(!person||person.shift_id||version([person.id,person.shift_id,person.category,person.status])!==p.employee_versions[String(id)])problem(409,'Employee allocation changed. Resubmit the common shift policy.');}
 for(const id of p.shift_ids){const shift=shifts.find(s=>Number(s.id)===Number(id));if(!shift||version(shift)!==p.shift_versions[String(id)])problem(409,'Shift timings changed. Resubmit the policy.');}
}
export async function shiftAnalytics(w,from,to){
 await w.permit('hr','onboarding');if(!validDay(from)||!validDay(to)||to<from||(Date.parse(to)-Date.parse(from))/86400000>62)problem(422,'Choose up to 63 days.');
 const people=(await w.all('employees')).filter(p=>['Active','Rejoined'].includes(p.status)),shifts=await w.all('shift_timings'),series=await w.all('rotation_policies'),records=await w.all('module_records'),attendance=await w.all('attendance'),rosters=records.filter(r=>r.module==='shift-roster'&&r.status==='Approved').sort((a,b)=>Number(b.id)-Number(a.id)),byShift=new Map(),byDay=new Map(),byDepartment=new Map(),absentPeople=new Map(),departments=new Map((await w.all('departments')).map(d=>[Number(d.id),d.dept_name]));
 const empty=()=>({present:0,absent:0,half_day:0,leave:0,off:0,other:0,unprocessed:0,late:0,missing_punch:0});
 const attendanceByKey=new Map(attendance.map(a=>[a.emp_id+'/'+a.att_date,a]));
 const commonIndex=new Map(),rosterIndex=new Map(),shiftIndex=new Map(shifts.map(s=>[Number(s.id),s]));
 for(const r of records.filter(r=>r.module==='common-shift-policy'&&r.status==='Approved').sort((a,b)=>Number(b.id)-Number(a.id)))for(const id of payloadOf(r).employee_ids){if(!commonIndex.has(Number(id)))commonIndex.set(Number(id),[]);commonIndex.get(Number(id)).push(r);}
 for(const r of rosters)for(const id of payloadOf(r).employee_ids){if(!rosterIndex.has(Number(id)))rosterIndex.set(Number(id),[]);rosterIndex.get(Number(id)).push(r);}
 for(let time=Date.parse(from);time<=Date.parse(to);time+=86400000){const date=new Date(time).toISOString().slice(0,10),daily={date,...empty()};byDay.set(date,daily);
  for(const person of people){if(person.doj&&String(person.doj).slice(0,10)>date)continue;
   const row=attendanceByKey.get(person.id+'/'+date);
   const roster=rosterForEmployee(person,date,records,series);
   const shiftId=row?.shift_id|| roster?.shift_id||person.shift_id;
   const common=(commonIndex.get(Number(person.id))||[]).find(r=>{const p=payloadOf(r);return p.effective_from<=date&&(!p.effective_to||p.effective_to>=date);}),label=shiftIndex.get(Number(shiftId))?.shift_name||(common?'Common pool - shift not detected':'Shift not allocated');
   const department=departments.get(Number(person.dept_id))||'Unassigned';
   if(!byShift.has(label))byShift.set(label,{shift:label,...empty()});if(!byDepartment.has(department))byDepartment.set(department,{department,...empty()});
   let key='other';if(!row)key='unprocessed';else if(row.status==='Half Day')key='half_day';else if(['Present','Late','OD','OnDuty','Duty'].includes(row.status))key='present';else if(row.status==='Absent')key='absent';else if(['CL','SL','EL','LOP','Leave','Comp-off'].includes(row.status))key='leave';else if(['Weekly Off','Holiday','WO','PH'].includes(row.status))key='off';
   for(const target of [daily,byShift.get(label),byDepartment.get(department)]){target[key]++;if(row?.is_late)target.late++;if(row?.status==='Present'&&(!row.clock_in||!row.clock_out))target.missing_punch++;}
   if(key==='absent'){if(!absentPeople.has(person.id))absentPeople.set(person.id,{employee_id:person.id,employee_code:person.emp_code,name:person.full_name,department,days:0});absentPeople.get(person.id).days++;}
  }
 }
 const rate=row=>({...row,recorded_absence_rate:row.present+row.absent?Math.round(row.absent/(row.present+row.absent)*10000)/100:null});
 const daily=[...byDay.values()].map(rate),total=empty();for(const d of daily)for(const key of Object.keys(total))total[key]+=d[key];
 return {from,to,total:rate(total),by_shift:[...byShift.values()].map(rate),by_department:[...byDepartment.values()].map(rate),daily,absent_employees:[...absentPeople.values()].sort((a,b)=>b.days-a.days),formula:'Saved absent / (present + absent). Half days, leave, off and unprocessed days are excluded; half days are reported separately.',common_absence_note:'A common-pool employee without a detected or rostered shift stays in the undetected bucket. No shift-specific absence is guessed from missing punches.'};
}
