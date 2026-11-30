import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerFlag,registerTotals,clockTime} from '../src/attendance-register-model.js';
test('monthly status flags do not turn raw/no punches or pending leave into approved attendance',()=>{
 assert.equal(registerFlag({final_count:0,status:'Unprocessed',no_punch:true,applications:[{type:'Leave',status:'Pending'}]}).code,'NP');
 assert.equal(registerFlag({final_count:0,status:'Punches pending',complete_pair:true}).code,'PAIR');
 assert.equal(registerFlag({final_count:1,status:'Present',no_punch:true}).code,'P');
 assert.equal(registerFlag({final_count:1,status:'CL'}).code,'CL');assert.equal(registerFlag(undefined).tone,'future');
 const total=registerTotals({a:{final_count:0,status:'Unprocessed'},b:{final_count:1,status:'Half Day',ot_hours:0},c:{final_count:1,status:'CL'},d:{final_count:1,status:'Absent'},e:{final_count:1,status:'Present',ot_hours:1.5},f:{final_count:0,status:'Outside service'},g:{final_count:1,status:'Week Off'}});
 assert.deepEqual(total,{present:1,absent:1,half:1,leave:1,off:1,od:0,pending:1,ot:1.5});assert.equal(clockTime('2026-11-01 08:57:00'),'08:57');assert.equal(clockTime('09:00'),'09:00');assert.equal(clockTime(null),'');
});
