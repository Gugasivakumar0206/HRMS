import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCSV,planPrimeImport} from './prime-import.mjs';
const people=[{id:12,emp_code:'13100021',machine_id:'900',status:'Active'}];
const raw={source_database:'PrimeERP_ASSM',source_table:'hr_card_reader_data_21',unitcode:'21',empcode:'13100021',punchtime:'2026-11-21 08:50:00.123',attndt:'2026-11-21 00:00:00.000',inout:'I',machip:'192.168.6.2',shiftcode:'4',shiftcode_act:'5'};
const now=Date.parse('2026-11-21T20:35:00+05:30');
test('live connector supports following months while the original CSV importer retains its period restriction',()=>{
 const december={...raw,punchtime:'2026-12-01 08:00:00.000',attndt:'2026-12-01 00:00:00.000'};
 assert.throws(()=>planPrimeImport([december],people,[],{now}));assert.equal(planPrimeImport([december],people,[],{now:Date.parse('2026-12-02T00:00:00+05:30'),live:true}).summary.ready,1);
});
test('known headerless ASSM export is accepted only with an explicit column-order option',()=>{
 const csv=Object.values(raw).join(',');assert.throws(()=>parseCSV(csv));assert.deepEqual(parseCSV(csv,{headerlessAssmExport:true}),[raw]);assert.throws(()=>parseCSV(csv+',extra',{headerlessAssmExport:true}));
});
test('CSV preserves source values including quoted commas and rejects malformed exports',()=>{
 const csv='\uFEFF'+Object.keys(raw).join(',')+'\r\n'+Object.values(raw).map(v=>'"'+v+'"').join(',')+'\r\n';assert.deepEqual(parseCSV(csv),[raw]);
 assert.equal(parseCSV(csv.replace('"4"','"4,remark"'))[0].shiftcode,'4,remark');assert.throws(()=>parseCSV('empcode,punchtime\n1,t'));assert.throws(()=>parseCSV(csv.slice(0,-3)));
});
test('exact employee mapping, direction and milliseconds are retained; repeat exports deduplicate',()=>{
 const plan=planPrimeImport([raw,raw],people,[],{now});assert.deepEqual(plan.summary,{source_rows:2,new_punches:1,duplicates:1,ready:1,held:0});assert.equal(plan.records[0].emp_id,12);assert.equal(plan.records[0].direction,'IN');assert.equal(plan.records[0].punch_time,raw.punchtime);assert.equal(plan.records[0].source_shiftcode_act,'5');
 assert.equal(planPrimeImport([raw],people,plan.records,{now}).summary.new_punches,0);
 assert.equal(planPrimeImport([{...raw,inout:'O'}],people,plan.records,{now}).records[0].direction,'OUT');
 assert.equal(planPrimeImport([{...raw,machip:'192.168.6.3'}],people,plan.records,{now}).summary.new_punches,1);
});
test('future timestamps, wrong source dates, unknown directions and ambiguous IDs are held, not rewritten',()=>{
 const future={...raw,punchtime:'2026-11-25 16:36:00.000',attndt:'2023-11-25 00:00:00.000'};const plan=planPrimeImport([future],people,[],{now});assert.equal(plan.summary.held,1);assert.match(plan.records[0].import_hold,/Future.*Source attendance/);assert.equal(plan.records[0].source_attendance_date,future.attndt);
 assert.equal(planPrimeImport([raw],[...people,{id:13,machine_id:raw.empcode}],[],{now}).records[0].emp_id,null);
 assert.match(planPrimeImport([{...raw,inout:'9'}],people,[],{now}).records[0].import_hold,/direction/);
 assert.match(planPrimeImport([{...raw,empcode:'UNKNOWN'}],people,[],{now}).records[0].import_hold,/unmatched/);
});
test('other units, databases, invalid dates and wrong periods cannot enter this import',()=>{
 for(const changes of [{unitcode:'22'},{source_database:'PrimeERP_ADPM'},{source_table:'hr_card_reader_data_21_coc'},{punchtime:'2026-11-31 09:00:00.000'},{punchtime:'2026-10-30 09:00:00.000'}])assert.throws(()=>planPrimeImport([{...raw,...changes}],people,[],{now}));
});
