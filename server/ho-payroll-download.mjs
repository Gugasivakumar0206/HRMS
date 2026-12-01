import {problem} from './store.mjs';
import {payrollRows} from './rules.mjs';
import {hoGeneration,snapshotPayrollRows,payrollUnits} from './ho-payroll-workbook.mjs';
import {suppliedSalary,suppliedDetailsHeader} from './supplied-payroll-layout.mjs';
import {payrollXlsx} from './payroll-xlsx.mjs';

// Read-only workbook generation: existing payroll is never regenerated or approved here.
export async function hoSalaryDownload(w,month,unit='all'){
 await w.permit('hr','payroll-run');
 const generation=await hoGeneration(w,month,unit),records=await w.all('module_records'),people=await w.all('employees'),departments=await w.all('departments'),rows=[],seen=new Set(),review=[];
 for(const record of records.filter(r=>r.module==='payroll-run'&&['Draft','Pending','Approved'].includes(r.status))){
  const payload=JSON.parse(record.payload);if(payload.month!==month)continue;
  for(const row of payload.rows.filter(r=>unit==='all'||r.payroll_unit===unit)){
   if(seen.has(Number(row.employee_id)))problem(409,'Duplicate employee in existing payroll runs. Review before downloading.');
   seen.add(Number(row.employee_id));rows.push({...row,run_id:record.id,payroll_status:record.status});
  }
 }
 const ready=generation.rows.filter(r=>!r.hold&&!seen.has(Number(r.employee_id)));
 if(ready.length){const calculated=await snapshotPayrollRows(w,payrollRows(people,{month,working_days:ready[0].working_days,confirmed:true,rows:ready}));for(const row of calculated.rows){seen.add(Number(row.employee_id));rows.push({...row,payroll_status:'Calculation review - payroll not submitted',run_id:null});}}
 for(const row of generation.rows)if(!seen.has(Number(row.employee_id)))review.push([row.employee_code,row.name,row.hold||'Not included']);
 if(!rows.length)problem(422,'No salary rows available for this month/unit. Check source approvals and readiness.');
 const allApproved=rows.every(r=>r.payroll_status==='Approved'),status=allApproved?'Approved payroll':'REVIEW - payroll approval not complete',net=rows.reduce((n,r)=>n+Math.round(Number(r.net)*100),0)/100;
 const sheets=[{name:'Overall salary',headerRow:3,title:status+' - '+month,header:['Payroll unit','Employee code','Employee','Month','Period days','Payable days','Fixed gross/rate','Earned salary','OT hours','OT rate/hour','OT amount','Other extra','Total deductions','Net salary','Payroll run','Payroll status'],rows:rows.map(r=>[r.payroll_unit_name||payrollUnits[r.payroll_unit],r.employee_code,r.name,month,r.working_days,r.paid_days,r.monthly_gross,r.earned,r.ot_hours||0,r.ot_hourly_rate||0,r.ot_amount||0,r.other_extra??0,r.deductions,r.net,r.run_id||'',r.payroll_status])}],details=[];
 for(const key of [...new Set(rows.map(r=>r.payroll_unit))]){const layout=suppliedSalary({month,rows:rows.filter(r=>r.payroll_unit===key)},people,departments,key);sheets.push({...layout,name:payrollUnits[key]||key,title:(payrollUnits[key]||key)+' - '+month+' - '+status});details.push(...layout.details);}
 sheets.push({name:'Period and OT details',header:suppliedDetailsHeader,rows:details});
 sheets.push({name:'Bank details review',headerRow:3,title:'Bank details review only - not a bank upload file',header:['Payroll unit','Employee code','Employee','Account holder','Account number','IFSC','Bank','Net salary','Required details','Payroll status'],rows:rows.map(r=>{const p=people.find(p=>Number(p.id)===Number(r.employee_id))||{},issues=[];if(!p.account_holder_name)issues.push('Account holder required');if(!/^\d{6,30}$/.test(p.account_no||''))issues.push('Valid account required');if(!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(p.ifsc_code||''))issues.push('Valid IFSC required');return [r.payroll_unit_name||payrollUnits[r.payroll_unit],r.employee_code,r.name,p.account_holder_name||'',String(p.account_no||''),p.ifsc_code||'',p.bank_name_custom||'',r.net,issues.join('; '),r.payroll_status];})});
 sheets.push({name:'Download status',header:['Item','Value'],rows:[['Payroll month',month],['Selection',unit==='all'?'All HO payroll units':payrollUnits[unit]],['Included salary rows',rows.length],['Net total',net],['Approval status',status],['Excluded profiles',review.length],['Effect','Read-only download. Existing payroll, approvals and payments unchanged.']]});
 if(review.length)sheets.push({name:'Excluded profiles',header:['Employee code','Employee','Reason'],rows:review});
 return {buffer:await payrollXlsx(sheets,{manualSource:rows.some(r=>r.rounding_policy)}),filename:'HO-'+month+'-'+(unit==='all'?'overall':unit)+'-'+(allApproved?'salary':'salary-review')+'.xlsx',rows:rows.length,net,allApproved};
}
