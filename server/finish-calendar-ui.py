from pathlib import Path
root=Path(__file__).resolve().parent.parent
def change(file,old,new):
 p=root/file;s=p.read_text(encoding='utf-8');assert old in s,(file,old[:80]);p.write_text(s.replace(old,new),encoding='utf-8')
change('src/main.jsx',"import {ManualAttendance} from './manual-attendance';","import {ManualAttendance} from './manual-attendance';\nimport {PayrollCalendarMaster} from './payroll-calendar-ui';")
change('src/main.jsx',"else if(page==='settings')content=<SettingsScreen key={workspace} workspace={workspace}/>;", "else if(page==='settings')content=<><PayrollCalendarMaster key={'calendar'+workspace} workspace={workspace}/><SettingsScreen key={workspace} workspace={workspace}/></>;")
change('src/workflow-ui.jsx',"gross:rows[id]?.gross??employees.data?.find(p=>p.id===id)?.gross", "gross:Object.hasOwn(rows[id]||{},'gross')?rows[id].gross:employees.data?.find(p=>p.id===id)?.gross")
change('src/workflow-ui.jsx',"value={rows[r.id]?.[key]??(key==='gross'?r.gross:undefined)}", "value={Object.hasOwn(rows[r.id]||{},key)?rows[r.id][key]:(key==='gross'?r.gross:undefined)}")
change('src/workflow-ui.jsx',"function change(id,field,value){setRows", "useEffect(()=>{if(!editing){setRows({});setSelected([]);setAttendanceNote('');}},[payrollMonth,workspace]);function change(id,field,value){setRows")
change('server/rules.mjs',"if([working,paid].some", "if([working,rowWorking,paid].some")
change('server/workflows.mjs',"'Gross reference','Payable days'", "'Gross / rate input','Wage basis','Period days','Payable days'")
change('server/workflows.mjs',"p.month,r.monthly_gross,r.paid_days", "p.month,r.monthly_gross,r.wage_basis||'Monthly',r.working_days||p.working_days,r.paid_days")
change('server/payroll-documents.mjs',"'<br>Working days: '", "'<br>Wage basis: '+esc(r.wage_basis||'Monthly')+'<br>Working days: '")
change('server/ho-punch-sync.mjs',"for(const row of plan.records)await insert(db,'akshara_ho','raw_punches',{...row,imported_at:stamp()},actor,'ho_live_punch_import');", "let nextId=(await read('akshara_ho','raw_punches',db)).reduce((m,r)=>Math.max(m,Number(r.id)||0),0);for(let start=0;start<plan.records.length;start+=200){const time=stamp(),part=plan.records.slice(start,start+200).map(r=>({...r,id:++nextId,imported_at:time}));await db.query('INSERT INTO app_rows(scope,table_name,row_key,record_json) VALUES ?',[part.map(r=>['akshara_ho','raw_punches',JSON.stringify([r.id]),JSON.stringify(r)])]);await db.query('INSERT INTO app_audit(scope,actor_id,action,table_name,row_key,before_json,after_json,created_at) VALUES ?',[part.map(r=>['akshara_ho',actor.id,'ho_live_punch_import','raw_punches',JSON.stringify([r.id]),null,JSON.stringify(r),time])]);}")
print('Calendar master, category denominators and statement columns connected')
