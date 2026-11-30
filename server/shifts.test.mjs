import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {detectSessions,saveCommonPolicy,shiftAnalytics} from './shift-tools.mjs';
import {version,transact,write,insert,operationalSchema} from './store.mjs';
import {pool,rows} from './db.mjs';
import {Workflows} from './workflows.mjs';
const shifts=[{id:1,shift_name:'A',start_time:'08:00',end_time:'16:00'},{id:2,shift_name:'B',start_time:'16:00',end_time:'00:00'},{id:3,shift_name:'C',start_time:'00:00',end_time:'08:00'}];
const policy=(list=shifts)=>({id:1,module:'common-shift-policy',status:'Approved',payload:{employee_ids:[1],shift_ids:list.map(s=>s.id),shift_versions:Object.fromEntries(list.map(s=>[s.id,version(s)])),effective_from:'2031-01-01',early_minutes:60,late_minutes:120,exit_buffer_minutes:60}});
const events=pairs=>pairs.map(([punch_time,direction='UNKNOWN'],i)=>({id:i+1,punch_time,direction}));
test('fractional-second punches keep separate provenance rather than becoming timestamp duplicates',()=>{
 const result=detectSessions(events([['2031-01-01 08:00:00.001','IN'],['2031-01-01 08:00:00.900','OUT']]),[policy()],shifts,1);assert.equal(result.sessions.length,1);assert.equal(result.sessions[0].closed,true);assert.equal(result.sessions[0].punches.length,2);
});
test('common pool detects A, B midnight exit and C calendar date, retaining duplicate provenance',()=>{
 const result=detectSessions(events([['2031-01-01 08:01:00','IN'],['2031-01-01 08:01:00','IN'],['2031-01-01 16:00:00','OUT'],['2031-01-02 16:02:00','IN'],['2031-01-03 00:00:00','OUT'],['2031-01-04 00:02:00','IN'],['2031-01-04 08:00:00','OUT']]),[policy()],shifts,1);
 assert.equal(result.holds.length,0);assert.deepEqual(result.sessions.map(s=>[s.date,s.shift.id,s.punches.length]),[['2031-01-01',1,3],['2031-01-02',2,2],['2031-01-04',3,2]]);
});
test('ambiguous starts, stale pools, isolated exits and double shifts remain held',()=>{
 const overlap=[...shifts,{id:4,shift_name:'Technical',start_time:'08:00',end_time:'18:00'}];
 assert.match(detectSessions(events([['2031-01-01 08:00:00','IN']]),[policy(overlap)],overlap,1).holds[0].reason,/Ambiguous/);
 assert.match(detectSessions(events([['2031-01-01 16:00:00','IN']]),[policy()],shifts.map(s=>s.id===1?{...s,end_time:'17:00'}:s),1).holds[0].reason,/revalidation/);
 assert.match(detectSessions(events([['2031-01-01 16:00:00','OUT']]),[policy()],shifts,1).holds[0].reason,/without/);
 const doubled=detectSessions(events([['2031-01-01 00:00:00','IN'],['2031-01-01 08:00:00','OUT'],['2031-01-01 16:00:00','IN'],['2031-01-02 00:00:00','OUT']]),[policy()],shifts,1);assert.equal(doubled.sessions.length,0);assert.ok(doubled.holds.some(h=>h.reason.includes('Multiple shifts')));
 assert.equal(detectSessions(events([['2031-01-01 08:00:00']]),[{...policy(),status:'Draft'}],shifts,1).sessions.length,0);
});
test('common shift approval and attendance posting preserve fixed masters; analytics distinguish rostered absence and unprocessed days',async()=>{
 await operationalSchema();const users=await rows('_registry','users'),creator=users.find(u=>u.role==='Developer'&&u.status==='Active'),reviewer=users.find(u=>u.role==='SuperAdmin'&&u.status==='Active');
 await transact('akshara_ho',creator,async db=>{
  const w=new Workflows('akshara_ho',creator,db),approver=new Workflows('akshara_ho',reviewer,db),person=(await w.all('employees')).find(p=>p.status==='Active'),other=(await w.all('employees')).find(p=>p.status==='Active'&&p.id!==person.id),otherVersion=version(other);
  await write(db,w.scope,'employees',{...person,shift_id:null},creator,'rollback_fixture');
  const poolShifts=[];for(const {id,...s} of shifts)poolShifts.push(await insert(db,w.scope,'shift_timings',{...s,grace_minutes:5},creator,'rollback_fixture'));
  const input={employee_ids:[person.id],shift_ids:poolShifts.map(s=>s.id),effective_from:'2031-01-01',early_minutes:60,late_minutes:120,exit_buffer_minutes:60,confirmed:true,reviewer_id:reviewer.id};
  await assert.rejects(()=>saveCommonPolicy(w,{...input,confirmed:false}),e=>e.status===422);
  const request=await saveCommonPolicy(w,input);assert.equal(request.status,'Pending');
  for(const [time,direction] of [['2031-01-02 16:02:00','IN'],['2031-01-03 00:00:00','OUT']])await insert(db,w.scope,'raw_punches',{emp_id:person.id,employee_code:person.emp_code,punch_time:time,direction},creator,'rollback_fixture');
  assert.equal((await w.punchPreview({from:'2031-01-02',to:'2031-01-02'})).rows.length,0);
  await assert.rejects(()=>w.decide(request.id,{decision:'Approved',version:request.version,remarks:'Self review forbidden'}),e=>e.status===403);
  await approver.decide(request.id,{decision:'Approved',version:request.version,remarks:'Rollback approval test'});
  const preview=await w.punchPreview({from:'2031-01-02',to:'2031-01-02'});assert.equal(preview.rows.length,1);assert.equal(preview.rows[0].shift_id,poolShifts[1].id);assert.equal(preview.rows[0].clock_out,'00:00');
  const run=await w.submitPunchRun({...preview,confirmed:true,reviewer_id:reviewer.id});await approver.decide(run.id,{decision:'Approved',version:run.version,remarks:'Rollback attendance test'});
  assert.equal((await w.all('attendance')).find(a=>a.emp_id===person.id&&a.att_date==='2031-01-02').shift_id,poolShifts[1].id);assert.equal((await w.employee(person.id)).shift_id,null);assert.equal(version(await w.employee(other.id)),otherVersion);
  for(const date of ['2031-01-03','2031-01-04'])await insert(db,w.scope,'attendance',{emp_id:person.id,att_date:date,status:'Absent'},creator,'rollback_fixture');
  await insert(db,w.scope,'module_records',{module:'shift-roster',status:'Approved',payload:JSON.stringify({employee_ids:[person.id],shift_id:poolShifts[0].id,from:'2031-01-04',to:'2031-01-04'})},creator,'rollback_fixture');
  const report=await shiftAnalytics(w,'2031-01-02','2031-01-05');assert.equal(report.by_shift.find(s=>s.shift==='Common pool - shift not detected').absent,1);assert.equal(report.by_shift.find(s=>s.shift==='A').absent,1);assert.equal(report.by_shift.find(s=>s.shift==='B').present,1);assert.ok(report.total.unprocessed>0);assert.equal(report.total.recorded_absence_rate,66.67);
  await write(db,w.scope,'shift_timings',{...poolShifts[0],end_time:'17:00'},creator,'rollback_fixture');assert.equal((await w.punchPreview({from:'2031-01-02',to:'2031-01-02'})).rows.length,0);
 },{rollback:true});
});
after(()=>pool.end());
