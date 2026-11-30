import fs from 'node:fs/promises';
import {pool,rows} from './db.mjs';
const units=[];
for(const unit of await rows('_registry','workspaces')){
 const people=(await rows(unit.workspace_key,'employees')).filter(p=>p.status!=='Archived');
 const fields=['machine_id','shift_id','weekoff','phone','wage_type','basic_salary','account_no','ifsc_code','reporting_to_emp_id'];
 const raw=await rows(unit.workspace_key,'raw_punches'),attendance=await rows(unit.workspace_key,'attendance');
 units.push({unit:unit.workspace_key,name:unit.display_name,profiles:people.length,available:Object.fromEntries(fields.map(field=>[field,people.filter(p=>p[field]!==null&&p[field]!==undefined&&p[field]!==''&&(field!=='basic_salary'||Number(p[field])>0)).length])),november_raw_events:raw.filter(p=>String(p.punch_time).startsWith('2026-11')).length,november_attendance:attendance.filter(p=>String(p.att_date).startsWith('2026-11')).length,latest_saved_punch:raw.reduce((latest,p)=>String(p.punch_time)>latest?p.punch_time:latest,'')||null});
}
const verified=JSON.parse(await fs.readFile(new URL('../migration/verified.json',import.meta.url)));
const assm=JSON.parse(await fs.readFile(new URL('../migration/assm-october-sources.json',import.meta.url)));
const report={checked_at:new Date().toISOString(),period:'2026-11',copied_records:verified.databases.reduce((s,d)=>s+d.rows,0),units,assm_october:assm.summary,verification:{api_tests:9,legacy_checks:['HR overview counts and payroll workbench rendering','Directory filters and attendance date boundaries','Payroll draft proration, rounding, input validation and save with rollback'],visual:'Blocked: browser and desktop tools fail to initialize their Node kernel.'}};
await fs.writeFile(new URL('../migration/review-status.json',import.meta.url),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));await pool.end();
