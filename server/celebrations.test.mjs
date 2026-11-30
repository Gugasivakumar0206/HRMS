import test from 'node:test';
import assert from 'node:assert/strict';
import {celebrations} from './celebrations.mjs';
test('approved active dates, year rollover, missing fields and service anniversaries',()=>{
 const people=[{id:1,full_name:'One',status:'Active',dob:'1990-12-31',doj:'2020-01-01',wedding_date:'2015-01-02'},{id:2,full_name:'Left',status:'Left',dob:'1990-12-31'},{id:3,full_name:'New',status:'Active',doj:'2026-12-30'}];
 const r=celebrations(people,{asOf:'2026-12-30',days:7});assert.equal(r.items.length,3);assert.deepEqual(r.items.map(p=>p.kind),['birthday','work','wedding']);assert.equal(r.items[1].completed_years,7);assert.equal(r.missing.length,1);assert.equal(r.missing[0].employee_id,3);assert.equal(r.missing[0].dob,'');
});
test('leap birthday and wedding on February 28; today included once',()=>{
 const r=celebrations([{id:1,full_name:'Leap',status:'Rejoined',dob:'1992-02-29',wedding_date:'2020-02-29',doj:'2024-02-29'}],{asOf:'2027-02-28',days:0});assert.equal(r.items.length,3);assert.ok(r.items.every(p=>p.leap_adjusted&&p.days_away===0));
});
test('invalid period and future dates do not create false celebrations',()=>{assert.throws(()=>celebrations([],{days:NaN}));const r=celebrations([{id:1,status:'Active',dob:'2027-11-24',doj:'2020-11-24'}],{asOf:'2026-11-24',days:0});assert.equal(r.items.length,1);assert.equal(r.items[0].kind,'work');assert.equal(r.missing.length,1);});
