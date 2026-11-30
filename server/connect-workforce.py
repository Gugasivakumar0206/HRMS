from pathlib import Path
root=Path(__file__).resolve().parent.parent
def change(file,old,new):
 p=root/file;s=p.read_text(encoding='utf-8');
 if new!=old and new in s:return
 assert old in s,(file,old[:80]);p.write_text(s.replace(old,new),encoding='utf-8')
change('server/workflows.mjs',"import {installFuel} from './fuel-tools.mjs';","import {installFuel} from './fuel-tools.mjs';\nimport {workforceDefinitions,onRoll,employed,superFlow,applyWorkforce,bmiValue} from './workforce-tools.mjs';\nimport {installWorkforce} from './workforce-api.mjs';\nimport {installBonus,approveBonus} from './bonus-tools.mjs';\nimport {installExpenseMasters} from './expense-masters.mjs';")
change('server/workflows.mjs',"const profileDefinition=clone(modules.hr.onboarding);", "Object.assign(special,workforceDefinitions);\nObject.assign(modules.hr.onboarding[2],{on_roll:'On roll (default Yes)',emer_cnct_relationship:'Emergency contact relationship'});\nconst profileDefinition=clone(modules.hr.onboarding);")
change('server/workflows.mjs',"async flow(area,module,payload,reviewerId){", "async flow(area,module,payload,reviewerId){\n  if(module==='onboarding'&&payload.require_superadmin)return superFlow(this,{superadmin_id:payload.superadmin_id});")
change('server/workflows.mjs',"'common-shift-policy','shift-roster'].includes(module)", "'common-shift-policy','shift-roster',...Object.keys(workforceDefinitions)].includes(module)")
change('server/workflows.mjs',"String(p.machine_id)===String(values.machine_id)", "employed(p)&&String(p.machine_id)===String(values.machine_id)")
change('server/workflows.mjs',"return {...values,application:app,asset_requests:assetRequests(input.asset_requests)};", "return {...values,on_roll:values.on_roll??'1',require_superadmin:input.require_superadmin===true,superadmin_id:input.superadmin_id?Number(input.superadmin_id):null,application:app,asset_requests:assetRequests(input.asset_requests)};")
change('server/workflows.mjs',"if(['profile-changes','attendance-run','common-shift-policy','shift-roster'].includes(module))", "if(['profile-changes','attendance-run','common-shift-policy','shift-roster',...Object.keys(workforceDefinitions)].includes(module))")
change('server/workflows.mjs',"if(changes.status&&!['Active','Rejoined','Archived','Pending verification'].includes(changes.status))", "if(changes.status&&!['Active','Rejoined','Archived','Pending verification'].includes(changes.status))")
change('server/workflows.mjs',"async apply(record,payload){", "async apply(record,payload){\n  if(Object.keys(workforceDefinitions).includes(record.module)&&record.module!=='bonus-run')await applyWorkforce(this,record,payload);\n  if(record.module==='bonus-run')await approveBonus(this,record,payload);")
change('server/workflows.mjs',"delete values.asset_requests;const people", "delete values.asset_requests;delete values.require_superadmin;delete values.superadmin_id;const people")
change('server/workflows.mjs',"installFuel(app,{context,mutation});", "installFuel(app,{context,mutation});\n installWorkforce(app,{context,mutation});\n installBonus(app,{context,mutation});\n installExpenseMasters(app,{context,mutation});")
change('server/workflows.mjs',"profile_fields:profileDefinition[2],application_fields:applicationFields", "expense_types:await w.all('expense_types'),vendors:await w.all('vendors'),superadmins:(await w.all('users','_registry')).filter(u=>u.role==='SuperAdmin'&&u.status==='Active'&&Number(u.id)!==Number(w.actor.id)).map(u=>({id:u.id,name:u.name})),profile_fields:profileDefinition[2],application_fields:applicationFields")
change('server/workflows.mjs',"res.json({...safe,version:version(employee),application,application_version:version(application)})", "res.json({...safe,on_roll:onRoll(employee)?'1':'0',bmi:bmiValue(application),bmi_review:bmiValue(application)!==null?'HR review — no automatic medical fitness decision':null,version:version(employee),application,application_version:version(application)})")
change('server/rules.mjs',"export const enums={", "export const enums={on_roll:['0','1'],")
change('server/index.mjs',"import {installPublicInterviews}","import {onRoll} from './workforce-tools.mjs';\nimport {installPublicInterviews}")
change('server/index.mjs',"'common-shift-policy','shift-roster'].includes(slug)", "'common-shift-policy','shift-roster','service-change','employee-transfer','manpower-slots','manpower-request','bonus-run'].includes(slug)")
change('server/index.mjs',"const all=await people(key),q=", "const all=await people(key),roll=String(req.query.roll||'on-roll'),q=")
change('server/index.mjs',"let result=all.filter(p=>!q||", "let result=all.filter(p=>roll==='total'||roll==='left'?roll==='total'||p.status==='Left':onRoll(p)).filter(p=>!q||")
change('server/index.mjs',"result.sort((a,b)=>a.full_name.localeCompare(b.full_name));", "result.sort((a,b)=>String(a.department).localeCompare(String(b.department))||String(a.designation||'').localeCompare(String(b.designation||''))||a.full_name.localeCompare(b.full_name));")
change('server/index.mjs',"designation:p.designation,phone:p.phone,status:p.status", "designation:p.designation,phone:p.phone,status:p.status,on_roll:onRoll(p)?'1':'0'")
change('server/index.mjs',"res.json({...paged(list,req),departments:", "res.json({...paged(list,req),counts:{total:all.length,on_roll:all.filter(onRoll).length,left:all.filter(p=>p.status==='Left').length},departments:")
print('Workforce approval, on-roll, bonus and expense-master APIs connected')
