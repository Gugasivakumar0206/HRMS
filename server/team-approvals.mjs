import {problem} from './store.mjs';
export async function reportingHod(w,employee){
 if(!employee?.reporting_to_emp_id)return null;
 const manager=(await w.all('employees')).find(p=>Number(p.id)===Number(employee.reporting_to_emp_id));
 if(!manager||String(manager.is_hod)!=='1')return null;
 if(!['Active','Rejoined'].includes(manager.status))problem(422,'Reporting HOD is inactive. HR must update the assignment.');
 const accounts=(await w.all('users','_registry')).filter(u=>u.role==='Employee'&&u.workspace_key===w.scope&&Number(u.employee_id)===Number(manager.id)&&u.status==='Active');
 if(accounts.length!==1)problem(422,'Reporting HOD needs one active linked employee portal account. Ask HR to verify it.');
 if(Number(accounts[0].id)===Number(w.actor.id))problem(422,'The submitter cannot review this employee request. Ask another HR user to submit.');
 return {employee_id:Number(manager.id),user_id:Number(accounts[0].id),label:'HOD · '+manager.full_name};
}
export async function teamContext(w){
 if(w.actor.role!=='Employee'||w.actor.workspace_key!==w.scope||!w.actor.employee_id)problem(403,'A linked employee HOD account is required.');
 const manager=await w.employee(w.actor.employee_id);if(String(manager.is_hod)!=='1'||!['Active','Rejoined'].includes(manager.status))problem(403,'HOD assignment is required.');
 return {manager,members:(await w.all('employees')).filter(p=>Number(p.id)!==Number(manager.id)&&Number(p.reporting_to_emp_id)===Number(manager.id)&&['Active','Rejoined'].includes(p.status))};
}
export async function teamRequest(w,id){
 const {members}=await teamContext(w),record=await w.record(id),p=JSON.parse(record.payload);
 if(!['requests','advances'].includes(record.module)||!members.some(e=>Number(e.id)===Number(p.employee_id)))problem(403,'This request is outside your current direct team.');
 const next=p._approval?.stages?.[p._approval?.history?.length||0];if(record.status!=='Pending'||next?.kind!=='hod'||Number(next.user_id)!==Number(w.actor.id))problem(403,'This request is not awaiting your HOD decision.');
 return record;
}
