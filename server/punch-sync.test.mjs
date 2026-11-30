import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {pool} from './db.mjs';
import {read,transact} from './store.mjs';
import {tokenHash,validToken,validateBatch,syncSchema,receiveBatchInTransaction} from './punch-sync.mjs';
const clock=()=>new Date(Date.now()+19800000).toISOString().replace('T',' ').slice(0,23);
const batch=()=>({source_id:'assm-prime-21',batch_id:randomUUID(),source_cutoff:clock(),source_latest_punch:'',rows:[]});
test('collector token, source binding, body size and source clock are enforced',()=>{
 assert.equal(validToken('secret',tokenHash('secret')),true);assert.equal(validToken('wrong',tokenHash('secret')),false);assert.equal(validToken('secret','bad'),false);
 validateBatch(batch());for(const change of [{source_id:'ho'},{batch_id:'wrong'},{source_cutoff:'2020-01-01 00:00:00.000'},{rows:Array(1001).fill({})},{rows:[{source_database:'WRONG'}]}])assert.throws(()=>validateBatch({...batch(),...change}));
});
test('acknowledged heartbeat replay is idempotent and changed payload reuse fails; all state is rolled back',async()=>{
 await syncSchema();const actor=(await read('_registry','users')).find(u=>u.username==='local.review');const before=(await read('adisankara','raw_punches')).length;const [prior]=await pool.query('SELECT * FROM punch_sync_state ORDER BY source_id');
 await transact('adisankara',actor,async db=>{
  const input=batch(),result=await receiveBatchInTransaction(input,actor,db);assert.equal(result.ok,true);assert.equal(result.new_punches,0);
  const retry=await receiveBatchInTransaction(input,actor,db);assert.equal(retry.replayed,true);assert.equal(retry.batch_id,input.batch_id);
  await assert.rejects(()=>receiveBatchInTransaction({...input,source_latest_punch:'changed'},actor,db),e=>e.status===409);
  const [state]=await db.execute('SELECT scope FROM punch_sync_state WHERE source_id=?',['assm-prime-21']);assert.equal(state[0].scope,'adisankara');assert.equal((await read('adisankara','raw_punches',db)).length,before);
 },{rollback:true});
 const [state]=await pool.query('SELECT * FROM punch_sync_state ORDER BY source_id');assert.deepEqual(state,prior);
});
after(()=>pool.end());
