import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {pool,rows} from './db.mjs';
import {operationalSchema,read,transact,version,write,insert,stamp} from './store.mjs';
import {Workflows} from './workflows.mjs';
import {payrollRows,fields} from './rules.mjs';
let creator,reviewer,unitAdmin;
before(async()=>{await operationalSchema();const users=await rows('_registry','users');creator=users.find(u=>u.role==='Developer'&&u.status==='Active');reviewer=users.find(u=>u.role==='SuperAdmin'&&u.status==='Active');unitAdmin=users.find(u=>u.role==='CompanyAdmin'&&u.workspace_key==='akshara_ho'&&u.status==='Active');assert.ok(creator&&reviewer&&unitAdmin);});
after(()=>pool.end());
const run=work=>transact('akshara_ho',creator,db=>work(new Workflows('akshara_ho',creator,db),new Workflows('akshara_ho',reviewer,db),db),{rollback:true});
const review=(w,r,decision='Approved')=>w.decide(r.id,{decision,version:r.version,remarks:'Automated local transaction test'});
test('only SuperAdmin allocates budget and a separate assigned reviewer can approve it',()=>run(async(w,approver)=>{const payload={expense_head:'Trial head',department:'HR',start_date:'2030-01-01',end_date:'2030-01-31',amount:1000,reviewer_id:creator.id};await assert.rejects(()=>w.saveRegister('admin','budgets',payload),e=>e.status===403);const request=await approver.saveRegister('admin','budgets',payload);await assert.rejects(()=>review(approver,request),e=>e.status===403);const approved=await review(w,request);assert.equal(approved.status,'Approved');}));
test('profile submit preserves master; assigned approval applies; self, wrong reviewer and duplicate decisions are rejected',()=>run(async(w,approver,db)=>{
 const employee=(await w.all('employees')).find(p=>p.status==='Active'),original=version(employee);
 const request=await w.profileChange(employee.id,{changes:{phone:'LOCAL-TEST-PHONE'},version:original,reason:'Local rollback verification',reviewer_id:reviewer.id});
 assert.equal(version(await w.employee(employee.id)),original);
 await assert.rejects(()=>w.profileChange(employee.id,{changes:{phone:'ANOTHER'},version:original,reason:'Duplicate test',reviewer_id:reviewer.id}),e=>e.status===409);
 await assert.rejects(()=>review(w,request),e=>e.status===403);
 await assert.rejects(()=>review(new Workflows('akshara_ho',unitAdmin,db),request),e=>e.status===403);
 const decided=await review(approver,request);assert.equal(decided.status,'Approved');assert.equal((await w.employee(employee.id)).phone,'LOCAL-TEST-PHONE');
 await assert.rejects(()=>review(approver,decided),e=>e.status===409);
 assert.equal(version((await rows('akshara_ho','employees',db)).find(p=>p.id===employee.id)),original);
}));
test('rejection preserves master and stale submissions fail',()=>run(async(w,approver)=>{
 const person=(await w.all('employees')).find(p=>p.status==='Active'),old=version(person);
 await assert.rejects(()=>w.profileChange(person.id,{changes:{phone:'TEST'},version:'stale',reason:'Test',reviewer_id:reviewer.id}),e=>e.status===409);
 const request=await w.profileChange(person.id,{changes:{phone:'TEST'},version:old,reason:'Test',reviewer_id:reviewer.id});await review(approver,request,'Rejected');assert.equal(version(await w.employee(person.id)),old);
}));
test('draft edit and onboarding approval generate codes without modifying an existing employee',()=>run(async(w,approver)=>{
 const count=(await w.all('employees')).length,site=(await w.all('units'))[0];assert.ok(site);
 const draft=await w.saveRegister('hr','onboarding',{full_name:'Local rollback test'},{draft:true});assert.equal(draft.status,'Draft');
 const submitted=await w.saveRegister('hr','onboarding',{full_name:'Local rollback test',unit_id:Number(site.id),category:'Staff',weekoff:'Friday',pf_eligible:'0',esi_eligible:'0',asset_requests:[{kind:'EDP',requirement:'Laptop'},{kind:'General',requirement:'Access card'}],reviewer_id:reviewer.id},{id:draft.id,expectedVersion:draft.version});
 assert.match(submitted.payload.emp_code,/^HO-S-\d+$/);assert.equal((await w.all('employees')).length,count);
 await review(approver,submitted);assert.equal((await w.all('employees')).length,count+1);
 const newEmployee=(await w.all('employees')).find(p=>p.full_name==='Local rollback test'),requests=(await w.all('asset_assignments')).filter(r=>Number(r.employee_id)===Number(newEmployee.id));assert.equal(requests.length,2);assert.ok(requests.every(r=>r.status==='Requested'));assert.equal(newEmployee.asset_requests,undefined);assert.equal(newEmployee.weekoff,'Friday');
}));
test('approved OD posts attendance once and conflicts stop approval',()=>run(async(w,approver)=>{
 const person=(await w.all('employees')).find(p=>p.status==='Active'),payload={employee_code:person.emp_code,request_type:'OD',start_date:'2030-01-03',end_date:'2030-01-03',reason:'Test',reviewer_id:reviewer.id};
 const request=await w.saveRegister('hr','requests',payload);await review(approver,request);
 assert.equal((await w.all('attendance')).find(a=>a.emp_id===person.id&&a.att_date==='2030-01-03').status,'OD');
 const conflict=await w.saveRegister('hr','requests',payload);await assert.rejects(()=>review(approver,conflict),e=>e.status===409);
}));
test('attendance correction requires approval and detects competing corrections',()=>run(async(w,approver)=>{
 const person=(await w.all('employees')).find(p=>p.status==='Active'),input={employee_code:person.emp_code,work_date:'2030-01-04',status:'Present',clock_in:'09:00',clock_out:'18:30',reason:'Test',reviewer_id:reviewer.id};
 const first=await w.correction(input),second=await w.correction({...input,clock_out:'18:00'});
 assert.ok(!(await w.all('attendance')).some(a=>a.emp_id===person.id&&a.att_date===input.work_date));await review(approver,first);
 await assert.rejects(()=>review(approver,second),e=>e.status===409);
}));
test('stock cannot become negative through approval',()=>run(async(w,approver)=>{
 const payload={item:'LOCAL-TEST-ITEM',location:'LOCAL-TEST-STORE',uom:'Nos',event_date:'2030-01-01',quantity:2,reviewer_id:reviewer.id};
 const issue=await w.saveRegister('admin','stock',{...payload,movement:'Issue'});await assert.rejects(()=>review(approver,issue),e=>e.status===422);
 const receipt=await w.saveRegister('admin','stock',{...payload,movement:'Receipt'});await review(approver,receipt);await review(approver,issue);
}));
test('payroll cents, payable days and whole-rupee rounding are enforced',()=>run(async(w,approver)=>{
 const person=(await w.all('employees')).find(p=>p.status==='Active'),values={month:'2030-01',working_days:26,confirmed:true,rows:[{employee_id:person.id,gross:26000.99,paid_days:13,extra:1.5,deductions:2}],reviewer_id:reviewer.id};
 const p=payrollRows([person],values);assert.equal(p.rows[0].net,13000);assert.throws(()=>payrollRows([person],{...values,rows:[{...values.rows[0],paid_days:27}]}));
 const request=await w.saveRegister('hr','payroll-run',values);assert.equal((await review(approver,request)).status,'Approved');
 const duplicate=await w.saveRegister('hr','payroll-run',values);await assert.rejects(()=>review(approver,duplicate),e=>e.status===409);
}));
test('sequential routes require the next assigned actor',()=>run(async(w,approver,db)=>{
 await insert(db,'akshara_ho','admin_masters',{workspace_key:'akshara_ho',type:'Approval route',name:'hr/feedback',details:JSON.stringify({stages:[{label:'Unit',user_id:unitAdmin.id},{label:'Group',user_id:reviewer.id}]})},creator);
 const person=(await w.all('employees')).find(p=>p.status==='Active');const request=await w.saveRegister('hr','feedback',{employee_code:person.emp_code,subject:'Test',message:'Local rollback test'});
 await assert.rejects(()=>review(approver,request),e=>e.status===403);const next=await review(new Workflows('akshara_ho',unitAdmin,db),request);assert.equal(next.status,'Pending');assert.equal((await review(approver,next)).status,'Approved');
}));
test('validation rejects invalid bank details and impossible dates',()=>{
 const def=['','',{account_no:'Account',ifsc_code:'IFSC',dob:'Birth date'},[]];assert.throws(()=>fields({account_no:'ABC'},def));assert.throws(()=>fields({ifsc_code:'INVALID'},def));assert.throws(()=>fields({dob:'2026-02-30'},def));
});
test('leave opening allocation and approved CL debit are atomic',()=>run(async(w,approver)=>{
 const person=(await w.all('employees')).find(p=>p.status==='Active');
 const old=Number(person.cl_balance||0),allocation=await w.saveRegister('hr','leave-balance-adjustment',{employee_code:person.emp_code,leave_type:'CL',movement:'Credit',amount:3,event_date:'2030-03-01',reason:'Opening test',reviewer_id:reviewer.id});
 await review(approver,allocation);assert.equal(Number((await w.employee(person.id)).cl_balance),old+3);
 const request=await w.saveRegister('hr','requests',{employee_code:person.emp_code,request_type:'Leave',leave_type:'CL',start_date:'2030-03-01',end_date:'2030-03-02',reason:'Leave test',reviewer_id:reviewer.id});await review(approver,request);assert.equal(Number((await w.employee(person.id)).cl_balance),old+1);
}));
test('spinning application measurements are mandatory and unknown fields are rejected',()=>run(async(w,approver,db)=>{
 const spinning=new Workflows('adisankara',creator,db);
 await assert.rejects(()=>spinning.application({},true),e=>e.status===422);
 await assert.rejects(()=>spinning.application({height_cm:500,weight_kg:50},true),e=>e.status===422);
 await assert.rejects(()=>spinning.application({arbitrary_payroll_override:'1'}),e=>e.status===422);
 assert.equal((await spinning.application({height_cm:170,weight_kg:65},true)).height_cm,'170');
}));
test('saved punch preview handles grace and missing exits, then posts only after approval',()=>run(async(w,approver,db)=>{
 const person=(await w.all('employees')).find(p=>p.status==='Active'),shift=await insert(db,'akshara_ho','shift_timings',{shift_name:'Test day',start_time:'09:00',end_time:'18:30',grace_minutes:15,is_overnight:0},creator);
 await write(db,'akshara_ho','employees',{...person,shift_id:shift.id},creator,'test_fixture');
 for(const time of ['2030-05-01 09:10:00','2030-05-01 18:30:00','2030-05-02 09:20:00'])await insert(db,'akshara_ho','raw_punches',{emp_id:person.id,employee_code:person.emp_code,punch_time:time,direction:'UNKNOWN'},creator,'test_fixture');
 const preview=await w.punchPreview({from:'2030-05-01',to:'2030-05-02'});assert.equal(preview.rows.length,2);assert.equal(preview.rows[0].is_late,0);assert.equal(preview.rows[1].late_minutes,20);assert.equal(preview.rows[1].result,'Exit punch missing');
 const request=await w.submitPunchRun({...preview,confirmed:true,reviewer_id:reviewer.id});assert.equal(request.payload.rows.length,1);assert.equal(request.payload.exception_rows.length,1);assert.ok(!(await w.all('attendance')).some(a=>a.emp_id===person.id&&a.att_date==='2030-05-01'));await review(approver,request);assert.equal((await w.all('attendance')).find(a=>a.emp_id===person.id&&a.att_date==='2030-05-01').clock_out,'18:30');assert.ok(!(await w.all('attendance')).some(a=>a.emp_id===person.id&&a.att_date==='2030-05-02'));
}));
test('source import holds cannot become attendance through fixed or common punch processing',()=>run(async(w,approver,db)=>{
 const person=(await w.all('employees')).find(p=>p.status==='Active'),shift=await insert(db,w.scope,'shift_timings',{shift_name:'Review fixture',start_time:'08:00',end_time:'16:00'},creator);
 await write(db,w.scope,'employees',{...person,shift_id:shift.id},creator,'rollback_fixture');
 await insert(db,w.scope,'raw_punches',{emp_id:person.id,employee_code:person.emp_code,punch_time:'2031-11-01 08:00:00.000',direction:'IN',import_hold:'Future source punch timestamp'},creator,'rollback_fixture');
 const preview=await w.punchPreview({from:'2031-11-01',to:'2031-11-01'});assert.equal(preview.rows.length,0);assert.ok(preview.holds.some(h=>h.reason.includes('Future source')));
}));
test('overnight punches belong to the previous shift day and stale previews are blocked',()=>run(async(w,approver,db)=>{
 const person=(await w.all('employees')).find(p=>p.status==='Active'),shift=await insert(db,'akshara_ho','shift_timings',{shift_name:'Test night',start_time:'22:00',end_time:'06:00',grace_minutes:10,is_overnight:1},creator);
 await write(db,'akshara_ho','employees',{...person,shift_id:shift.id},creator,'test_fixture');
 for(const [time,direction] of [['2030-06-01 22:05:00','IN'],['2030-06-02 06:00:00','OUT']])await insert(db,'akshara_ho','raw_punches',{emp_id:person.id,employee_code:person.emp_code,punch_time:time,direction},creator,'test_fixture');
 const preview=await w.punchPreview({from:'2030-06-01',to:'2030-06-01'});assert.equal(preview.rows.length,1);assert.equal(preview.rows[0].clock_out,'06:00');assert.equal(preview.rows[0].date,'2030-06-01');
 await assert.rejects(()=>w.submitPunchRun({...preview,preview_version:'stale',confirmed:true,reviewer_id:reviewer.id}),e=>e.status===409);
 const request=await w.submitPunchRun({...preview,confirmed:true,reviewer_id:reviewer.id});await write(db,'akshara_ho','shift_timings',{...shift,grace_minutes:0},creator,'test_fixture');await assert.rejects(()=>review(approver,request),e=>e.status===409);
}));
