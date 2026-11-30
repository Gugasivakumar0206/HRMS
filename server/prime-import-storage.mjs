import {insert,stamp} from './store.mjs';
export async function commitPrimePlan(db,actor,existing,plan,sha256){
 let id=existing.reduce((m,r)=>Math.max(m,Number(r.id)||0),0);const time=stamp();
 for(let start=0;start<plan.records.length;start+=200){const part=plan.records.slice(start,start+200).map(r=>({...r,id:++id,imported_at:time}));
  await db.query('INSERT INTO app_rows(scope,table_name,row_key,record_json) VALUES ?',[part.map(r=>['adisankara','raw_punches',JSON.stringify([r.id]),JSON.stringify(r)])]);
  await db.query('INSERT INTO app_audit(scope,actor_id,action,table_name,row_key,before_json,after_json,created_at) VALUES ?',[part.map(r=>['adisankara',actor.id,'prime_punch_import','raw_punches',JSON.stringify([r.id]),null,JSON.stringify(r),time])]);
 }
 return insert(db,'adisankara','module_records',{area:'hr',module:'prime-punch-import',status:'Recorded',created_by:actor.id,created_at:time,updated_at:time,payload:JSON.stringify({source_database:'PrimeERP_ASSM',source_table:'hr_card_reader_data_21',unitcode:'21',sha256,...plan.summary})},actor,'prime_import_receipt');
}
