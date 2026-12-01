import {sourceRounding,sourceOvertime} from './november-salary-calculation.mjs';
import {overtimePay} from './payroll-ot.mjs';
import {validDay,validMonth} from './validation.mjs';
import {problem} from './store.mjs';
import {deductionLines} from './payroll-deductions.mjs';
export const day=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
export const numeric=new Set(['rotation_start_index','residual_value','useful_life_months','amount','quantity','basic_salary','approved_hours','recovery_amount','previous_wage','revised_wage','offered_wage','rent','eb_amount','company_share','employee_share','normal_hours','break_minutes','rate','hour_limit','duration_hours','grace_minutes','headcount','height_cm','weight_kg','meter','on_roll','present','absent','leave','od','opening_meter','closing_meter']);
export const ids=new Set(['bank_master_id','rotation_series_id','unit_id','rule_id','dept_id','shift_id','reporting_to_emp_id']);
export const enums={employment_stage:['Probation','Confirmed','Trainee','Contract'],on_roll:['0','1'],is_hod:['0','1'],request_type:['Leave','Permission','OD','Comp-off'],leave_type:['CL','SL','EL','LOP'],wage_type:['Monthly','Daily','Weekly'],gender:['Female','Male','Other'],pf_eligible:['0','1'],esi_eligible:['0','1'],el_eligible:['0','1'],advance_type:['Advance','Loan'],ownership:['Owned','Rented','Employee'],change_type:['Department','Section','Shift','Designation','Reporting'],exit_type:['Resigned','Relieved','Terminated','Retired']};
export const isDate=key=>key.endsWith('date')||['doj','dob','effective_from','effective_to'].includes(key);
export const isTime=key=>key.endsWith('time');
export const required=(value,label)=>{if(value===null||value===undefined||String(value).trim()==='')problem(422,label+' is required.');return value;};
export function fields(input,definition,{draft=false}={}){
 if(!input||typeof input!=='object'||Array.isArray(input))problem(422,'Enter form details.');
 const output={};
 for(const [key,label] of Object.entries(definition[2]||{})){
  let value=input[key];
  if(value===null||value===undefined||value===''){if(!draft&&definition[3]?.includes(key))required(value,label);output[key]=null;continue;}
  if(typeof value!=='string'&&typeof value!=='number')problem(422,'Invalid '+label+'.');
  if(typeof value==='string')value=value.trim();
  if(numeric.has(key)||ids.has(key)){
   value=Number(value);if(!Number.isFinite(value)||value<0||value>999999999||(ids.has(key)&&(!Number.isInteger(value)||value<1))||(key==='quantity'&&value===0))problem(422,'Enter a valid '+label+'.');
  }else{
   value=String(value);if(value.length>2000)problem(422,label+' is too long.');
   if(isDate(key)&&!validDay(value))problem(422,'Choose a valid '+label+'.');
   if(isTime(key)&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))problem(422,'Enter '+label+' as HH:mm.');
   if(enums[key]&&!enums[key].includes(value))problem(422,'Choose a valid '+label+'.');
  }
  output[key]=value;
 }
 for(const [key,max] of [['full_name',220],['category',100],['emp_code',100],['machine_id',100]])if(output[key]&&String(output[key]).length>max)problem(422,key.replaceAll('_',' ')+' is too long.');
 if(output.start_date&&output.end_date&&output.end_date<output.start_date)problem(422,'End date must follow start date.');
 if(output.wedding_date&&output.wedding_date>day())problem(422,'Wedding date cannot be in the future.');
 if(output.probation_start_date&&output.probation_end_date&&output.probation_end_date<output.probation_start_date)problem(422,'Probation end must follow its start.');
 if(output.confirmation_date&&output.confirmation_date>day())problem(422,'Confirmation cannot be future dated.');
 if(output.dob&&output.dob>day())problem(422,'Date of birth cannot be in the future.');
 if(output.account_no&&!/^\d{6,30}$/.test(output.account_no))problem(422,'Bank account must contain 6 to 30 digits.');
 if(output.ifsc_code&&!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(output.ifsc_code))problem(422,'Enter a valid uppercase IFSC.');
 if(output.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(output.email))problem(422,'Enter a valid email.');
 for(const key of ['phone','cug_no','emer_cnct_no'])if(output[key]?.length>30)problem(422,'Phone number is too long.');
 return output;
}
export function nextCode(people,scope,category,existing=false){
 const prefix={akshara_ho:'HO',aks_spin1:'SP1',aks_spin2:'SP2',adisankara:'ASSM',rudra1:'R1',rudra2:'R2',aks_papers:'PAP',aruldevi:'AD'}[scope];
 const name=String(category||'').toUpperCase();
 const tag=name==='STAFF'?'S':name==='SECURITY'?'SEC':['SEMI STAFF','SEMI-STAFF','SEMISTAFF','SUB STAFF'].includes(name)?'SS':/\bWORKERS?\b/.test(name)?'W':existing?'O':null;
 if(!prefix||!tag)problem(422,'Enter an existing code for this category, or choose Staff, Semi Staff, Worker or Security.');
 const stem=prefix+'-'+tag+'-';let max=0;
 for(const p of people)for(const field of ['emp_code','hrms_employee_code']){const text=String(p[field]||'');if(text.startsWith(stem)&&/^\d+$/.test(text.slice(stem.length)))max=Math.max(max,Number(text.slice(stem.length)));}
 return stem+String(max+1).padStart(4,'0');
}
export function payrollRows(people,input){
 if(!validMonth(input.month))problem(422,'Choose a payroll month.');
 const working=Number(input.working_days);if(!Number.isFinite(working)||working<1||working>31)problem(422,'Working days must be between 1 and 31.');
 if(input.confirmed!==true)problem(422,'Confirm the payroll inputs.');
 if(!Array.isArray(input.rows)||input.rows.length<1||input.rows.length>5000)problem(422,'Select employees for this payroll.');
 const seen=new Set();
 const result=input.rows.map(row=>{
  const person=people.find(p=>Number(p.id)===Number(row.employee_id)&&['Active','Rejoined'].includes(p.status));
  if(!person||seen.has(person.id))problem(422,'Choose each active employee once.');seen.add(person.id);
  for(const field of ['gross','paid_days'])required(row[field],field.replace('_',' '));
  const basis=row.wage_basis||'Monthly',rowWorking=Number(row.working_days??working),calendarDays=new Date(Number(input.month.slice(0,4)),Number(input.month.slice(5)),0).getDate();if(!['Monthly','Daily'].includes(basis)||!Number.isFinite(rowWorking)||rowWorking<1||rowWorking>31)problem(422,'Verify the employee wage basis and period days.');
  const imported=row.rounding_policy===sourceRounding;if(row.rounding_policy&&!imported)problem(422,'Unknown payroll rounding policy.');if(imported&&input.month!=='2026-11')problem(422,'Source rounding belongs to November 2026.');const ot=row.ot_basis?sourceOvertime(row):overtimePay(row),otherExtra=Number(row.extra||0),breakdown=deductionLines(row.deduction_lines),gross=Number(row.gross),paid=Number(row.paid_days),extra=Math.round((otherExtra+ot.ot_amount)*100)/100,deductions=breakdown?.lines.length?breakdown.total:Number(row.deductions||0);
  if(breakdown?.lines.length&&row.deductions!==undefined&&Math.round(Number(row.deductions)*100)!==Math.round(breakdown.total*100))problem(422,'Deduction total does not match the itemized lines.');
  if(!Number.isFinite(otherExtra)||otherExtra<0||!/^\d+(\.\d{1,2})?$/.test(String(otherExtra)))problem(422,'Other extra pay must be a non-negative amount with up to two decimals.');
  if(![gross,paid,extra,deductions].every(Number.isFinite)||[gross,paid,extra,deductions].some(n=>n<0)||gross>10000000||extra>10000000||deductions>10000000||paid>(basis==='Daily'||imported&&row.source_allow_overbasis===true?calendarDays:rowWorking))problem(422,'Check gross, payable days, extra pay and deductions.');
  if([gross,extra,deductions].some(n=>!/^\d+(\.\d{1,2})?$/.test(String(n))))problem(422,'Money amounts support up to two decimal places.');
  if([working,rowWorking,paid].some(n=>!/^\d+(\.\d{1,4})?$/.test(String(n))))problem(422,'Days support up to four decimal places.');
  const grossCents=Math.round(gross*100),denominator=BigInt(Math.round((basis==='Daily'?1:rowWorking)*10000)),numerator=BigInt(grossCents)*BigInt(Math.round(paid*10000));
  const exactEarned=Number((numerator*2n+denominator)/(denominator*2n)),earnedCents=imported?Number((numerator*2n+denominator*100n)/(denominator*200n))*100:exactEarned,netCents=earnedCents+Math.round(extra*100)-Math.round(deductions*100);
  if(netCents<0)problem(422,'Deductions exceed earnings.');
  return {employee_id:person.id,employee_code:person.emp_code,name:person.full_name,monthly_gross:grossCents/100,wage_basis:basis,working_days:rowWorking,paid_days:paid,earned:earnedCents/100,extra,other_extra:otherExtra,...ot,deductions,...(breakdown?{deduction_lines:breakdown.lines}:{}),...(imported?{rounding_policy:sourceRounding,source_allow_overbasis:row.source_allow_overbasis===true,source_review_notes:row.source_review_notes||null}:{}),net:imported?((Math.sign(earnedCents-Math.round(deductions*100))*Math.floor((Math.abs(earnedCents-Math.round(deductions*100))+50)/100))*100+Math.round(extra*100))/100:Math.floor(netCents/100),notes:String(row.notes||'').slice(0,1000)};
 });
 return {month:input.month,working_days:working,rows:result,net_total:result.reduce((s,r)=>s+Math.round(r.net*100),0)/100};
}
