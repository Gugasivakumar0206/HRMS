from pathlib import Path
root=Path(__file__).resolve().parent.parent
def change(file,old,new):
 p=root/file;s=p.read_text(encoding='utf-8');assert old in s,(file,old[:80]);p.write_text(s.replace(old,new),encoding='utf-8')
change('src/workflow-ui.jsx',"import {DocumentUploader} from './document-upload-ui';","import {DocumentUploader} from './document-upload-ui';\nimport {AssetRequestFields} from './company-assets-ui';")
change('src/workflow-ui.jsx',"{slug==='onboarding'&&<ApplicationFields meta={meta.data}/>","{slug==='onboarding'&&<><ApplicationFields meta={meta.data}/><AssetRequestFields/></>")
change('src/main.jsx',"import {ManualAttendance} from './manual-attendance';","import {ManualAttendance} from './manual-attendance';\nimport {ProfileCompanyAssets} from './company-assets-ui';")
change('src/main.jsx','{profile&&<ProfileDocuments workspace={workspace} employeeId={profile.id}/>}', '{profile&&<><ProfileDocuments workspace={workspace} employeeId={profile.id}/><ProfileCompanyAssets workspace={workspace} employeeId={profile.id}/></>}')
change('src/employee-ui.jsx',"import {TeamApprovals} from './team-ui';","import {TeamApprovals} from './team-ui';\nimport {EmployeeCompanyAssets} from './company-assets-ui';")
change('src/employee-ui.jsx','<OfficePunch/><TeamApprovals/>','<OfficePunch/><TeamApprovals/><EmployeeCompanyAssets workspace={user.workspace}/>')
change('src/asset-ui.jsx',"import {NativeRegister} from './workflow-ui';","import {NativeRegister} from './workflow-ui';\nimport {CompanyAssetCentre} from './company-assets-ui';")
change('src/asset-ui.jsx',"{key:'assignments',label:'Staff asset allocation',children:<NativeRegister workspace={workspace} area=\"hr\" slug=\"assets\"/>}","{key:'allocation',label:'Allocation & handover',children:<CompanyAssetCentre workspace={workspace}/>},{key:'assignments',label:'Previous allocation register',children:<NativeRegister workspace={workspace} area=\"hr\" slug=\"assets\"/>}")
change('src/asset-ui.jsx',"<Tabs items={[{key:'support'", "<Tabs items={[{key:'allocation',label:'EDP allocation & handover',children:<CompanyAssetCentre workspace={workspace} queue=\"EDP\"/>},{key:'support'")
print('Asset screens connected')
