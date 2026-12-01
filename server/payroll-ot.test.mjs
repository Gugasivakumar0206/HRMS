import {test,after} from 'node:test';import assert from 'node:assert/strict';
import {overtimePay} from './payroll-ot.mjs';import {payrollRows} from './rules.mjs';import {pool} from './db.mjs';
after(()=>pool.end());
test('OT uses confirmed hours times hourly rate, rounds cents and rejects incomplete/invalid inputs',()=>{
 assert.deepEqual(overtimePay({ot_hours:12.5,ot_hourly_rate:80}),{ot_hours:12.5,ot_hourly_rate:80,ot_amount:1000});
 assert.equal(overtimePay({ot_hours:1.125,ot_hourly_rate:10}).ot_amount,11.25);assert.equal(overtimePay({}).ot_amount,0);
 for(const x of [{ot_hours:2},{ot_hourly_rate:100},{ot_hours:-1,ot_hourly_rate:100},{ot_hours:2,ot_hourly_rate:0},{ot_hours:745,ot_hourly_rate:1}])assert.throws(()=>overtimePay(x));
});
test('OT is included once in payroll extra and net, separately from other extra',()=>{
 const p=[{id:1,emp_code:'FIX',full_name:'Fixture',status:'Active'}],r=payrollRows(p,{month:'2026-11',working_days:24,confirmed:true,rows:[{employee_id:1,gross:24000,paid_days:20,extra:200,deductions:100,ot_hours:12.5,ot_hourly_rate:80}]}).rows[0];
 assert.equal(r.earned,20000);assert.equal(r.other_extra,200);assert.equal(r.ot_amount,1000);assert.equal(r.extra,1200);assert.equal(r.net,21100);
 const again=payrollRows(p,{month:'2026-11',working_days:24,confirmed:true,rows:[{employee_id:1,gross:r.monthly_gross,paid_days:r.paid_days,extra:r.other_extra,deductions:r.deductions,ot_hours:r.ot_hours,ot_hourly_rate:r.ot_hourly_rate}]}).rows[0];assert.equal(again.net,r.net);
});
