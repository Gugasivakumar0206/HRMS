import {createHash} from 'node:crypto';
import {problem,stamp,insert,version} from './store.mjs';
import {employed,inService} from './workforce-tools.mjs';
import {validDay} from './validation.mjs';
const fingerprint=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const devices={CEXJ194460137:'192.168.2.161',JNP2261500614:'192.168.2.162'};
const replaceable=new Set(['Source direction requires verification','HO Machine ID unmatched or ambiguous','Employee is not active']);
const signature=r=>JSON.stringify([String(r.device_serial||r.device_id||''),String(r.machine_id||r.source_machine_id||''),String(r.punch_time).replace('T',' ').slice(0,19)]);
export function planDirectHo(snapshots,people,existing,{now=Date.now()}={}){
 const index=new Map(),knownKeys=new Set(existing.map(r=>r.device_event_key).filter(Boolean));for(const r of existing){if(!index.has(signature(r)))index.set(signature(r),[]);index.get(signature(r)).push(r);}
 const upserts=[],newRows=[],skipped=[],seen=new Set();let duplicate=0;
 for(const snapshot of snapshots){if(!devices[snapshot.serial]||snapshot.ip!==devices[snapshot.serial]||!Array.isArray(snapshot.events))problem(422,'HO source serial/IP differs from registered device.');for(const e of snapshot.events){if(e.device_serial!==snapshot.serial||!/^[0-9]{1,30}$/.test(String(e.machine_id))||!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(e.punch_time)||!validDay(e.punch_time.slice(0,10))||e.punch_time<'2026-11-01'||!Number.isInteger(e.raw_punch)||!Number.isInteger(e.raw_status))problem(422,'Invalid original device event.');
  const eventKey=fingerprint(['zkteco-device',snapshot.serial,e.machine_id,e.punch_time,e.raw_punch,e.raw_status]);if(seen.has(eventKey)){duplicate++;continue;}seen.add(eventKey);
  const matches=(index.get(signature(e))||[]).filter(r=>r.device_event_key===eventKey||r.device_raw_punch===undefined||Number(r.device_raw_punch)===e.raw_punch&&Number(r.device_raw_status)===e.raw_status);if(matches.length>1){skipped.push({machine_id:e.machine_id,time:e.punch_time,serial:e.device_serial,reason:'Multiple existing exact source events; no automatic overwrite'});continue;}
  const old=matches[0]||null;if(!old&&knownKeys.has(eventKey)){duplicate++;continue;}
  const date=e.punch_time.slice(0,10),personMatches=people.filter(p=>employed(p)&&inService(p,date)&&String(p.machine_id||'').trim()===String(e.machine_id));const p=personMatches.length===1?personMatches[0]:null;
  // These are the original hardware punch-state codes, not first/last time inference.
  const direction=e.raw_punch===0?'IN':e.raw_punch===1?'OUT':'UNKNOWN',holds=String(old?.import_hold||'').split('; ').filter(h=>h&&!replaceable.has(h));if(!p)holds.push('HO Machine ID unmatched or ambiguous');if(direction==='UNKNOWN')holds.push('Source direction requires verification');if(Date.parse(e.punch_time.replace(' ','T')+'+05:30')>now)holds.push('Future source punch timestamp');
  const row={...(old||{}),emp_id:p?.id||null,employee_code:p?.emp_code||old?.employee_code||String(e.machine_id),machine_id:String(e.machine_id),punch_time:e.punch_time,direction,device_id:snapshot.serial,device_serial:snapshot.serial,device_ip:snapshot.ip,device_event_key:eventKey,device_raw_punch:e.raw_punch,device_raw_status:e.raw_status,source_original_direction:old?.source_original_direction||old?.direction||direction,direction_evidence:'Original device punch state: 0 Check-In / 1 Check-Out; other states held',direction_reference:'https://zkteco.jo/assets/uploads/products/pdf/6b213e11ced4ab04c80eddcee2ecc903.pdf',source_system:old?.source_system||'Serial-verified HO device download',source_event_key:old?.source_event_key||eventKey,import_hold:[...new Set(holds)].join('; ')};
  if(old&&version(row)===version(old)){duplicate++;continue;}if(old)upserts.push({before:old,after:row});else{newRows.push(row);knownKeys.add(eventKey);}index.set(signature(row),[row]);
 }}
 return {upserts,newRows,skipped,summary:{source_events:seen.size,new_events:newRows.length,enriched_events:upserts.length,duplicates:duplicate,ambiguous_existing:skipped.length,ready:[...upserts.map(r=>r.after),...newRows].filter(r=>!r.import_hold).length,held:[...upserts.map(r=>r.after),...newRows].filter(r=>r.import_hold).length}};
}
export async function commitDirectHo(w,plan,receipt){
 await w.permit('hr','onboarding','create');const existing=await w.all('raw_punches');let next=existing.reduce((n,r)=>Math.max(n,Number(r.id)||0),0);const time=stamp(),changes=[...plan.upserts,...plan.newRows.map(r=>({before:null,after:{...r,id:++next,imported_at:time}}))];
 for(let i=0;i<changes.length;i+=150){const part=changes.slice(i,i+150);await w.db.query('INSERT INTO app_rows(scope,table_name,row_key,record_json) VALUES ? ON DUPLICATE KEY UPDATE record_json=VALUES(record_json)',[part.map(({after:r})=>[w.scope,'raw_punches',JSON.stringify([r.id]),JSON.stringify(r)])]);await w.db.query('INSERT INTO app_audit(scope,actor_id,action,table_name,row_key,before_json,after_json,created_at) VALUES ?',[part.map(({before,after})=>[w.scope,w.actor.id,'serial_verified_device_reconciliation','raw_punches',JSON.stringify([after.id]),before?JSON.stringify(before):null,JSON.stringify(after),time])]);}
 if(changes.length)await insert(w.db,w.scope,'module_records',{workspace_key:w.scope,area:'hr',module:'direct-device-import',status:'Recorded',created_by:w.actor.id,created_at:time,updated_at:time,payload:JSON.stringify({receipt,...plan.summary,source_write_performed:false})},w.actor,'direct_device_receipt');return plan.summary;
}
