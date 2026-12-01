// Display-only references. They never assign a punch or award attendance/pay credit.
export function sharedEvidenceIndex(employees,raw,records=[]){
 const refs=new Map();
 for(const record of [...records].sort((a,b)=>Number(a.id)-Number(b.id))){if(record.module!=='ho-workbook-import'||record.status!=='Approved')continue;let payload;try{payload=typeof record.payload==='string'?JSON.parse(record.payload):record.payload;}catch{continue;}for(const r of payload?.review_holds||[])if(r.code&&r.supplied_id)refs.set(r.code,String(r.supplied_id).trim());}
 const ids=new Map();for(const p of employees){const supplied=refs.get(p.emp_code),value=supplied||String(p.machine_id||'').trim();if(!value||value.toUpperCase()==='CAMP')continue;if(!ids.has(value))ids.set(value,[]);ids.get(value).push(p);}
 const grouped=new Map();for(const r of raw){if(r.emp_id)continue;const code=String(r.machine_id||r.employee_code||'').trim();if((ids.get(code)||[]).length<2)continue;if(!grouped.has(code))grouped.set(code,[]);grouped.get(code).push(r);}
 return {profile(p){const supplied=refs.get(p.emp_code),code=supplied||String(p.machine_id||'').trim(),camp=code.toUpperCase()==='CAMP';return {supplied_machine_id:supplied||'',attendance_mode:camp?'CAMP / manual marking':(ids.get(code)||[]).length>1?'Shared ID / employee confirmation':'Biometric / manual correction',shared_names:(ids.get(code)||[]).length>1?ids.get(code).map(e=>({code:e.emp_code,name:e.full_name})):[],code,events:grouped.get(code)||[]};}};
}
