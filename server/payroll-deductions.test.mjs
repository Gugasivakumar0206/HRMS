import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deductionLines} from './payroll-deductions.mjs';
import {payrollRows} from './rules.mjs';
const person={id:1,emp_code:'T-1',full_name:'Test only',status:'Active'};
const input={month:'2026-11',working_days:26,confirmed:true,rows:[{employee_id:1,gross:26000,paid_days:26,deductions:1500.75,deduction_lines:[{type:'Advance recovery',amount:1000.5,reference:'Advance approval 1'},{type:'Canteen',amount:500.25,reference:'Verified canteen sheet'}]}]};
test('itemized deductions reconcile to paise and are included once in payroll net',()=>{const output=payrollRows([person],input).rows[0];assert.equal(output.deductions,1500.75);assert.equal(output.net,24499);assert.equal(output.deduction_lines[0].amount,1000.5);assert.throws(()=>payrollRows([person],{...input,rows:[{...input.rows[0],deductions:999}]}));});
test('deduction validation rejects missing references, negative money, unknown heads and overspending',()=>{for(const line of [{type:'Other',amount:100},{type:'Other',amount:-1,reference:'x'},{type:'Invalid',amount:1,reference:'x'},{type:'Other',amount:0.001,reference:'x'}])assert.throws(()=>deductionLines([line]));assert.throws(()=>payrollRows([person],{...input,rows:[{...input.rows[0],deductions:27000,deduction_lines:[{type:'Other',amount:27000,reference:'Too much'}]}]}));assert.equal(payrollRows([person],{...input,rows:[{employee_id:1,gross:26000,paid_days:26,deductions:500}]}).rows[0].net,25500);});
