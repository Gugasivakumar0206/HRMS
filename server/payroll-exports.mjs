import {problem} from './store.mjs';
export function bankExport(payload,people,type,config={}){
 const rows=payload.rows.filter(r=>Number(r.net)>0).map(r=>{const person=people.find(p=>Number(p.id)===Number(r.employee_id));if(!person?.account_holder_name||!/^\d{6,30}$/.test(person.account_no||'')||!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(person.ifsc_code||''))problem(422,'Verify account holder, account number and IFSC for '+r.employee_code+'.');return {r,p:person};});
 const selected=type==='sbi'?rows.filter(x=>x.p.ifsc_code.startsWith('SBIN')):type==='neft'?rows.filter(x=>!x.p.ifsc_code.startsWith('SBIN')):rows;
 const seen=new Map();for(const {r,p} of rows){const key=p.account_no+'/'+p.ifsc_code;if(seen.has(key))problem(422,'Duplicate beneficiary account across '+seen.get(key)+' and '+r.employee_code+'. Verify before bank export.');seen.set(key,r.employee_code);}
 if(type==='sbi')return {header:['S.NO','CODE','NAME','Type','A/C NO','IFSC CODE','AMOUNT'],rows:selected.map(({r,p},i)=>[i+1,r.employee_code,p.account_holder_name,p.category||'',p.account_no,p.ifsc_code,r.net])};
 if(type==='neft'){
  for(const key of ['remitter_account','remitter_name','remitter_address','payment_details','sender_info'])if(!String(config[key]||'').trim())problem(422,'Configure bank export '+key.replaceAll('_',' ')+'.');
  if(!/^\d{6,30}$/.test(config.remitter_account))problem(422,'Check remitter account.');
  return {header:['\\','CODENO','IFSC CODE','AMOUNT','BENEFICIARY-ACT-NO','BENEFICIARY-NAME','TYPE','BENEFICIARY-ADDRESS',"REMITTER'S-ACT-NO","REMITTER'S-NAME","REMITTER'S-ADDRESS",'DETAILS-OF-PAYMENT','SENDER-TO-RECEIVER-INFO'],rows:selected.map(({r,p},i)=>{if(!p.permanent_address)problem(422,'Verify beneficiary address for '+r.employee_code+'.');return [i+1,r.employee_code,p.ifsc_code,r.net,p.account_no,p.account_holder_name,p.category||'',p.permanent_address,config.remitter_account,config.remitter_name,config.remitter_address,config.payment_details,config.sender_info];})};
 }
 return {header:['Employee code','Beneficiary name','Account number','IFSC','Net amount'],rows:rows.map(({r,p})=>[r.employee_code,p.account_holder_name,p.account_no,p.ifsc_code,r.net])};
}
