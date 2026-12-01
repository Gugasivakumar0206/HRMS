import path from 'node:path';import fs from 'node:fs/promises';import {pathToFileURL} from 'node:url';import {createRequire} from 'node:module';
const started=Date.now(),root=path.resolve(process.argv[2]||''),scope=process.argv[3]||'akshara_ho',month=process.argv[4]||'2026-11';let pool;
const deadline=setTimeout(()=>{console.error('Diagnostic exceeded 75 seconds. The last Reading line identifies the pending table. No data was changed.');process.exit(1);},75000);deadline.unref();
try{
 if(!process.argv[2]||!['akshara_ho','adisankara'].includes(scope)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('Provide installed server root, unit and month.');
 const app=path.join(root,'app');process.chdir(app);const require=createRequire(path.join(app,'package.json'));const env=require('dotenv').config({path:path.join(app,'.env'),override:true,quiet:true});if(env.error)throw Error('Installed app environment unavailable');
 const database=await import(pathToFileURL(path.join(app,'server/db.mjs')).href);pool=database.pool;
 if(database.database!=='akshara_hrms_server'||!['127.0.0.1','localhost'].includes(database.connectionOptions.host))throw Error('Expected the local installed HRMS database.');
 const {read}=await import(pathToFileURL(path.join(app,'server/store.mjs')).href),{attendanceView}=await import(pathToFileURL(path.join(app,'server/attendance-view.mjs')).href),tables=['employees','attendance','raw_punches','departments','shift_timings','module_records','rotation_policies'],values={},timings={};
 for(const table of tables){console.log('Reading '+table+'...');const before=Date.now();values[table]=await read(scope,table);timings[table]={rows:values[table].length,ms:Date.now()-before};}
 const today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}),end=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).toISOString().slice(0,10),to=end<today?end:today;
 console.log('Calculating monthly attendance...');const before=Date.now(),r=attendanceView({employees:values.employees,attendance:values.attendance,raw:values.raw_punches,departments:values.departments,shifts:values.shift_timings,records:values.module_records,series:values.rotation_policies,from:month+'-01',to,roll:'total'});
 console.log(JSON.stringify({read_only:true,scope,month,profiles:r.items.length,days:r.dates.length,summary:r.summary,period_saved_events:r.coverage.raw_events,read_timings:timings,calculate_ms:Date.now()-before,total_ms:Date.now()-started},null,2));
}catch(e){console.error('Attendance diagnostic failed: '+(e.code||e.message));process.exitCode=1;}finally{clearTimeout(deadline);if(pool)await pool.end();}
