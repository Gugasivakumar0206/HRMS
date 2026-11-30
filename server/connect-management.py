from pathlib import Path
root=Path(__file__).resolve().parent.parent
def change(file,old,new):
 p=root/file;s=p.read_text(encoding='utf-8');assert old in s,(file,old[:70]);p.write_text(s.replace(old,new),encoding='utf-8')
change('server/workflows.mjs',"import {installFuel} from './fuel-tools.mjs';","import {installFuel} from './fuel-tools.mjs';\nimport {installManagementOverview} from './management-overview.mjs';")
change('server/workflows.mjs',"installFuel(app,{context,mutation});", "installFuel(app,{context,mutation});\n installManagementOverview(app);")
change('src/main.jsx',"import {ManualAttendance} from './manual-attendance';","import {ManualAttendance} from './manual-attendance';\nimport {ManagementOverview} from './management-ui';")
change('src/main.jsx',"const nav=[", "const nav=[...(['Developer','SuperAdmin'].includes(user.role)?[['management','Management Overview',BarChartOutlined]]:[]),")
change('src/main.jsx',"else if(page==='settings')", "else if(page==='management')content=<ManagementOverview key={workspace} workspace={workspace}/>;\n else if(page==='settings')")
change('src/management-ui.jsx',"state=useData('/management/overview?", "state=useData('/management/overview?")
change('src/management-ui.jsx',"const [from,setFrom]", "const [from,setFrom]")
change('src/management-ui.jsx',"async function review(){", "async function openReview(record,action){try{const detail=await api('/management/record/'+encodeURIComponent(record.unit)+'/'+record.id);setError('');setRemarks('');setDecision({record,action,detail});}catch(e){message.error(e.message);}}async function review(){")
change('src/management-ui.jsx',"onClick={()=>{setError('');setDecision({record:r,action:'Approved'});}}", "onClick={()=>openReview(r,'Approved')}")
change('src/management-ui.jsx',"onClick={()=>{setError('');setDecision({record:r,action:'Rejected'});}}", "onClick={()=>openReview(r,'Rejected')}")
change('src/management-ui.jsx',"<Input.TextArea value={remarks}", "<pre style={{maxHeight:350,overflow:'auto',whiteSpace:'pre-wrap',background:'#edf3f6',padding:16}}>{JSON.stringify(decision?.detail?.payload,null,2)}</pre><Input.TextArea value={remarks}")
print('Management budget/cost/approval screens connected')
