import fs from 'node:fs/promises';
import {read,transact} from './store.mjs';
import {pool} from './db.mjs';
import {Workflows} from './workflows.mjs';
import {preparation,prepareInputs} from './payroll-preparation.mjs';
const apply=process.argv.includes('--apply'),cutoff='2026-11-23',month='2026-11',report=[];
try{
 const users=await read('_registry','users'),actor=users.find(u=>u.username==='local.review'&&u.role==='Developer'&&u.status==='Active'),approver=users.find(u=>u.role==='SuperAdmin'&&u.status==='Active');if(!actor||!approver)throw Error('Local review identity / SuperAdmin unavailable.');
 for(const scope of ['akshara_ho','adisankara'])await transact(scope,actor,async db=>{const w=new Workflows(scope,actor,db),p=await preparation(w,month,cutoff),item={scope,before:p.summary,applied:false};
  if(apply){const folder=new URL('../var/private-backups/',import.meta.url);await fs.mkdir(folder,{recursive:true});const backup={scope,created_at:new Date().toISOString(),tables:{}};for(const table of ['module_records','payroll_rate_inputs','payroll_preparation_actions'])backup.tables[table]=await read(scope,table,db);await fs.writeFile(new URL(scope+'-trial-'+Date.now()+'.json',folder),JSON.stringify(backup));
   Object.assign(item,await prepareInputs(w,{month,cutoff,confirmed:true,stage_profiles:true,source_version:p.source_version}));
   if(p.summary.complete_attendance_rows){const record=await w.submitPunchRun({from:month+'-01',to:cutoff,confirmed:true,preview_version:p.preview_version,reviewer_id:approver.id});item.attendance_approval={id:record.id,status:record.status,complete_rows:record.payload.rows.length,exceptions:record.payload.exception_rows.length};}
   item.applied=true;
  }report.push(item);
 });
 await fs.writeFile(new URL('../var/HO-ASSM-November-Trial-Preparation.json',import.meta.url),JSON.stringify({cutoff,month,report},null,2));console.log(JSON.stringify({cutoff,month,report},null,2));
}finally{await pool.end();}
