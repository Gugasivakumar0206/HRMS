import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {pool,rows} from './db.mjs';
import {validDay,validMonth} from './validation.mjs';
import {read} from './store.mjs';
const base='http://127.0.0.1:4016';
let cookie,otherCookie;
const tokens=[];
const request=(path,session=cookie,options={})=>fetch(base+path,{...options,headers:{cookie:session||'','x-hrms-request':'1',...options.headers}});
before(async()=>{
 const users=await rows('_registry','users');
 const group=users.find(u=>['Developer','SuperAdmin'].includes(u.role)&&u.status==='Active');
 assert.ok(group,'Existing group account available');
 async function session(user){const token=randomBytes(32).toString('hex');const hash=createHash('sha256').update(token).digest('hex');tokens.push(hash);await pool.execute('INSERT INTO app_sessions(token_hash,user_id,expires_at) VALUES(?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 5 MINUTE))',[hash,user.id]);return 'akshara_session='+token;}
 cookie=await session(group);
 const other=users.find(u=>!['Developer','SuperAdmin'].includes(u.role)&&u.status==='Active'&&u.workspace_key);
 assert.ok(other,'Existing unit account available');otherCookie=await session(other);
});
after(async()=>{for(const token of tokens)await pool.execute('DELETE FROM app_sessions WHERE token_hash=?',[token]);await pool.end();});
test('calendar rejects impossible days and preserves leap days',()=>{assert.ok(validDay('2024-02-29'));assert.ok(!validDay('2026-02-29'));assert.ok(!validDay('2026-11-31'));assert.ok(!validMonth('2026-13'));assert.ok(validMonth('2026-11'));});
test('ASSM shift workspace and bank references reconcile; unprocessed dates do not become absences',async()=>{
 for(const path of ['/api/shift-workspace','/api/shift-analytics','/api/bank-references'])assert.equal((await request(path+'?workspace=adisankara','')).status,401);
 const setup=await request('/api/shift-workspace?workspace=adisankara');assert.equal(setup.status,200);const s=await setup.json();assert.equal(s.shifts.length,5);assert.equal(s.source_all_shift_count,1058);assert.equal(s.fixed_count,111);assert.equal(s.default_shift_ids.length,3);assert.equal(s.default_employee_ids.length,1058);assert.equal(s.source_policy_status,'Draft');
 const bank=await request('/api/bank-references?workspace=adisankara');assert.equal(bank.status,200);const b=await bank.json();assert.equal(b.items.length,1058);assert.equal(new Set(b.items.filter(i=>i.linked).map(i=>i.employee_id)).size,1015);assert.equal(b.master_accounts,0);
 const analytics=await request('/api/shift-analytics?workspace=adisankara&from=2026-11-01&to=2026-11-02');assert.equal(analytics.status,200);const a=await analytics.json();assert.equal(a.total.absent,0);assert.equal(a.total.present,0);assert.equal(a.total.recorded_absence_rate,null);assert.ok(a.total.unprocessed>0);
 const invalid=await request('/api/shift-workspace/roster?workspace=adisankara',cookie,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({employee_ids:'invalid'})});assert.equal(invalid.status,422);
});
test('unauthenticated employee and migration data require login',async()=>{for(const path of ['/api/employees','/api/migration'])assert.equal((await request(path,'')).status,401);});
test('copied unit employee totals reconcile with source rows',async()=>{
 for(const unit of (await rows('_registry','workspaces'))){
  const response=await request('/api/employees?workspace='+unit.workspace_key);assert.equal(response.status,200,unit.workspace_key);
  const body=await response.json(),expected=(await rows(unit.workspace_key,'employees')).filter(e=>e.status!=='Archived').length;
  assert.equal(body.total,expected,unit.workspace_key);assert.ok(body.items.length<=25);
  assert.ok(body.items.every(e=>!('password'in e)&&!('office_email_password'in e)));
 }
});
test('core HO and ASSM screens load actual data',async()=>{for(const workspace of ['akshara_ho','adisankara'])for(const endpoint of ['bootstrap','dashboard','attendance','payroll/sources','readiness','shifts','notifications']){const response=await request('/api/'+endpoint+'?workspace='+workspace);assert.equal(response.status,200,workspace+'/'+endpoint);await response.json();}});
test('ASSM wage and bank source reconciliation is retained',async()=>{const body=await(await request('/api/payroll/sources?workspace=adisankara')).json();assert.equal(body.total,1213);assert.equal(body.summary.matched_wage_profiles,1143);assert.equal(body.summary.wage_codes_not_in_master,70);});
test('invalid unit and impossible date ranges are rejected',async()=>{assert.equal((await request('/api/employees?workspace=missing')).status,403);for(const path of ['/api/dashboard?day=2026-02-30','/api/attendance?from=2026-11-31&to=2026-12-01','/api/attendance?from=2026-11-20&to=2026-11-01','/api/readiness?month=2026-13'])assert.equal((await request(path)).status,422,path);});
test('unit account cannot read another unit or migration checks',async()=>{const users=await rows('_registry','users');const u=users.find(u=>!['Developer','SuperAdmin'].includes(u.role)&&u.status==='Active'&&u.workspace_key);const target=u.workspace_key==='akshara_ho'?'adisankara':'akshara_ho';assert.equal((await request('/api/employees?workspace='+target,otherCookie)).status,403);assert.equal((await request('/api/migration',otherCookie)).status,403);});
test('every configured register is readable for an existing group account',async()=>{const boot=await(await request('/api/bootstrap?workspace=akshara_ho')).json();for(const area of ['hr','admin'])for(const slug of Object.keys(boot.modules[area]))assert.equal((await request('/api/registers/'+area+'/'+slug+'?workspace=akshara_ho')).status,200,area+'/'+slug);});
test('local pages and missing API routes return the right content',async()=>{const missing=await request('/api/does-not-exist');assert.equal(missing.status,404);assert.match(missing.headers.get('content-type'),/json/);const page=await fetch(base);assert.equal(page.status,200);assert.match(await page.text(),/<div id="root">/);});
test('monthly punch status reconciles with saved rows and never asserts live connectivity',async()=>{
 const assm=await(await request('/api/punch-status?workspace=adisankara&month=2026-11')).json(),assmRows=(await read('adisankara','raw_punches')).filter(p=>String(p.punch_time).startsWith('2026-11'));assert.equal(assm.saved_punches,assmRows.length);assert.equal(assm.held_punches,assmRows.filter(p=>p.import_hold).length);assert.equal(assm.live_connection_verified,false);
 const response=await request('/api/punch-status?workspace=akshara_ho&month=2026-11');assert.equal(response.status,200);const body=await response.json(),punches=await read('akshara_ho','raw_punches');
 assert.equal(body.saved_punches,punches.filter(p=>String(p.punch_time).slice(0,7)==='2026-11').length);assert.equal(body.last_saved_punch,punches.reduce((last,p)=>String(p.punch_time)>last?String(p.punch_time):last,'')||null);assert.equal(body.live_connection_verified,false);
 assert.equal((await request('/api/punch-status?workspace=akshara_ho&month=2026-13')).status,422);assert.equal((await request('/api/punch-status','')).status,401);
});
