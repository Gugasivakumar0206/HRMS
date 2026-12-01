import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {mappingPreview,applyMapping} from './punch-remapping.mjs';
import {pool} from './db.mjs';
after(()=>pool.end());
test('explicit historical month maps only that month and a preview cannot be reused across months',async()=>{
 const people=[{id:1,emp_code:'S1',machine_id:'100',status:'Active',doj:'2025-01-01'}],raw=[{id:1,machine_id:'100',punch_time:'2026-10-31 08:00:00',import_hold:'Employee ID unmatched or ambiguous'},{id:2,machine_id:'100',punch_time:'2026-11-01 08:00:00',import_hold:'Employee ID unmatched or ambiguous'}];
 const w={scope:'unit',permit:async()=>{},all:async table=>table==='employees'?people:raw};
 const oct=await mappingPreview(w,null,'2026-10'),nov=await mappingPreview(w,null,'2026-11');
 assert.deepEqual(oct.rows.map(r=>r.punch_id),[1]);assert.deepEqual(nov.rows.map(r=>r.punch_id),[2]);assert.equal(oct.from,'2026-10-01');assert.equal(oct.to,'2026-10-31');assert.notEqual(oct.preview_version,nov.preview_version);
 await assert.rejects(applyMapping(w,{month:'2026-10',preview_version:nov.preview_version}),/changed/);
 await assert.rejects(mappingPreview(w,null,'2099-01'),/earlier/);await assert.rejects(mappingPreview(w,null,'2026-13'),/earlier/);
});
test('exact remapping keeps other source holds, excludes draft/ambiguous/out-of-service identities',async()=>{const employees=[{id:1,emp_code:'100',machine_id:'100',status:'Active',doj:'2026-11-01'},{id:2,emp_code:'200',status:'Pending verification'},{id:3,emp_code:'300',status:'Active'},{id:4,emp_code:'301',machine_id:'300',status:'Active'}],raw=[{id:1,employee_code:'100',punch_time:'2026-11-05 08:00:00',import_hold:'Employee ID unmatched or ambiguous; Source attendance date requires review'},{id:2,employee_code:'100',punch_time:'2026-10-31 08:00:00',import_hold:'Employee ID unmatched or ambiguous'},{id:3,employee_code:'200',punch_time:'2026-11-05 08:00:00',import_hold:'Employee ID unmatched or ambiguous'},{id:4,employee_code:'300',punch_time:'2026-11-05 08:00:00',import_hold:'Employee ID unmatched or ambiguous'}];const result=await mappingPreview({permit:async()=>{},all:async table=>table==='employees'?employees:raw},null,'2026-11');assert.equal(result.rows.length,1);assert.equal(result.rows[0].employee_id,1);assert.equal(result.rows[0].remaining_hold,'Source attendance date requires review');});
