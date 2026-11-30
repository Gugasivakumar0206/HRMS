from pathlib import Path
root=Path(__file__).resolve().parent.parent
def change(file,old,new):
 p=root/file;s=p.read_text(encoding='utf-8');assert old in s,(file,old[:60]);p.write_text(s.replace(old,new),encoding='utf-8')
change('src/main.jsx',"import {ManualAttendance} from './manual-attendance';","import {ManualAttendance} from './manual-attendance';\nimport {PolicyLibrary} from './policy-ui';")
change('src/main.jsx',"['templates','Forms & Templates',FileTextOutlined]","['policy-library','Published Policies',SafetyOutlined],['templates','Forms & Templates',FileTextOutlined]")
change('src/main.jsx'," else if(page==='templates')", " else if(page==='policy-library')content=<><PolicyLibrary workspace={workspace}/><NativeRegister workspace={workspace} area=\"hr\" slug=\"policies\"/></>;\n else if(page==='templates')")
change('src/workflow-ui.jsx',"<Button href={'/api/payroll/'+selected.id+'/export?'+query(workspace)}>Salary register CSV</Button>","<Button href={'/api/payroll/'+selected.id+'/export?'+query(workspace)}>Salary register CSV</Button><Button target=\"_blank\" href={'/api/payroll/'+selected.id+'/payslips?'+query(workspace)}>Salary slips / print PDF</Button>")
change('src/workflow-ui.jsx',"{slug==='policies'&&<Button href=", "{slug==='policies'&&selected.status==='Approved'&&<Button onClick={async()=>{try{await api('/policy-library/'+selected.id+'/share?'+query(workspace),{method:'POST',body:JSON.stringify({version:selected.version})});message.success('Published to all unit HR policy libraries.');}catch(e){message.error(e.message);}}}>SuperAdmin: publish to all HR units</Button>}{slug==='policies'&&<Button href=")
change('server/payroll-documents.mjs','amount(r.gross)','amount(r.monthly_gross)')
change('server/payroll-documents.mjs',"+((r.deduction_lines||[]).length?", "+'<tr><td>Additional earnings</td><td>'+amount(r.extra)+'</td></tr>'+((r.deduction_lines||[]).length?")
change('server/payroll-documents.mjs',"+'<tr class=\"total\"><td>Net salary", "+'<tr><td>Rounding adjustment</td><td>'+amount(Number(r.net)-(Number(r.earned)+Number(r.extra||0)-Number(r.deductions||0)))+'</td></tr><tr class=\"total\"><td>Net salary")
change('server/interviews.mjs',"if(req.body.website)problem", "if(req.body.consent!==true)problem(422,'Confirm consent to share your details with HR.');if(req.body.website)problem")
change('server/workflows.mjs',"if(area==='admin'&&module==='licences'){if(!draft&&", "if(area==='admin'&&module==='licences'){if(payload.last_renewal_date&&(!validDay(payload.last_renewal_date)||payload.last_renewal_date>day()||payload.last_renewal_date<payload.issue_date))problem(422,'Check the last renewal date.');if(!draft&&")
print('Policy, payslip and licence UI updated')
