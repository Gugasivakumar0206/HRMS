import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {pool,rows} from './db.mjs';
import {transact,operationalSchema,write,version} from './store.mjs';
import {Workflows} from './workflows.mjs';
import {attendanceView} from './attendance-view.mjs';
test('manual marking is SuperAdmin-only, preserves attendance until approval, stores half-day credit and detects stale requests',async()=>{
 await operationalSchema();const users=await rows('_registry','users'),creator=users.find(u=>u.role==='Developer'&&u.status==='Active'),reviewer=users.find(u=>u.role==='SuperAdmin'&&u.status==='Active'),other=users.find(u=>u.role==='CompanyAdmin'&&u.workspace_key==='akshara_ho'&&u.status==='Active');
 await transact('akshara_ho',creator,async db=>{
  const w=new Workflows('akshara_ho',creator,db),superAdmin=new Workflows(w.scope,reviewer,db),companyAdmin=new Workflows(w.scope,other,db),person=(await w.all('employees')).find(p=>p.status==='Active'),input={employee_code:person.emp_code,work_date:'2026-11-02',status:'Half Day',reason:'Manual HR marking test',reviewer_id:reviewer.id};
  const before=version((await w.all('attendance')).find(a=>a.emp_id===person.id&&a.att_date===input.work_date)||null);
  await assert.rejects(()=>w.saveRegister('hr','manual-attendance',{...input,reviewer_id:other.id}),e=>e.status===422);
  await assert.rejects(()=>w.saveRegister('hr','manual-attendance',{...input,status:'Invalid'}),e=>e.status===422);
  await assert.rejects(()=>w.saveRegister('hr','manual-attendance',{...input,work_date:'2099-01-01'}),e=>e.status===422);
  const r=await w.saveRegister('hr','manual-attendance',input),competing=await w.saveRegister('hr','manual-attendance',{...input,status:'Present'});assert.equal(r.payload._approval.stages[0].user_id,reviewer.id);assert.equal(version((await w.all('attendance')).find(a=>a.emp_id===person.id&&a.att_date===input.work_date)||null),before);
  await assert.rejects(()=>companyAdmin.decide(r.id,{version:r.version,decision:'Approved',remarks:'Not authorized'}),e=>e.status===403);
  await superAdmin.decide(r.id,{version:r.version,decision:'Approved',remarks:'Verified half day'});const row=(await w.all('attendance')).find(a=>a.emp_id===person.id&&a.att_date===input.work_date);assert.equal(row.status,'Half Day');assert.equal(row.day_credit,0.5);assert.equal(row.clock_in,null);
  await assert.rejects(()=>superAdmin.decide(competing.id,{version:competing.version,decision:'Approved',remarks:'Stale mark'}),e=>e.status===409);
  const timed={...input,work_date:'2026-11-03',status:'Present',clock_in:'09:05',clock_out:'18:35',reason:'Verified manual IN/OUT'};
  const submitted=await w.saveRegister('hr','manual-attendance',timed);
  assert.equal(submitted.status,'Pending');
  const unchanged=(await w.all('attendance')).find(a=>Number(a.emp_id)===Number(person.id)&&a.att_date===timed.work_date);
  assert.ok(!unchanged||unchanged.clock_in!==timed.clock_in);
  await superAdmin.decide(submitted.id,{version:submitted.version,decision:'Approved',remarks:'Times verified'});
  const saved=(await w.all('attendance')).find(a=>Number(a.emp_id)===Number(person.id)&&a.att_date===timed.work_date);assert.equal(saved.clock_in,'09:05');assert.equal(saved.clock_out,'18:35');
  const view=attendanceView({employees:[person],attendance:[saved],raw:[],from:timed.work_date,to:timed.work_date});assert.equal(view.items[0].cells[timed.work_date].clock_span_hours,9.5);assert.equal(view.items[0].cells[timed.work_date].status,'Present');
  await assert.rejects(()=>w.saveRegister('hr','requests',{employee_code:person.emp_code,request_type:'Leave',leave_type:'LOP',start_date:'2026-11-04',end_date:'2026-11-03',reason:'Invalid range',reviewer_id:reviewer.id}),e=>e.status===422);
  let leave=await w.saveRegister('hr','requests',{employee_code:person.emp_code,request_type:'Leave',leave_type:'LOP',start_date:'2026-11-04',end_date:'2026-11-04',reason:'HR register leave entry',reviewer_id:reviewer.id});
  assert.equal(leave.status,'Pending');assert.ok(!(await w.all('attendance')).some(a=>Number(a.emp_id)===Number(person.id)&&a.att_date==='2026-11-04'));
  for(const stage of leave.payload._approval.stages){const actor=users.find(u=>Number(u.id)===Number(stage.user_id));assert.ok(actor);leave=await new Workflows(w.scope,actor,db).decide(leave.id,{version:leave.version,decision:'Approved',remarks:'Verified register leave'});}
  const postedLeave=(await w.all('attendance')).find(a=>Number(a.emp_id)===Number(person.id)&&a.att_date==='2026-11-04');assert.equal(postedLeave.status,'LOP');assert.ok(!postedLeave.clock_in&&!postedLeave.clock_out);
 },{rollback:true});
});
after(()=>pool.end());
