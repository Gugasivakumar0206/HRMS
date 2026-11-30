import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {assmBasis} from './payroll-preparation.mjs';
import {pool} from './db.mjs';
after(()=>pool.end());
test('ASSM monthly/daily basis must reconcile fixed versus earned source components; net is ignored',()=>{const f={Actual:500,a_Basic:250,a_HRA:100,'a_WASH ALLOW':75,'a_Other Allowance':75,SalaryDays:20,Basic:5000,HRA:2000,'WASH ALLOW':1500,'Other Allowance':1500,'Net Pay':1};assert.equal(assmBasis(f),'Daily');assert.equal(assmBasis({...f,Actual:10000,a_Basic:5000,a_HRA:2000,'a_WASH ALLOW':1500,'a_Other Allowance':1500}),'Monthly');assert.equal(assmBasis({...f,SalaryDays:1,Basic:250,HRA:100,'WASH ALLOW':75,'Other Allowance':75}),null);assert.equal(assmBasis({...f,Actual:600}),null);assert.equal(assmBasis({...f,Basic:10}),null);});
