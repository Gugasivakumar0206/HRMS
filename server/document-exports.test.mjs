import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderTemplate,csvText} from './document-tools.mjs';
import {bankExport} from './payroll-exports.mjs';
test('templates merge saved/application/custom fields and reject missing, private and malformed fields',()=>{
 const rendered=renderTemplate('Dear {{full_name}}, join {{custom.offer_date}}; guardian {{application.father_name}}.',{full_name:'Test employee','application.father_name':'Guardian'},{offer_date:'2026-12-01'},['full_name','application.father_name']);assert.match(rendered.content,/join 2026-12-01/);assert.equal(rendered.fields['application.father_name'],'Guardian');
 assert.throws(()=>renderTemplate('{{custom.missing}}',{},{}),/Complete/);assert.throws(()=>renderTemplate('{{password}}',{password:'private'},{},['full_name']),/Unsupported/);assert.throws(()=>renderTemplate('{{ full-name }}',{},{}),/syntax/);assert.throws(()=>renderTemplate('{{full_name}}',{full_name:''},{},['full_name']),/Complete/);
});
test('CSV quoting and formula guards protect exports without removing leading-zero IDs',()=>{const csv=csvText(['Code','Note'],[['0012','=CMD()'],['A','comma, quote"\nline']]);assert.match(csv,/"0012"/);assert.match(csv,/"'=CMD\(\)"/);assert.match(csv,/comma, quote""/);});
test('SBI and NEFT exports reconcile approved payroll amounts, reject duplicate banks and require remitter inputs',()=>{
 const payload={rows:[{employee_id:1,employee_code:'001',net:1234},{employee_id:2,employee_code:'002',net:5678}]},people=[{id:1,account_holder_name:'One',account_no:'00123456789',ifsc_code:'SBIN0000835',category:'Staff',permanent_address:'Address One'},{id:2,account_holder_name:'Two',account_no:'12345678900',ifsc_code:'CNRB0004861',category:'Worker',permanent_address:'Address Two'}];
 const sbi=bankExport(payload,people,'sbi');assert.deepEqual(sbi.header,['S.NO','CODE','NAME','Type','A/C NO','IFSC CODE','AMOUNT']);assert.equal(sbi.rows.length,1);assert.equal(sbi.rows[0][4],'00123456789');assert.equal(sbi.rows[0][6],1234);
 assert.throws(()=>bankExport(payload,people,'neft'),/Configure bank export/);const neft=bankExport(payload,people,'neft',{remitter_account:'123456789',remitter_name:'Test company',remitter_address:'Office',payment_details:'Salary',sender_info:'Test'});assert.equal(neft.header.length,13);assert.equal(neft.rows[0][3],5678);assert.equal(neft.rows[0][5],'Two');assert.equal(neft.rows[0][8],'123456789');
 assert.equal(sbi.rows[0][6]+neft.rows[0][3],payload.rows.reduce((a,r)=>a+r.net,0));assert.throws(()=>bankExport(payload,[people[0],{...people[0],id:2}],'bank'),/Duplicate/);assert.throws(()=>bankExport(payload,[{...people[0],account_no:'bad'},people[1]],'bank'),/Verify account/);
});
