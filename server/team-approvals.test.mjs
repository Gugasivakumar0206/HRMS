import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {pool,rows} from './db.mjs';
import {read,write,insert,transact,version,operationalSchema} from './store.mjs';
import {Workflows} from './workflows.mjs';
import {teamRequest,teamContext} from './team-approvals.mjs';
async function run(work){await operationalSchema();const users=await rows('_registry','users'),creator=users.find(u=>u.role==='Developer'&&u.status==='Active'),reviewer=users.find(u=>u.role==='SuperAdmin'&&u.status==='Active');return transact('akshara_ho',creator,async db=>{
 const w=new Workflows('akshara_ho',creator,db),[manager,employee,outsider]=(await w.all('employees')).filter(p=>p.status==='Active').slice(0,3);
 await write(db,w.scope,'employees',{...manager,is_hod:'1',reporting_to_emp_id:null},creator,'rollback_fixture');await write(db,w.scope,'employees',{...employee,is_hod:'0',reporting_to_emp_id:manager.id},creator,'rollback_fixture');await write(db,w.scope,'employees',{...outsider,is_hod:'0',reporting_to_emp_id:null},creator,'rollback_fixture');
 const account=await insert(db,'_registry','users',{name:'Rollback HOD',role:'Employee',workspace_key:w.scope,employee_id:manager.id,status:'Active'},creator,'rollback_fixture'),hod=new Workflows(w.scope,account,db),hr=new Workflows(w.scope,reviewer,db);
 hod.permit=async(area,module,action)=>{if(area!=='hr'||!['requests','advances'].includes(module)||action!=='review')throw Object.assign(new Error('Outside team'),{status:403});};
 await work({w,hr,hod,manager,employee,outsider,account,creator,reviewer,db});
 },{rollback:true});}
test('HR on behalf request reaches HOD then HR; no attendance is posted before final approval',()=>run(async({w,hr,hod,employee,reviewer})=>{
 const r=await w.saveRegister('hr','requests',{employee_code:employee.emp_code,request_type:'OD',start_date:'2032-01-05',end_date:'2032-01-05',reason:'Rollback HR on behalf',reviewer_id:reviewer.id});assert.equal(r.payload._approval.stages[0].kind,'hod');assert.equal((await teamRequest(hod,r.id)).id,r.id);
 await assert.rejects(()=>hr.decide(r.id,{version:r.version,decision:'Approved',remarks:'Wrong stage'}),e=>e.status===403);
 const next=await hod.decide(r.id,{version:r.version,decision:'Approved',remarks:'Team verified'});assert.equal(next.status,'Pending');assert.ok(!(await w.all('attendance')).some(a=>a.emp_id===employee.id&&a.att_date==='2032-01-05'));
 await assert.rejects(()=>hod.decide(r.id,{version:next.version,decision:'Approved',remarks:'Cannot finalize'}),e=>e.status===403);
 const approved=await hr.decide(r.id,{version:next.version,decision:'Approved',remarks:'HR final'});assert.equal(approved.status,'Approved');assert.equal((await w.all('attendance')).find(a=>a.emp_id===employee.id&&a.att_date==='2032-01-05').status,'OD');
}));
test('advance HOD rejection and changed team assignment cannot bypass ownership',()=>run(async({w,hod,employee,outsider,reviewer,db,creator})=>{
 const input={employee_code:employee.emp_code,advance_type:'Advance',amount:500,recovery_amount:100,reason:'Rollback advance',reviewer_id:reviewer.id};const r=await w.saveRegister('hr','advances',input);assert.equal((await hod.decide(r.id,{version:r.version,decision:'Rejected',remarks:'Not eligible at this time'})).status,'Rejected');
 const moved=await w.saveRegister('hr','advances',input);await write(db,w.scope,'employees',{...await w.employee(employee.id),reporting_to_emp_id:null},creator,'rollback_fixture');await assert.rejects(()=>teamRequest(hod,moved.id),e=>e.status===403);
 const other=await w.saveRegister('hr','advances',{...input,employee_code:outsider.emp_code});await assert.rejects(()=>teamRequest(hod,other.id),e=>e.status===403);
}));
test('profile HOD setup is approval gated, reporting cycles fail and missing HOD login blocks submission',()=>run(async({w,hr,hod,manager,employee,account,reviewer,db,creator})=>{
 await assert.rejects(()=>w.referenceTargets({reporting_to_emp_id:employee.id},manager.id),e=>e.status===422);
 const change=await w.profileChange(employee.id,{version:version(await w.employee(employee.id)),changes:{is_hod:'1'},reason:'HOD assignment',reviewer_id:reviewer.id});assert.equal((await w.employee(employee.id)).is_hod,'0');await hr.decide(change.id,{version:change.version,decision:'Approved',remarks:'HR assigned'});assert.equal((await w.employee(employee.id)).is_hod,'1');
 await write(db,'_registry','users',{...account,status:'Pending'},creator,'rollback_fixture');await assert.rejects(()=>w.saveRegister('hr','advances',{employee_code:employee.emp_code,amount:500,reason:'Missing HOD account',reviewer_id:reviewer.id}),e=>e.status===422);
 const wrong=new Workflows('adisankara',hod.actor,db);await assert.rejects(()=>teamContext(wrong),e=>e.status===403);
}));
after(()=>pool.end());
