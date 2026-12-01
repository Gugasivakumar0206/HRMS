import {version,insert,stamp,problem} from './store.mjs';
import {hoSnapshot} from './ho-month-entry.mjs';
import {validateStructure,splitSalary} from './bonus-tools.mjs';
import {superFlow} from './workforce-tools.mjs';
export async function stageHOSource(w,input){
 await w.permit('hr','onboarding','create');if(w.scope!=='akshara_ho'||input.month!=='2026-11'||!Array.isArray(input.rows))problem(422,'This source package is for HO November 2026.');
 const sourceHash=version(input),existing=(await w.all('module_records')).find(r=>r.module==='ho-workbook-import'&&['Pending','Approved'].includes(r.status)&&JSON.parse(r.payload).source_package_hash===sourceHash);if(existing)return {record_id:existing.id,status:existing.status,already_staged:true};
 const data=await hoSnapshot(w),people=data.employees,rows=[],held=[...(input.review||[])];
 for(const source of input.rows){const matches=people.filter(p=>p.emp_code===source.code&&p.full_name===source.name&&['Active','Rejoined'].includes(p.status));if(matches.length!==1){held.push({code:source.code,reason:'Profile identity did not match current server'});continue;}const p=matches[0],changes={};
  // All changes remain proposals until independent SuperAdmin approval.
  for(const [key,value] of Object.entries(source.changes||{})){
   if(!['machine_id','phone','account_no','ifsc_code','account_holder_name','bank_name_custom','bank_branch','designation','category','doj'].includes(key))problem(422,'Unexpected source field');
   if(key==='machine_id'){
    if(!/^\d+$/.test(String(value))||people.some(e=>e.id!==p.id&&['Active','Rejoined'].includes(e.status)&&String(e.machine_id||'')===String(value))){held.push({code:p.emp_code,reason:'Machine ID is shared or non-numeric'});continue;}
    if(String(p.machine_id||'')!==String(source.expected_machine_id||'')){held.push({code:p.emp_code,reason:'Server Machine ID changed; retain current value'});continue;}
   }else if(p[key]&&p[key]!=='Category pending'&&String(p[key])!==String(value)){held.push({code:p.emp_code,reason:'Server already has '+key+'; retain current value'});continue;}
   if(key==='account_no'&&!/^\d{6,30}$/.test(String(value)))problem(422,'Invalid bank account in source');
   if(key==='ifsc_code'&&!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(value)))problem(422,'Invalid IFSC in source');
   if(String(p[key]??'')!==String(value))changes[key]=value;
  }
  let salary=source.salary,allocation=source.allocation,department=source.department;
  const currentRate=data.payroll_rate_inputs.filter(r=>Number(r.employee_id)===Number(p.id)&&r.month===input.month).sort((a,b)=>b.id-a.id)[0];
  if(currentRate){if(salary&&(Number(currentRate.rate)!==Number(salary.gross)||currentRate.wage_basis!==salary.basis)){held.push({code:p.emp_code,reason:'Existing confirmed salary differs; retained'});salary=null;}else if(data.salary_assignments.some(a=>Number(a.employee_id)===Number(p.id)&&a.effective_from<=input.month+'-31'))salary=null;}
  if(salary){if(!(Number(salary.gross)>0)||salary.basis!=='Monthly'||salary.effective_from!=='2026-11-01')problem(422,'Invalid confirmed salary source');if(salary.components){const structure=validateStructure({name:'Source split',components:salary.components});splitSalary(structure,salary.gross);}}
  const currentAllocation=data.ho_payroll_allocations.filter(r=>Number(r.employee_id)===Number(p.id)&&r.effective_month<=input.month).sort((a,b)=>b.id-a.id)[0];
  if(currentAllocation){if(allocation&&currentAllocation.payroll_unit!==allocation.payroll_unit)held.push({code:p.emp_code,reason:'Current payroll unit differs; retained'});allocation=null;}
  if(allocation&&!['akshara_ho','aks_spin1','aks_spin2','adisankara','aks_papers','rudra1','rudra2','aruldevi'].includes(allocation.payroll_unit))problem(422,'Invalid payroll unit');
  if(p.dept_id)department=null;
  if(data.module_records.some(r=>JSON.parse(r.payload).month===input.month&&JSON.parse(r.payload).rows.some(x=>Number(x.employee_id)===Number(p.id)))){held.push({code:p.emp_code,reason:'Approved November payroll exists; source salary/allocation held'});salary=null;allocation=null;}
  if(Object.keys(changes).length||salary||allocation||department)rows.push({employee_id:p.id,code:p.emp_code,name:p.full_name,changes,department,allocation,salary,monthly:null,source_refs:{banks:source.bank_sources,salary:source.salary_sources}});
 }
 if(!rows.length)return {rows:0,held,notice:'No new source inputs to stage.'};
 const payload={month:input.month,source:input.source,source_package_hash:sourceHash,rows,masters:[],snapshot_version:version(data),review_holds:held};payload._approval=await superFlow(w,input);
 const record=await insert(w.db,w.scope,'module_records',{area:'hr',module:'ho-workbook-import',status:'Pending',payload:JSON.stringify(payload),created_by:w.actor.id,created_at:stamp(),updated_at:stamp()},w.actor,'ho_confirmed_source_staged');await w.notify(payload._approval.stages[0].user_id,'HO verified source update #'+record.id+' needs approval.');
 return {record_id:record.id,status:'Pending',profiles:rows.length,machine_ids:rows.filter(r=>r.changes.machine_id).length,bank_updates:rows.filter(r=>r.changes.account_no||r.changes.ifsc_code||r.changes.account_holder_name||r.changes.bank_name_custom).length,salary_rows:rows.filter(r=>r.salary).length,allocations:rows.filter(r=>r.allocation).length,held_profiles:held.length};
}
