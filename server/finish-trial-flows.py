from pathlib import Path
root=Path(__file__).resolve().parent.parent
def change(file,old,new):
 p=root/file;s=p.read_text(encoding='utf-8');assert old in s,(file,old[:60]);p.write_text(s.replace(old,new),encoding='utf-8')
change('src/workflow-ui.jsx',"const definition=meta.data?.definition;const selectedEmployeeCode=Form.useWatch('employee_code',form);", "const definition=meta.data?.definition;const selectedEmployeeCode=Form.useWatch('employee_code',form);const milkQuantity=Form.useWatch('quantity',form),milkRate=Form.useWatch('rate',form);useEffect(()=>{if(slug==='milk'&&milkQuantity!=null&&milkRate!=null)form.setFieldValue('amount',Math.round(Number(milkQuantity)*Number(milkRate)*100)/100);},[slug,milkQuantity,milkRate,form]);")
change('src/hr-applications.jsx',"Advance approval records the request; it does not release payment.","Past-date trial applications are allowed. Leave / OD needs conflict-free attendance and leave balance; permission keeps its approved time window without automatically deducting salary. Approved payroll periods need an authorised adjustment. Advance approval records the request; it does not release payment.")
change('server/workflows.mjs',"if(area==='admin'&&module==='fuel'&&!draft){if", "if(area==='admin'&&module==='fuel'&&!draft){if(payload.event_date>day())problem(422,'Future fuel transactions cannot be posted.');if(!payload.card_id)payload.card_name=null;if")
change('server/fuel-tools.mjs',"prior.filter(p=>p.source_fingerprint).map(p=>[p.source_fingerprint,p])", "prior.filter(p=>p.card_id&&p.transaction_reference).map(p=>[createHash('sha256').update(JSON.stringify([Number(p.card_id),String(p.transaction_reference).toUpperCase()])).digest('hex'),p])")
change('server/fuel-tools.mjs',"const {write}=await import('./store.mjs');", "const {write}=await import('./store.mjs');")
print('Backdated trial and fuel validation connected')
