from pathlib import Path
root=Path(__file__).resolve().parent.parent
def change(file,old,new):
 p=root/file;s=p.read_text(encoding='utf-8');assert old in s,(file,old[:90]);p.write_text(s.replace(old,new),encoding='utf-8')
change('src/main.jsx',"import {InteractiveLogin} from './login-ui';","import {InteractiveLogin} from './login-ui';\nimport {CandidateRegistration,MyInterviews} from './interview-ui';")
change('src/main.jsx'," if(!/^\\/(?:employee", " if(window.location.pathname==='/interview-registration')return <ConfigProvider theme={{token:palette}}><AntApp><CandidateRegistration/></AntApp></ConfigProvider>;\n if(!/^\\/(?:employee")
change('src/workflow-ui.jsx',"import {DocumentUploader} from './document-upload-ui';","import {DocumentUploader} from './document-upload-ui';\nimport {RegistrationLink,InterviewActions,MyInterviews} from './interview-ui';")
change('src/workflow-ui.jsx',"</div><section className=\"panel\"><ErrorNotice error={meta.error||records.error}/>","</div>{slug==='recruitment'&&<><RegistrationLink workspace={workspace}/><MyInterviews workspace={workspace}/></>}<section className=\"panel\"><ErrorNotice error={meta.error||records.error}/>")
change('src/workflow-ui.jsx',"{slug==='recruitment'&&meta.data?.canReview&&<RecruitmentStage", "{slug==='recruitment'&&(meta.data?.canCreate||meta.data?.canReview)&&<InterviewActions key={selected.version} record={selected} workspace={workspace} onSaved={refresh}/>} {slug==='recruitment'&&meta.data?.canReview&&<RecruitmentStage")
change('src/workflow-ui.jsx','<Drawer width={900} title={(editor?.id?', '<Drawer className="full-form-drawer" width="100%" title={(editor?.id?')
change('src/workflow-ui.jsx','<Drawer width={940} title={\'Edit profile', '<Drawer className="full-form-drawer" width="100%" title={\'Edit profile')
change('src/employee-ui.jsx',"import {TeamApprovals} from './team-ui';","import {TeamApprovals} from './team-ui';\nimport {MyInterviews} from './interview-ui';")
change('src/employee-ui.jsx','<OfficePunch/><TeamApprovals/>','<OfficePunch/><TeamApprovals/><MyInterviews workspace={user.workspace}/>')
change('src/interview-ui.jsx',"assignedOnly?null:","assignedOnly?'/interviews/mine?'+query(workspace):")
change('src/interview-ui.jsx',"InputNumber,Select,Space,Table,Tag","InputNumber,Select,Space,Table,Tag,Checkbox")
change('src/interview-ui.jsx','<input type="checkbox" onChange={e=>form.setFieldValue(\'consent\',e.target.checked)}/>','<Checkbox>I agree to share these details with HR for recruitment.</Checkbox>')
change('src/interview-ui.jsx','<p>I agree to share these details with HR for recruitment.</p>','')
with (root/'src/styles.css').open('a',encoding='utf-8') as f:f.write('\n.candidate-page{min-height:100vh;background:linear-gradient(140deg,#143c62,#08765b);padding:40px 20px}.candidate-form{max-width:1000px;margin:auto}.candidate-form h1{font-size:28px}.full-form-drawer .ant-drawer-body>form,.full-form-drawer .ant-drawer-body>.ant-alert{max-width:1200px;margin-left:auto;margin-right:auto}.full-form-drawer .ant-drawer-body{background:#f4f8fa}.full-form-drawer .profile-form-section{background:white;padding:24px;border-radius:14px;margin:18px 0}.candidate-form .ant-form-item{margin-bottom:24px}\n')
print('Review UI updated')
