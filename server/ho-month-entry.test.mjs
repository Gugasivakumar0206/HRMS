import {test,after} from 'node:test';import assert from 'node:assert/strict';import {monthInput} from './ho-month-entry.mjs';import {pool} from './db.mjs';after(()=>pool.end());
test('manual November days remain employee-specific; deductions and OT require explicit confirmed inputs',()=>{
 const base={month:'2026-11',working_days:24,paid_days:22,extra:0,advance:500,pf:0,esi:0,tds:0,food:0,other:0,ot_hours:12.5,ot_hourly_rate:80,reference:'HR approved November input'},r=monthInput(base);
 assert.equal(r.working_days,24);assert.equal(r.paid_days,22);assert.equal(r.ot_amount,1000);assert.equal(r.deduction_lines[0].amount,500);
 assert.throws(()=>monthInput({...base,paid_days:25}),/days/);assert.throws(()=>monthInput({...base,pf:null}),/Enter/);assert.throws(()=>monthInput({...base,reference:''}),/reference/);assert.throws(()=>monthInput({...base,ot_hourly_rate:null}),/both OT/);
});
