import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {pool} from './db.mjs';
import {read,transact,operationalSchema} from './store.mjs';
import {commitPrimePlan} from './prime-import-storage.mjs';
test('bulk import chunks, provenance, held events, audit and file receipt share a rollback transaction',async()=>{
 await operationalSchema();const actor=(await read('_registry','users')).find(p=>p.role==='Developer'&&p.status==='Active');const before=(await read('adisankara','raw_punches')).length;
 await transact('adisankara',actor,async db=>{
  const existing=await read('adisankara','raw_punches',db),records=Array.from({length:205},(_,i)=>({employee_code:'ROLLBACK-ONLY',punch_time:'2031-01-01 08:00:00.000',direction:'IN',source_event_key:'rollback-only-'+i,import_hold:i===0?'Future source punch timestamp':''}));
  const receipt=await commitPrimePlan(db,actor,existing,{records,summary:{new_punches:205,held:1}},'rollback-file-hash');const saved=await read('adisankara','raw_punches',db);assert.equal(saved.length,before+205);assert.equal(new Set(saved.map(r=>r.id)).size,saved.length);assert.ok(saved.some(r=>r.import_hold==='Future source punch timestamp'));assert.equal(JSON.parse(receipt.payload).sha256,'rollback-file-hash');
  const [audits]=await db.execute('SELECT COUNT(*) AS n FROM app_audit WHERE scope=? AND action=? AND after_json LIKE ?',['adisankara','prime_punch_import','%rollback-only-%']);assert.equal(Number(audits[0].n),205);
 },{rollback:true});assert.equal((await read('adisankara','raw_punches')).length,before);
});
after(()=>pool.end());
