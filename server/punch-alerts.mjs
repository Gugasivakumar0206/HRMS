import {rosterForDate,rosterForEmployee} from './roster-selection.mjs';
import {day} from './rules.mjs';
import {onRoll,inService} from './workforce-tools.mjs';
import {payloadOf} from './shift-tools.mjs';
import {problem} from './store.mjs';
export function missingPunchAlerts({people,raw,attendance,shifts,records,series=[],now=Date.now()}){
 const today=day(),dates=[new Date(Date.parse(today)-86400000).toISOString().slice(0,10),today],alerts=[];
 for(const p of people.filter(onRoll))for(const date of dates){if(!inService(p,date))continue;const final=attendance.filter(a=>Number(a.emp_id)===Number(p.id)&&a.att_date===date);if(final.some(a=>['CL','SL','EL','LOP','OD','Comp-off','Weekly Off','Week Off','Holiday'].includes(a.status)))continue;
 const datedRoster=rosterForDate(p.id,date,records),roster=rosterForEmployee(p,date,records,series),weekday=new Date(date+'T12:00:00+05:30').toLocaleDateString('en-US',{weekday:'long',timeZone:'Asia/Kolkata'});
 if(!datedRoster&&(!['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].includes(p.weekoff)||p.weekoff===weekday))continue;
 const shift=shifts.find(s=>Number(s.id)===Number(roster?.shift_id||p.shift_id));if(!shift?.start_time||!shift?.end_time)continue;
 const start=Date.parse(date+'T'+String(shift.start_time).slice(0,5)+':00+05:30');let end=Date.parse(date+'T'+String(shift.end_time).slice(0,5)+':00+05:30');if(end<=start)end+=86400000;
 if(now<start+(Number(shift.grace_minutes||0)+5)*60000)continue;
 const all=raw.filter(r=>Number(r.emp_id)===Number(p.id)&&Date.parse(String(r.punch_time).replace(' ','T')+'+05:30')>=start-3600000&&Date.parse(String(r.punch_time).replace(' ','T')+'+05:30')<=Math.min(now,end+7200000)),ready=all.filter(r=>!r.import_hold),hasIn=ready.some(r=>r.direction==='IN')||final.some(a=>a.clock_in),hasOut=ready.some(r=>r.direction==='OUT')||final.some(a=>a.clock_out);
 let kind=!all.length&&!hasIn?'No punch':all.some(r=>r.import_hold)?'Punch review':!hasIn?'Missing IN':now>end+5*60000&&!hasOut?'Missing OUT':null;if(!kind)continue;
 const application=records.filter(r=>['requests','attendance-correction','manual-attendance'].includes(r.module)&&r.status==='Pending').map(r=>({id:r.id,p:payloadOf(r)})).filter(r=>(Number(r.p.employee_id)===Number(p.id)||r.p.employee_code===p.emp_code)&&(r.p.start_date||r.p.work_date)<=date&&(r.p.end_date||r.p.start_date||r.p.work_date)>=date).map(r=>r.id);
 alerts.push({id:'punch-alert-'+p.id+'-'+date+'-'+kind,employee_id:p.id,code:p.emp_code,name:p.full_name,date,kind,shift:shift.shift_name,pending_applications:application,message:kind+': '+p.full_name+' ('+p.emp_code+') · '+date+' · '+shift.shift_name+(application.length?' · application pending':''),created_at:date+' 00:00:00'});
 }return alerts;
}
export async function alertsFor(w){return missingPunchAlerts({people:await w.all('employees'),raw:await w.all('raw_punches'),attendance:await w.all('attendance'),shifts:await w.all('shift_timings'),records:await w.all('module_records'),series:await w.all('rotation_policies')});}
export function installPunchAlerts(app,{context,self}){
 app.get('/api/punch-alerts',async(req,res)=>{const w=await context(req);await w.permit('hr','onboarding');res.json({items:await alertsFor(w),note:'Alerts require an approved roster or an explicit weekly-off day and assigned shift. No punch is a review alert, not automatic Absent. Refreshed while the app is open; external SMS/push is not configured.'});});
 app.get('/api/self/punch-alerts',async(req,res)=>{const w=await context(req),p=await self(w);res.json({items:(await alertsFor(w)).filter(r=>Number(r.employee_id)===Number(p.id))});});
}
