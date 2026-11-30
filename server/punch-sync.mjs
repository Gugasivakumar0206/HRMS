import {createHash,timingSafeEqual} from 'node:crypto';
import {pool} from './db.mjs';
import {read,transact,problem} from './store.mjs';
import {planPrimeImport} from './prime-import.mjs';
import {commitPrimePlan} from './prime-import-storage.mjs';
export const tokenHash=token=>createHash('sha256').update(String(token)).digest('hex');
export function validToken(token,expected){const actual=tokenHash(token);return /^[a-f0-9]{64}$/.test(expected||'')&&timingSafeEqual(Buffer.from(actual,'hex'),Buffer.from(expected,'hex'));}
export async function syncSchema(){
 await pool.query('CREATE TABLE IF NOT EXISTS punch_sync_batches(source_id VARCHAR(50) NOT NULL,batch_id VARCHAR(80) NOT NULL,request_hash CHAR(64) NOT NULL,result_json LONGTEXT NOT NULL,received_at DATETIME NOT NULL,PRIMARY KEY(source_id,batch_id)) ENGINE=InnoDB');
 await pool.query('CREATE TABLE IF NOT EXISTS punch_sync_state(source_id VARCHAR(50) PRIMARY KEY,scope VARCHAR(80) NOT NULL,received_at DATETIME NOT NULL,source_cutoff VARCHAR(30),source_latest_punch VARCHAR(30),result_json LONGTEXT NOT NULL) ENGINE=InnoDB');
}
export function validateBatch(body){
 if(!body||body.source_id!=='assm-prime-21'||!/^[a-f0-9-]{36}$/i.test(body.batch_id||'')||!Array.isArray(body.rows)||body.rows.length>1000)problem(422,'Invalid ASSM batch identity or size.');
 if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3}$/.test(body.source_cutoff||''))problem(422,'Source cutoff is required.');
 const clock=Date.parse(body.source_cutoff.replace(' ','T')+'+05:30');if(!Number.isFinite(clock)||clock>Date.now()+600000||clock<Date.parse('2026-11-01T00:00:00+05:30'))problem(422,'Source server clock is outside the accepted window. Check its date/time.');
 const keys=['source_database','source_table','unitcode','empcode','punchtime','attndt','inout','machip','shiftcode','shiftcode_act'];
 if(body.rows.some(row=>!row||keys.some(k=>typeof row[k]!=='string'||row[k].length>100)||Object.keys(row).some(k=>!keys.includes(k))))problem(422,'Invalid source punch columns.');
}
export async function receiveBatch(body,actor,{rollback=false}={}){
 validateBatch(body);return transact('adisankara',actor,db=>receiveBatchInTransaction(body,actor,db),{rollback});
}
export async function receiveBatchInTransaction(body,actor,db){
 validateBatch(body);const requestHash=tokenHash(JSON.stringify(body));
  const [previous]=await db.execute('SELECT request_hash,result_json FROM punch_sync_batches WHERE source_id=? AND batch_id=?',[body.source_id,body.batch_id]);
  if(previous.length){if(previous[0].request_hash!==requestHash)problem(409,'Batch ID was already used for different data.');return {...JSON.parse(previous[0].result_json),replayed:true};}
  const existing=await read('adisankara','raw_punches',db),plan=planPrimeImport(body.rows,await read('adisankara','employees',db),existing,{live:true});
  if(plan.records.length)await commitPrimePlan(db,actor,existing,plan,requestHash);
  const result={ok:true,source_id:body.source_id,batch_id:body.batch_id,...plan.summary,received_at:new Date().toISOString()};
  await db.execute('INSERT INTO punch_sync_batches(source_id,batch_id,request_hash,result_json,received_at) VALUES(?,?,?,?,UTC_TIMESTAMP())',[body.source_id,body.batch_id,requestHash,JSON.stringify(result)]);
  await db.execute('INSERT INTO punch_sync_state(source_id,scope,received_at,source_cutoff,source_latest_punch,result_json) VALUES(?,?,UTC_TIMESTAMP(),?,?,?) ON DUPLICATE KEY UPDATE received_at=VALUES(received_at),source_cutoff=VALUES(source_cutoff),source_latest_punch=VALUES(source_latest_punch),result_json=VALUES(result_json)',[body.source_id,'adisankara',body.source_cutoff,String(body.source_latest_punch||'').slice(0,30),JSON.stringify(result)]);
  return result;
}
export async function syncState(scope){
 const [states]=await pool.execute('SELECT source_id,DATE_FORMAT(received_at,"%Y-%m-%dT%H:%i:%sZ") AS received_at,source_cutoff,source_latest_punch,result_json,TIMESTAMPDIFF(SECOND,received_at,UTC_TIMESTAMP()) AS age_seconds FROM punch_sync_state WHERE scope=?',[scope]);
 return states.map(row=>({...row,status:Number(row.age_seconds)>900?'Stale collector contact':'Collector contacted receiver',result:JSON.parse(row.result_json),result_json:undefined}));
}
