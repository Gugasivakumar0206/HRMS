from pathlib import Path
root=Path(__file__).resolve().parent.parent
def change(file,old,new):
 p=root/file;s=p.read_text(encoding='utf-8');assert old in s,(file,old[:90]);p.write_text(s.replace(old,new),encoding='utf-8')
change('src/main.jsx',"import {ManualAttendance} from './manual-attendance';","import {ManualAttendance} from './manual-attendance';\nimport {FuelWorkspace} from './fuel-ui';\nimport {AdminOperations} from './admin-operations-ui';")
change('src/main.jsx',"...(b?.modules?.admin?.edp?", "...((b?.modules?.admin?.eb||b?.modules?.admin?.travel||b?.modules?.admin?.milk)?[['admin-operations','Office Bills & Bookings',WalletOutlined]]:[]),...(b?.modules?.admin?.fuel?[['fuel-analytics','Fuel Cards & Analytics',CarOutlined]]:[]),...((b?.modules?.admin?.edp||b?.modules?.admin?.['edp-support'])?")
change('src/main.jsx'," else if(page==='edp-admin')", " else if(page==='fuel-analytics')content=<FuelWorkspace key={workspace} workspace={workspace}/>;\n else if(page==='admin-operations')content=<AdminOperations key={workspace} workspace={workspace} modules={b?.modules?.admin}/>;\n else if(page==='edp-admin')")
change('src/workflow-ui.jsx',"unit_id:['units','id','unit_name']", "card_id:['fuel_cards','id','name'],unit_id:['units','id','unit_name']")
change('src/workflow-ui.jsx',"const choices={", "const choices={booking_status:['Booked','Confirmed','Cancelled','Refund pending','Refunded'],")
change('src/workflow-ui.jsx',"exclude={['stage']}", "exclude={['stage','card_name']}")
change('server/workflows.mjs',"profile_fields:profileDefinition[2],application_fields:applicationFields", "fuel_cards:await w.all('fuel_cards'),profile_fields:profileDefinition[2],application_fields:applicationFields")
change('server/workflows.mjs',"['expenses','courier','edp']", "['expenses','courier','edp','milk','travel']")
change('src/workflow-ui.jsx',"['expenses','courier','edp']", "['expenses','courier','edp','milk','travel']")
change('src/fuel-ui.jsx',"onValuesChange={()=>setPreview(null)}", "onValuesChange={changed=>{if(!('confirmed' in changed))setPreview(null);}}")
with (root/'src/styles.css').open('a',encoding='utf-8') as f:f.write('\n.fuel-chart-row{display:flex;gap:16px;align-items:center;padding:12px 0}.fuel-chart-row>span{min-width:140px}.fuel-chart-row>b{font-size:14px}\n')
print('Office operations and fuel screens connected')
