import {insert,version,stamp,problem} from './store.mjs';
import {validMonth} from './validation.mjs';
import {superFlow} from './workforce-tools.mjs';
import {overtimePay} from './payroll-ot.mjs';
export const hoSnapshotTables=['employees','salary_structures','salary_assignments','payroll_rate_inputs','ho_payroll_allocations','ho_month_inputs','departments','admin_masters','module_records'];
export async function hoSnapshot(w){const values={};for(const t of hoSnapshotTables)values[t]=t==='module_records'?(await w.all(t)).filter(r=>r.module==='payroll-run'&&r.status==='Approved'):await w.all(t);return values;}
export function monthInput(input){
 const get=(key,max)=>{const v=input[key];if(v===null||v===undefined||v==='')problem(422,'Enter '+key.replaceAll('_',' ')+'; use 0 only when confirmed.');const n=Number(v);if(!Number.isFinite(n)||n<0||n>max||!/^\d+(\.\d{1,2})?$/.test(String(n)))problem(422,'Invalid '+key.replaceAll('_',' '));return n;};
 const working=get('working_days',31),paid=get('paid_days',31);if(working<1||paid>working)problem(422,'Check working days and payable days.');
 const extra=get('extra',10000000),lines=['Advance recovery','PF employee','ESI employee','TDS','Food subsidy','Other'].map((type,i)=>({type,amount:get(['advance','pf','esi','tds','food','other'][i],10000000),reference:String(input.reference||'').trim()})).filter(d=>d.amount>0),ot=overtimePay(input);
 if(!String(input.reference||'').trim())problem(422,'Enter the approved attendance / payroll reference or reason.');
 return {month:input.month,working_days:working,paid_days:paid,extra,...ot,deduction_lines:lines,reference:String(input.reference).trim().slice(0,1000)};
}
export async function monthEntryPreview(w,input){
 await w.permit('hr','onboarding','create');if(w.scope!=='akshara_ho'||!validMonth(input.month))problem(422,'Select HO and a valid payroll month.');
 const data=await hoSnapshot(w),person=data.employees.find(p=>Number(p.id)===Number(input.employee_id)&&['Active','Rejoined'].includes(p.status));if(!person)problem(422,'Choose an active HO employee.');
 if(data.module_records.some(r=>JSON.parse(r.payload).month===input.month&&JSON.parse(r.payload).rows.some(p=>Number(p.employee_id)===Number(person.id))))problem(409,'Approved payroll locks this employee/month.');
 const category=String(input.category||'').trim();if(category.length>100||category==='Category pending')problem(422,'Enter a confirmed employee category.');const changes={};if(category&&category!==person.category)changes.category=category;
 const monthly=monthInput(input),rows=[{employee_id:person.id,code:person.emp_code,name:person.full_name,changes,department:null,allocation:null,salary:null,monthly}];
 return {month:input.month,rows,masters:[],snapshot_version:version(data),source_version:version({rows,data}),source:'HR entered monthly days, deductions and OT'};
}
export function installHOMonthEntry(app,{context,mutation}){
 app.post('/api/ho-workbook/monthly-preview',async(req,res)=>res.json(await monthEntryPreview(await context(req),req.body)));
 app.post('/api/ho-workbook/monthly-submit',mutation(async(w,req)=>{const p=await monthEntryPreview(w,req.body);if(req.body.confirmed!==true||p.source_version!==req.body.source_version)problem(409,'Review a fresh monthly input preview.');p._approval=await superFlow(w,req.body);const r=await insert(w.db,w.scope,'module_records',{area:'hr',module:'ho-workbook-import',status:'Pending',payload:JSON.stringify(p),created_by:w.actor.id,created_at:stamp(),updated_at:stamp()},w.actor,'ho_month_entry_submitted');await w.notify(p._approval.stages[0].user_id,'HO monthly input #'+r.id+' needs approval.');return w.publicRecord(r);}));
}
