import {PunchMappingReview} from './punch-mapping-review-ui';
import {HOPayrollWorkbook} from './ho-payroll-workbook-ui';
import {OrganisationMasters} from './organisation-masters-ui';
import {BreakdownPie} from './breakdown-pie';
import {BankMasters,TemplateLanguageSetup,SeriesAllocation} from './workforce-options-ui';
import {TicketQueue,TicketOverview} from './support-ui';
import {HRDashboardCharts} from './dashboard-charts-ui';
import {AdministrationDashboard,BudgetAllocation} from './admin-centre-ui';
import {PayrollExports} from './payroll-exports-ui';
import {FormCatalog} from './form-catalog-ui';
import {InterviewLevelMaster} from './interview-ui';
import {navigation} from './navigation';
import {NavigationHub} from './navigation-ui';
import {ExpenseMasters} from './expense-masters-ui';
import {HRPlanning} from './hr-planning-ui';
import {HRReports,AdminTracking} from './hr-reports-ui';
import {WorkforceCosts,PunchAlerts} from './workforce-costs-ui';
import {OfficeZoneSettings} from './office-zone-ui';
import {Celebrations} from './celebrations-ui';

import React,{useState,useEffect,useCallback} from 'react';

import {createRoot} from 'react-dom/client';

import {ConfigProvider,App as AntApp,Button,Input,Select,Table,Tag,Drawer,Descriptions,Alert,Spin,Empty,Tooltip,Modal} from 'antd';

import {DashboardOutlined,TeamOutlined,CalendarOutlined,ScheduleOutlined,WalletOutlined,FolderOpenOutlined,SettingOutlined,BarChartOutlined,MenuOutlined,LogoutOutlined,SearchOutlined,BellOutlined,ArrowLeftOutlined,CheckCircleOutlined,ClockCircleOutlined,FileTextOutlined,CarOutlined,ShopOutlined,SafetyOutlined} from '@ant-design/icons';

import './styles.css';

import {api,useData} from './client';

import {NativeRegister,ProfileEditor,AttendanceCorrection,PunchProcessing,PayrollRun} from './workflow-ui';

import {SettingsScreen} from './settings-ui';

import {EmployeeWorkspace} from './employee-ui';

import {FormTemplates} from './forms-ui';

import {InteractiveLogin} from './login-ui';

import {CandidateRegistration,MyInterviews} from './interview-ui';

import {portalForLocation,canonicalPortalPath} from './portal';

import {ShiftWorkspace,ShiftAnalytics,BankReferences} from './shift-ui';

import {HRApplications} from './hr-applications';

import {AssetManagement,EDPManagement} from './asset-ui';

import {ManualAttendance} from './manual-attendance';

import {ManagementOverview} from './management-ui';

import {WorkforceWorkspace,AttritionWorkspace,ServiceHistory} from './workforce-ui';

import {AdministrationMasters} from './admin-reference-ui';

import {StaffAccess,FirstPasswordChange} from './staff-access-ui';

import {PayrollPreparation} from './payroll-preparation-ui';

import {AttendanceView} from './attendance-view-ui';

import {BonusWorkspace} from './bonus-ui';

import {PayrollCalendarMaster} from './payroll-calendar-ui';

import {FuelWorkspace} from './fuel-ui';

import {AdminOperations} from './admin-operations-ui';

import {ProfileCompanyAssets} from './company-assets-ui';

import {PolicyLibrary} from './policy-ui';

import {ProfileDocuments} from './document-upload-ui';

import './ui-polish.css';

import {ErrorState,AppErrorBoundary} from './error-ui';



const palette={colorPrimary:'#08765b',colorInfo:'#175a89',colorText:'#163a50',colorTextSecondary:'#526b7b',colorBorder:'#cedde4',colorBgLayout:'#edf3f6',borderRadius:10,fontFamily:'Poppins, Segoe UI, sans-serif',fontSize:14,controlHeight:42};

const localDay=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});

const monthRange=(value=localDay())=>{const [y,m]=value.split('-').map(Number);return [y+'-'+String(m).padStart(2,'0')+'-01',y+'-'+String(m).padStart(2,'0')+'-'+new Date(y,m,0).getDate()];};

const dateLabel=value=>value?new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeZone:'Asia/Kolkata'}).format(new Date(value+'T12:00:00Z')):'';

const rupees=value=>value===null||value===undefined||value===''?'—':new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}).format(Number(value));

function Notice({state}){return state.error?<ErrorState compact status={state.errorStatus??500} message={state.errorStatus===403?undefined:state.error} onRetry={state.reload}/>:null;}

function PageTitle({eyebrow,title,description,children}){return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description&&<p>{description}</p>}</div><div className="page-actions">{children}</div></div>;}

const commonNav=[

 ['dashboard','HRMS Dashboard',DashboardOutlined],['employees','Employee Management',TeamOutlined],

 ['attendance-view','Attendance View',CalendarOutlined],['attendance','Attendance Processing',CalendarOutlined],['shifts','Shift & Duty Roster',ScheduleOutlined],

 ['payroll','Payroll & Salary',WalletOutlined],['readiness','Run Readiness',CheckCircleOutlined],

 ['forms','HR Forms & Approvals',FolderOpenOutlined]

];

function Dashboard({workspace,onPage}){

 const [day,setDay]=useState(localDay());const state=useData('/dashboard?workspace='+workspace+'&day='+day);const d=state.data;

 useEffect(()=>{const timer=setInterval(state.reload,60000);return()=>clearInterval(timer);},[state.reload]);

 const total=d?.employees||1,p=(d?.present||0)/total*100,a=(d?.absent||0)/total*100,o=((d?.other||0)+(d?.review||0))/total*100;

 const open=(status_filter='all')=>onPage('attendance-view',{from:day,to:day,status_filter});

 return <><PageTitle eyebrow="PEOPLE OVERVIEW" title="HR Dashboard" description="Live saved punches and approved attendance for your selected unit."><label className="date-label">Selected date<input type="date" max={localDay()} value={day} onChange={e=>{if(e.target.value)setDay(e.target.value);}}/></label><Button onClick={()=>setDay(localDay())}>Today</Button><Button onClick={state.reload}>Refresh</Button></PageTitle><Notice state={state}/><Spin spinning={state.loading}>

 <div className="metric-grid">{[['Total employees',d?.employees,TeamOutlined,'blue','employees'],['Punched',d?.punched,ClockCircleOutlined,'green','raw'],['Present',d?.present,CheckCircleOutlined,'blue','Present'],['Absent',d?.absent,CalendarOutlined,'orange','Absent']].map(([name,value,Icon,color,target])=><button key={name} className={'metric '+color} onClick={()=>target==='employees'?onPage('employees'):target==='raw'?onPage('raw',{from:day,to:day}):open(target)}><span className="metric-label">{name}</span><span className="metric-icon"><Icon/></span><strong>{value??'—'}</strong><small>{dateLabel(day)} · {name==='Punched'?'Mapped employees; holds excluded':name==='Present'?'Includes half day / duty':name==='Absent'?'Approved attendance only':'Current on-roll profiles'}</small></button>)}</div>

 {d?.unprocessed>0&&<Alert type="info" showIcon message={d.unprocessed+' employees await attendance processing / approval'} description="Received punches do not automatically mark Present or Absent. Review shift, missing punches and mappings, then submit attendance for approval." action={<Button onClick={()=>onPage('attendance',{from:day,to:day})}>Process punches</Button>}/>}

 <div className="dashboard-columns"><section className="panel"><div className="panel-title"><div><h2>Attendance overview</h2><p>{dateLabel(day)} · Approved employee-day status</p></div><Button onClick={()=>open()}>View attendance</Button></div><div className="attendance-chart"><div className="donut" style={{background:'conic-gradient(#198c74 0 '+p+'%,#e7a15c '+p+'% '+(p+a)+'%,#698ab2 '+(p+a)+'% '+(p+a+o)+'%,#e7edf0 '+(p+a+o)+'% 100%)'}}><div><strong>{d?.present??'—'}</strong><span>Present / duty</span></div></div><div className="chart-legend">{[['Present / duty','present','Present'],['Absent','absent','Absent'],['Leave / off / other','other','other'],['Attendance review','review','review'],['Awaiting processing','unprocessed','pending']].map(([label,key,filter])=><button className="dashboard-legend-row" key={key} onClick={()=>open(filter)}><span>{label}</span><b>{d?.[key]??0}</b></button>)}</div></div><div className="panel-foot">Latest punch for selected date <strong>{d?.lastPunch||'No saved punches for this date'}</strong></div><p className="panel-note">{d?.rawEvents||0} raw events · {d?.heldEvents||0} held events. Refreshes every 60 seconds.</p></section>

 <section className="panel"><div className="panel-title"><div><h2>Quick actions</h2><p>Open a screen and complete the next step</p></div></div><div className="quick-actions">{[['Employee directory','Search, edit and submit profile corrections','employees',TeamOutlined],['Attendance register','Daily / monthly punches and applications','attendance-view',CalendarOutlined],['Process punches','Review shifts and submit attendance for approval','attendance',ClockCircleOutlined],['Salary source register','Review supplied fixed wage statements','payroll',WalletOutlined],['Run readiness','Check pending payroll inputs','readiness',CheckCircleOutlined]].map(([title,text,page,Icon])=><button key={title} onClick={()=>onPage(page,{from:day,to:day})}><span className="quick-icon"><Icon/></span><span><b>{title}</b><small>{text}</small></span><span className="action-arrow">›</span></button>)}</div></section></div>

 <section className="panel"><div className="panel-title"><div><h2>Department strength</h2><p>Current on-roll employees eligible on the selected date</p></div><Button onClick={()=>onPage('employees')}>View directory</Button></div><BreakdownPie items={d?.departments||[]} label="On-roll employees" onSelect={name=>onPage('employees',{department:name==='Unassigned'?'__unassigned__':name})}/></section>

 </Spin></>;

}

function Employees({workspace,onPage,filters={}}){

 const [search,setSearch]=useState(''),[q,setQ]=useState(''),[department,setDepartment]=useState(filters.department||''),[category,setCategory]=useState(''),[page,setPage]=useState(1),[profile,setProfile]=useState(null),[loadingProfile,setLoadingProfile]=useState(false);

 const [editing,setEditing]=useState(null),[roll,setRoll]=useState('on-roll');

 const state=useData('/employees?'+new URLSearchParams({workspace,q,department,category,page,roll}));const {message}=AntApp.useApp();

 const open=async id=>{setLoadingProfile(true);try{setProfile(await api('/employees/'+id+'?workspace='+workspace));}catch(e){message.error(e.message);}finally{setLoadingProfile(false);}};

 const columns=[{title:'Employee',dataIndex:'full_name',width:230,render:(name,p)=><button className="text-link" onClick={()=>open(p.id)}><b>{name}</b><small>{p.emp_code}</small></button>},{title:'Punch ID',dataIndex:'machine_id',width:130},{title:'Department',dataIndex:'department',width:160},{title:'Designation',dataIndex:'designation',width:180},{title:'Category',dataIndex:'category',width:180},{title:'On roll',dataIndex:'on_roll',render:v=><Tag color={v==='1'?'green':'default'}>{v==='1'?'On roll':'Off roll'}</Tag>},{title:'Phone',dataIndex:'phone',width:140,render:v=>v||<span className="muted">Not provided</span>},{title:'Status',dataIndex:'status',width:120,render:v=><Tag color={v==='Active'?'green':'gold'}>{v}</Tag>}];

 const profileFields=[['Employee code','emp_code'],['HRMS code','hrms_employee_code'],['Punch ID','machine_id'],['Department','department'],['Category','category'],['Designation','designation'],['Joining date','doj'],['Date of birth','dob'],['Phone','phone'],['Email','email'],['Current address','temporary_address'],['Permanent address','permanent_address'],['Emergency contact','emer_cnct_name'],['Emergency relationship','emer_cnct_relationship'],['Emergency phone','emer_cnct_no'],['On roll','on_roll'],['BMI','bmi'],['BMI review','bmi_review'],['Bank name','bank_name_custom'],['Account number','account_no'],['IFSC','ifsc_code']];

 return <><PageTitle eyebrow="EMPLOYEE MANAGEMENT" title="Employee directory" description={'On roll: '+(state.data?.counts?.on_roll??'—')+' · Total: '+(state.data?.counts?.total??'—')+' · Left: '+(state.data?.counts?.left??'—')}><Button type="primary" onClick={()=>onPage('register:hr:onboarding')}>New employee</Button></PageTitle><section className="panel"><div className="filter-row"><Button href={'/api/reports/employees/export?'+new URLSearchParams({workspace,q,department,category,roll})}>Export directory CSV</Button><Select value={roll} onChange={v=>{setRoll(v);setPage(1);}} options={[{value:'on-roll',label:'On roll — default'},{value:'total',label:'Total profiles'},{value:'left',label:'Left profiles'}]}/><Input.Search placeholder="Search name, code or Punch ID" value={search} onChange={e=>setSearch(e.target.value)} onSearch={()=>{setQ(search);setPage(1);}} allowClear/><Select placeholder="All departments" allowClear value={department||undefined} onChange={v=>{setDepartment(v||'');setPage(1);}} options={[{value:'__unassigned__',label:'Unassigned'},...(state.data?.departments||[]).map(v=>({value:v,label:v}))]}/><Select placeholder="All categories" allowClear value={category||undefined} onChange={v=>{setCategory(v||'');setPage(1);}} options={(state.data?.categories||[]).map(v=>({value:v,label:v}))}/></div><Notice state={state}/><Table rowKey="id" columns={columns} dataSource={state.data?.items||[]} loading={state.loading||loadingProfile} scroll={{x:1100}} pagination={{current:page,total:state.data?.total,pageSize:25,showSizeChanger:false,onChange:setPage,showTotal:n=>n+' employees'}}/></section>

 <Drawer width={700} title={profile?.full_name||'Employee profile'} open={!!profile} onClose={()=>setProfile(null)}><Descriptions column={2} layout="vertical" items={profileFields.map(([label,key])=>({key,label,children:profile?.[key]||<span className="muted">Not provided</span>}))}/>{profile&&<><ProfileDocuments workspace={workspace} employeeId={profile.id}/><ProfileCompanyAssets workspace={workspace} employeeId={profile.id}/><ServiceHistory workspace={workspace} employeeId={profile.id}/><Button target="_blank" href={'/api/employees/'+profile.id+'/id-card?workspace='+encodeURIComponent(workspace)}>Generate ID card / print PDF</Button><Button onClick={()=>{const employeeId=profile.id;setProfile(null);onPage('templates',{employee_id:employeeId,form_type:'Appointment'});}}>Generate appointment letter</Button></>}{profile&&<Button type="primary" onClick={()=>{setEditing(profile);setProfile(null);}}>Edit / request correction</Button>}</Drawer><ProfileEditor workspace={workspace} employee={editing} onClose={()=>setEditing(null)} onSaved={()=>{setEditing(null);state.reload();message.success('Profile change sent for approval.');}}/></>;

}

function Attendance({workspace,raw=false,filters={}}){

 const [range,setRange]=useState([filters.from||localDay(),filters.to||localDay()]),[q,setQ]=useState(''),[page,setPage]=useState(1),[status,setStatus]=useState(filters.status||''),[attendanceCategory,setAttendanceCategory]=useState('');

 const state=useData('/attendance?'+new URLSearchParams({workspace,from:range[0],to:range[1],q,page,status,category:attendanceCategory,view:raw?'raw':'final'}));

 const punchStatus=useData('/punch-status?'+new URLSearchParams({workspace,month:range[0]?.slice(0,7)||localDay().slice(0,7)}));

 useEffect(()=>{const timer=setInterval(()=>{state.reload();punchStatus.reload();},60000);return()=>clearInterval(timer);},[state.reload,punchStatus.reload]);

 function preset(type){const day=localDay();if(type==='month')setRange([day.slice(0,7)+'-01',day]);else if(type==='week'){const date=new Date(day+'T12:00:00');date.setDate(date.getDate()-(date.getDay()+6)%7);setRange([date.toLocaleDateString('en-CA'),day]);}else setRange([day,day]);setPage(1);}

 const columns=[{title:'Employee code',dataIndex:'employee_code',width:150},{title:'Category',dataIndex:'category',width:160},{title:'Punch ID',dataIndex:'machine_id',width:130},{title:'Employee name',dataIndex:'name',width:230,render:v=>v||<Tag color="gold">Mapping pending</Tag>},...(raw?[{title:'Punch time',dataIndex:'punch_time',width:190},{title:'Direction',dataIndex:'direction',width:110},{title:'Device / serial',width:170,render:(_,r)=>r.device_serial||r.device_id||r.source_machine_ip||'—'},{title:'Device IP',dataIndex:'source_machine_ip',width:160},{title:'Received / imported (stored)',width:220,render:(_,r)=>r.received_at||r.imported_at||'Not recorded'},{title:'Prime direction',dataIndex:'source_inout',width:130},{title:'Import review',dataIndex:'import_hold',width:280,render:v=>v?<Tag color="gold">{v}</Tag>:<Tag color="green">No import hold</Tag>}]:[{title:'Date',dataIndex:'att_date',width:130},{title:'Detected shift',dataIndex:'shift_name',width:190},{title:'Status',dataIndex:'status',width:130},{title:'IN',dataIndex:'clock_in',width:170},{title:'OUT',dataIndex:'clock_out',width:170},{title:'Extra hours',dataIndex:'ot_hours',width:130}])];

 return <><PageTitle eyebrow="TIME OFFICE" title={raw?'Raw punch history':'Attendance monitoring'} description="Choose a day, week or custom duration."><><PunchProcessing workspace={workspace} onSaved={state.reload}/><AttendanceCorrection workspace={workspace} onSaved={state.reload}/></></PageTitle><section className="sync-summary" aria-live="polite"><div><strong>{punchStatus.loading?'Checking saved punches...':punchStatus.data?('Saved punches for '+punchStatus.data.month+': '+punchStatus.data.saved_punches):'Punch status unavailable'}</strong><p>{punchStatus.data?('Latest saved punch: '+(punchStatus.data.last_saved_punch||'Not available')+'. '+(punchStatus.data.saved_punches===0?'No punches received for this month. Check the collection connection before processing attendance.':'Review holds: '+(punchStatus.data.held_punches||0)+'. Saved data count only; collector connectivity is checked separately.')):punchStatus.error}</p><p>{punchStatus.data?.collector_contacts?.length?punchStatus.data.collector_contacts.map(c=>c.source_id+`: `+c.status+` · `+c.received_at).join(` | `):`No authenticated auto-fetch contact received for this unit.`}</p></div><Button loading={punchStatus.loading} onClick={()=>{punchStatus.reload();state.reload();}}>Refresh status</Button></section><section className="panel"><div className="date-presets"><Button onClick={()=>preset('day')}>Today</Button><Button onClick={()=>{preset('day');setAttendanceCategory('Staff');}}>Today · Staff</Button><Button onClick={()=>{preset('day');setAttendanceCategory('Semi Staff');}}>Today · Semi Staff</Button><Button onClick={()=>preset('week')}>This week</Button><Button onClick={()=>preset('month')}>This month</Button><Button href={'/api/reports/'+(raw?'raw':'attendance')+'/export?'+new URLSearchParams({workspace,from:range[0],to:range[1],q,status,category:attendanceCategory})}>Export all matching rows</Button></div><div className="filter-row"><label>From date<input type="date" value={range[0]} onChange={e=>{setRange([e.target.value,range[1]]);setPage(1);}}/></label><label>To date<input type="date" value={range[1]} onChange={e=>{setRange([range[0],e.target.value]);setPage(1);}}/></label><Select allowClear showSearch placeholder="All employee categories" value={attendanceCategory||undefined} onChange={v=>{setAttendanceCategory(v||'');setPage(1);}} options={(state.data?.categories||[]).map(value=>({value,label:value}))}/>{!raw&&<Select allowClear placeholder="All statuses" value={status||undefined} onChange={v=>{setStatus(v||'');setPage(1);}} options={['Present','Absent','Half Day','OD','CL','SL','EL','LOP','Comp-off','Weekly Off','Holiday'].map(value=>({value,label:value}))}/>}<Input.Search placeholder="Name or Punch ID" onSearch={v=>{setQ(v);setPage(1);}} allowClear/></div><p className="period-label">{range[0]&&range[1]?dateLabel(range[0])+' – '+dateLabel(range[1]):'Choose both dates'}</p><Notice state={state}/>{range[0]===range[1]&&<div className="daily-category-panel"><h3>Daily category strength</h3><p className="panel-note">Active employees eligible on this date. No final attendance = Unprocessed, not Absent. Punch count excludes import holds.</p><Table size="small" rowKey="category" dataSource={state.data?.daily_category_summary||[]} pagination={false} scroll={{x:800}} columns={[{title:'Category',dataIndex:'category'},...['total','punched','present','absent','half_day','od','other','unprocessed'].map(key=>({title:key==='other'?'Leave / off / other':key.replaceAll('_',' '),dataIndex:key,align:'right'}))]}/></div>}<Table rowKey="id" columns={columns} dataSource={state.data?.items||[]} loading={state.loading} scroll={{x:1100}} pagination={{current:page,pageSize:25,total:state.data?.total,showSizeChanger:false,onChange:setPage}}/></section></>;

}

function Payroll({workspace,onPage}){

 const [q,setQ]=useState(''),[page,setPage]=useState(1),[review,setReview]=useState(false),[details,setDetails]=useState(null);

 const state=useData('/payroll/sources?'+new URLSearchParams({workspace,q,page,linked:review?'no':'all'})),s=state.data?.summary;

 const columns=[{title:'Employee',dataIndex:'name',width:250,render:(v,r)=><div><b>{v}</b><small>{r.employee_code}</small></div>},{title:'Period',dataIndex:'period',width:160},{title:'Gross reference INR',dataIndex:'gross',width:160,align:'right',render:rupees},{title:'Net reference INR',dataIndex:'net',width:150,align:'right',render:rupees},{title:'Profile link',dataIndex:'linked',width:140,render:v=><Tag color={v?'green':'gold'}>{v?'Linked':'Review code'}</Tag>},{title:'Details',width:100,render:(_,r)=><Button type="link" onClick={()=>setDetails(r)}>View</Button>}];

 return <><PageTitle eyebrow="PAYROLL & SALARY" title="Salary source register" description="Review the supplied salary statements and employee code matches."><Button type="primary" onClick={()=>onPage('payroll-run')}>Prepare / approve payroll</Button></PageTitle>{s&&<div className="metric-grid">{[['October wage rows',s.wage_rows],['Matched profiles',s.matched_wage_profiles],['Code review',s.wage_codes_not_in_master],['Bank profiles matched',s.matched_bank_profiles]].map(([label,value])=><div className="metric blue" key={label}><span>{label}</span><strong>{value}</strong><small>October 2026 source</small></div>)}</div>}<section className="panel"><div className="filter-row"><Input.Search placeholder="Employee name or code" onSearch={v=>{setQ(v);setPage(1);}} allowClear/><Button type={review?'primary':'default'} onClick={()=>{setReview(!review);setPage(1);}}>{review?'Show all':'Review unmatched codes'}</Button></div><Notice state={state}/><Table rowKey={r=>(r.source_file||'')+'-'+(r.source_row||r.row)+'-'+r.employee_code} columns={columns} dataSource={state.data?.items||[]} loading={state.loading} scroll={{x:1000}} pagination={{current:page,total:state.data?.total,pageSize:25,showSizeChanger:false,onChange:setPage}}/></section><Drawer title={details?.name||'Salary source'} width={700} open={!!details} onClose={()=>setDetails(null)}><Descriptions column={1} items={Object.entries(details?.fields||Object.fromEntries((details?.salary_components||[]).map(c=>[c.label,c.value]))).map(([label,value])=>({key:label,label,children:String(value??'')}))}/>{details?.bank&&<><h3>Bank source</h3><Descriptions column={1} items={['beneficiary_name','account','ifsc','amount'].map(key=>({key,label:key.replaceAll('_',' '),children:String(details.bank[key]??'')}))}/></>}</Drawer></>;

}

function Readiness({workspace}){

 const [month,setMonth]=useState(localDay().slice(0,7));const state=useData('/readiness?'+new URLSearchParams({workspace,month}));const d=state.data;

 return <><PageTitle eyebrow="PAYROLL PREPARATION" title="Run readiness" description="Confirm the master data and saved attendance for the selected month."><label className="date-label">Payroll month<input type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label></PageTitle><Notice state={state}/><div className="metric-grid"><div className="metric blue"><span>Employee profiles</span><strong>{d?.people??'—'}</strong></div><div className="metric green"><span>Saved raw events</span><strong>{d?.rawEvents??'—'}</strong></div><div className="metric blue"><span>Attendance rows</span><strong>{d?.finalAttendance??'—'}</strong></div><div className="metric orange"><span>Period</span><strong className="month-value">{month}</strong></div></div><section className="panel"><Table rowKey="field" loading={state.loading} pagination={false} columns={[{title:'Master field',dataIndex:'label'},{title:'Filled',dataIndex:'filled',align:'right'},{title:'Missing',align:'right',render:(_,r)=>r.total-r.filled},{title:'Review',render:(_,r)=><Tag color={r.filled===r.total?'green':'gold'}>{r.filled===r.total?'Available':'HR verification'}</Tag>}]} dataSource={d?.counts||[]}/><p className="panel-note">These counts describe the saved local snapshot. Confirm fresh source punches and payroll inputs before processing the month.</p></section></>;

}

function ModuleHub({area,definitions,onPage}){

 return <><PageTitle eyebrow={area==='admin'?'ADMINISTRATION':'HR WORKSPACE'} title={area==='admin'?'Administration':'Forms & approvals'} description="Choose a register to review entries and continue its workflow."/><div className="module-grid">{Object.entries(definitions).filter(([slug])=>!(area==='admin'&&['asset-register','edp','edp-support'].includes(slug))).map(([slug,definition])=><button className="module-card" key={slug} onClick={()=>onPage('register:'+area+':'+slug)}><span className="quick-icon">{area==='admin'?<ShopOutlined/>:<FileTextOutlined/>}</span><b>{definition[0]}</b><p>{definition[1]}</p><span className="module-open">Open register →</span></button>)}</div></>;

}

function AllUnits(){

 const [day,setDay]=useState(localDay()),state=useData('/all-units?day='+day);

 return <><PageTitle eyebrow="GROUP OVERVIEW" title="All units" description="Unit attendance counts for the selected day."><label className="date-label">Selected date<input type="date" value={day} onChange={e=>setDay(e.target.value)}/></label></PageTitle><section className="panel"><Notice state={state}/><Table rowKey="unit" loading={state.loading} dataSource={state.data||[]} pagination={false} scroll={{x:900}} columns={[{title:'Unit',dataIndex:'name',width:280},...['total','on_roll','punched','present','absent','od','unprocessed'].map(key=>({title:key==='od'?'OD':key==='on_roll'?'On roll':key[0].toUpperCase()+key.slice(1),dataIndex:key,align:'right'}))]}/><p className="panel-note">Unprocessed employees have no saved final attendance for this day. Live collection must be connected for current punch counts.</p></section></>;

}

function Notifications({workspace}){

 const state=useData('/notifications?workspace='+workspace);

 useEffect(()=>{const timer=setInterval(state.reload,60000);return()=>clearInterval(timer);},[state.reload]);

 return <><PageTitle eyebrow="YOUR UPDATES" title="Notifications" description="Workflow updates and upcoming employee celebrations."/><section className="panel"><Notice state={state}/><Table rowKey="id" loading={state.loading} dataSource={state.data||[]} columns={[{title:'Update',dataIndex:'message'},{title:'Date',dataIndex:'created_at',width:200}]} pagination={{pageSize:10}}/></section></>;

}

function Migration(){

 const state=useData('/migration');

 return <><PageTitle eyebrow="DATA VERIFICATION" title="Migration checks" description="Original table rows and values verified in MySQL."/><section className="panel"><Notice state={state}/><Table rowKey="scope" loading={state.loading} pagination={false} dataSource={state.data||[]} columns={[{title:'Database',dataIndex:'scope'},{title:'Rows verified',dataIndex:'row_count',align:'right'},{title:'Verified at UTC',dataIndex:'verified_at'}]}/></section></>;

}

function Shell({user,onLogout}){

 const [workspace,setWorkspace]=useState(user.workspace||'akshara_ho'),[page,setPage]=useState('dashboard'),[collapsed,setCollapsed]=useState(false),[mobile,setMobile]=useState(false),[search,setSearch]=useState('');

 const state=useData('/bootstrap?workspace='+workspace),b=state.data;

 const [filters,setFilters]=useState({});
 useEffect(()=>{if(b&&page==='dashboard'&&!b.modules?.hr?.onboarding){setPage(b.modules?.admin?.expenses?'admin-dashboard':b.modules?.admin?.edp||b.modules?.admin?.['edp-support']?'edp-admin':b.modules?.hr?.recruitment?'recruitment':Object.keys(b.modules?.admin||{}).length?'administration-hub':'operations-hub');}},[b,page]);

 const choose=(value,details={})=>{setFilters(details);setPage(value);setMobile(false);};

 const icons={dashboard:DashboardOutlined,chart:BarChartOutlined,team:TeamOutlined,wallet:WalletOutlined,form:FileTextOutlined,clock:ClockCircleOutlined,calendar:CalendarOutlined,settings:SettingOutlined,admin:ShopOutlined,approval:CheckCircleOutlined,folder:FolderOpenOutlined};
 const areas=navigation({user,modules:b?.modules});
 const roots={masters:['masters-hub','Masters',SettingOutlined],operations:['operations-hub','Operations',TeamOutlined],administration:['administration-hub','Administration',ShopOutlined],it:['it-hub','IT',SettingOutlined],reports:['reports-hub','Reports',BarChartOutlined]};
 const tuple=i=>[i.key,i.label,icons[i.icon]];
 const menuGroups=[{label:'WORKSPACE',items:areas.workspace.map(tuple)},...Object.entries(roots).filter(([area])=>areas[area].length).map(([area,root])=>({label:{masters:'CONFIGURATION',operations:'HR OPERATIONS',administration:'ADMINISTRATION',it:'INFORMATION TECHNOLOGY',reports:'REPORTING'}[area],items:search?areas[area].map(tuple):[root,...(area==='operations'?areas.operations.filter(i=>['recruitment','employees','attendance-view','applications','ho-payroll-workbook','payroll-run'].includes(i.key)).map(tuple):[])]}))];
 const descriptions={masters:'Configure salary categories, templates, shifts, calendars and approval policies.',operations:'Enter, submit, review and approve daily HR work.',administration:'Office expenses, licences, assets and administration transactions.',it:'IT assets, employee handover, service requests and bills.',reports:'Read-only reviews, analytics, punch history and exports.'};
 const hub=area=><NavigationHub key={area+workspace} title={roots[area][1]} description={descriptions[area]} items={areas[area]} icons={icons} onPage={choose}/>;
 const filtered=items=>items.filter(item=>item[1].toLowerCase().includes(search.toLowerCase()));

 let content;

 if(page.endsWith('-hub')&&areas[page.replace('-hub','')])content=hub(page.replace('-hub',''));
 else if(page==='master-common-shifts')content=<ShiftWorkspace key={workspace+page} workspace={workspace} mode="masters"/>;
 else if(page==='master-interviews')content=<InterviewLevelMaster workspace={workspace}/>;
 else if(page==='salary-exports')content=<PayrollExports key={workspace} workspace={workspace}/>;
 else if(page==='master-shifts')content=<SettingsScreen key={workspace+page} workspace={workspace} onlyShifts/>;
 else if(page==='master-templates')content=<TemplateLanguageSetup key={workspace} workspace={workspace} user={user}/>;
 else if(page==='master-banks')content=<BankMasters key={workspace} workspace={workspace}/>;
 else if(page==='rotation-allocation'||page==='temporary-shift')content=<SeriesAllocation key={workspace+page} workspace={workspace} initial={page==='temporary-shift'?'temporary':'series'}/>;
 else if(page==='hr-tickets')content=<TicketQueue key={workspace} workspace={workspace} queue="HR"/>;
 else if(page==='admin-tickets')content=<TicketQueue key={workspace} workspace={workspace} queue="Admin"/>;
 else if(page==='grievances')content=<TicketQueue key={workspace} workspace={workspace} queue="SuperAdmin" grievances/>;
 else if(page==='master-general')content=<SettingsScreen key={workspace+page} workspace={workspace} initialType="departments"/>;
 else if(['master-expenses','master-admin','admin-masters'].includes(page))content=<AdministrationMasters key={workspace} workspace={workspace}/>;
 else if(page==='admin-dashboard'||page==='admin-tracking')content=<AdministrationDashboard key={workspace} workspace={workspace} user={user} onPage={choose}/>;
 else if(page==='budget-allocation')content=<BudgetAllocation key={workspace} workspace={workspace} user={user}/>;
 else if(page==='recruitment')content=<NativeRegister key={workspace} workspace={workspace} area="hr" slug="recruitment"/>;
 else if(['master-salary','master-bonus'].includes(page))content=<BonusWorkspace key={workspace+page} workspace={workspace} mode="masters" initial={page==='master-bonus'?'policy':'salary'}/>;
 else if(['master-calendar','master-references','master-rotation','master-statutory','rotation-allocation','leave-allocation'].includes(page))content=<HRPlanning key={workspace+page} workspace={workspace} mode={page.startsWith('master-')?'masters':'operations'} initial={page==='rotation-allocation'?'rotation':page==='leave-allocation'?'calendar':page.slice(7)} title={Object.values(areas).flat().find(i=>i.key===page)?.label}/>;
 else if(page==='dashboard')content=<><Dashboard workspace={workspace} onPage={choose}/><WorkforceCosts workspace={workspace}/><PunchAlerts workspace={workspace}/><HRDashboardCharts workspace={workspace}/><TicketOverview workspace={workspace} queue="HR"/></>;

 else if(page==='employees')content=<Employees key={workspace+JSON.stringify(filters)} workspace={workspace} onPage={choose} filters={filters}/>;

 else if(page==='celebrations')content=<Celebrations key={workspace} workspace={workspace}/>;

 else if(page==='attendance-view')content=<AttendanceView key={workspace+JSON.stringify(filters)} workspace={workspace} filters={filters}/>;

 else if(page==='attendance'||page==='raw')content=<Attendance key={workspace+page+JSON.stringify(filters)} workspace={workspace} raw={page==='raw'} filters={filters}/>;

 else if(page==='payroll')content=<Payroll key={workspace} workspace={workspace} onPage={choose}/>;

 else if(page==='shifts')content=<ShiftWorkspace key={workspace} workspace={workspace} mode="operations"/>;

 else if(page==='shift-analytics')content=<ShiftAnalytics key={workspace} workspace={workspace}/>;

 else if(page==='bank-references')content=<BankReferences key={workspace} workspace={workspace}/>;

 else if(page==='management')content=<ManagementOverview key={workspace} workspace={workspace}/>;

 else if(['master-departments','master-designations'].includes(page))content=<OrganisationMasters key={workspace+page} workspace={workspace} initial={page==='master-departments'?'Department':'Designation'}/>;
 else if(page==='mark-left')content=<WorkforceWorkspace key={workspace+page} workspace={workspace} initialAction="Left"/>;
 else if(page==='workforce')content=<WorkforceWorkspace key={workspace} workspace={workspace}/>;

 else if(page==='attrition')content=<AttritionWorkspace key={workspace} workspace={workspace}/>;

 else if(page==='bonus')content=<BonusWorkspace key={workspace} workspace={workspace} mode="operations"/>;

 

 else if(page==='staff-access')content=<StaffAccess key={workspace} workspace={workspace}/>;

 else if(page==='pantry')content=<NativeRegister workspace={workspace} area="admin" slug="milk"/>;

 else if(page==='office-zone')content=<OfficeZoneSettings key={workspace} workspace={workspace}/>;
 else if(page==='settings'||page==='planning')content=hub('masters');
 else if(['reports','leave-reports','probation'].includes(page))content=<HRReports key={workspace+page} workspace={workspace} onPage={choose} initial={page==='leave-reports'?'leaves':page==='probation'?'probation':'daily'}/>;
 else if(page==='admin-report')content=<AdminTracking key={workspace} workspace={workspace}/>;

 else if(page==='punch-mapping-review')content=<PunchMappingReview key={workspace} workspace={workspace} user={user} onPage={choose}/>;
 else if(page==='ho-payroll-workbook')content=<HOPayrollWorkbook key={workspace} workspace={workspace} onPage={choose}/>;
 else if(page==='payroll-run')content=<><PayrollPreparation key={'prep'+workspace} workspace={workspace}/><PayrollRun key={workspace+String(filters.month||'')} workspace={workspace} initialMonth={filters.month}/></>;

 else if(page==='asset-management')content=<AssetManagement key={workspace} workspace={workspace}/>;

 else if(page==='fuel-analytics')content=<FuelWorkspace key={workspace} workspace={workspace}/>;

 else if(page==='admin-operations')content=<AdminOperations key={workspace} workspace={workspace} modules={b?.modules?.admin}/>;

 else if(page==='edp-admin')content=<EDPManagement key={workspace} workspace={workspace}/>;

 else if(page==='manual-attendance')content=<ManualAttendance key={workspace} workspace={workspace}/>;

 else if(page==='document-approvals')content=<NativeRegister key={workspace} workspace={workspace} area="hr" slug="employee-documents"/>;

 else if(page==='licences')content=<NativeRegister key={workspace} workspace={workspace} area="admin" slug="licences"/>;

 else if(page==='applications')content=<HRApplications workspace={workspace}/>;

 else if(page==='profile-approvals')content=<NativeRegister key={workspace+page} workspace={workspace} area="hr" slug="directory-profile-change"/>;

 else if(page==='attendance-approvals')content=<NativeRegister key={workspace+page} workspace={workspace} area="hr" slug="attendance-correction"/>;

 else if(page==='readiness')content=<Readiness key={workspace} workspace={workspace}/>;

 else if(page==='forms'||page==='admin')content=hub(page==='admin'?'administration':'operations');

 else if(page==='all-units')content=<AllUnits/>;

 else if(page==='policy-library')content=<><PolicyLibrary workspace={workspace}/>{b?.modules?.hr?.policies&&<NativeRegister workspace={workspace} area="hr" slug="policies"/>}</>;

 else if(page==='templates')content=<FormTemplates key={workspace+String(filters.employee_id||'')} workspace={workspace} manage={false} initialEmployeeId={filters.employee_id} initialFormType={filters.form_type}/>;

 else if(page==='notifications')content=<Notifications workspace={workspace}/>;

 else if(page==='migration')content=<Migration/>;

 else if(page.startsWith('register:')){const [,area,slug]=page.split(':');content=<NativeRegister key={workspace+page} workspace={workspace} area={area} slug={slug}/>;}

 const title=[...Object.values(areas).flat().map(tuple),...Object.values(roots),['notifications','Notifications']].find(x=>x[0]===page)?.[1]||'HRMS';

 const renderNav=items=>filtered(items).map(([key,label,Icon])=><Tooltip title={collapsed?label:''} placement="right" key={key}><button aria-label={label} aria-current={page===key?'page':undefined} className={'nav-item '+(page===key?'active':'')} onClick={()=>choose(key)}><Icon/><span>{label}</span></button></Tooltip>);

 return <div className={'app-shell '+(collapsed?'collapsed ':'')+(mobile?'mobile-open':'')}><aside className="sidebar"><div className="brand"><img src="/akshara-logo.png" alt="Akshara"/><span>AKSHARA<small>PEOPLE & PERFORMANCE</small></span></div><div className="nav-search"><Input prefix={<SearchOutlined/>} placeholder="Find a menu" value={search} onChange={e=>setSearch(e.target.value)} allowClear/></div><nav>{menuGroups.filter(g=>filtered(g.items).length).map(g=><React.Fragment key={g.label}><p className="nav-caption">{g.label}</p>{renderNav(g.items)}</React.Fragment>)}</nav><div className="sidebar-account"><span className="avatar">{user.name.slice(0,1)}</span><span><b>{user.name}</b><small>{user.role}</small></span></div></aside>{mobile&&<button className="sidebar-overlay" aria-label="Close navigation" onClick={()=>setMobile(false)}/>}<div className="workspace"><header className="topbar"><Button icon={<MenuOutlined/>} aria-label="Toggle menu" onClick={()=>{if(window.matchMedia('(max-width:900px)').matches)setMobile(!mobile);else setCollapsed(!collapsed);}}/><div className="breadcrumb">Workspace <span>/</span><b>{title}</b></div><div className="header-right"><time>{dateLabel(localDay())}</time><Button icon={<BellOutlined/>} aria-label="Notifications" onClick={()=>choose('notifications')}/><Button icon={<LogoutOutlined/>} onClick={onLogout}>Sign out</Button></div></header><div className="workspace-switch"><div><span className="eyebrow">WORKSPACE</span><Select value={workspace} onChange={value=>{setWorkspace(value);setPage('dashboard');}} options={(b?.workspaces||[]).map(w=>({value:w.workspace_key,label:w.display_name}))} loading={state.loading}/></div><Tag color="green">Local workspace</Tag></div><main><Notice state={state}/>{content}</main><footer>Akshara Group · People & Payroll</footer></div></div>;

}

function App(){

 const [user,setUser]=useState(null),[ready,setReady]=useState(false),[expired,setExpired]=useState(false);

 useEffect(()=>{const endSession=()=>setExpired(true);window.addEventListener('hrms-session-expired',endSession);return()=>window.removeEventListener('hrms-session-expired',endSession);},[]);

 const acceptUser=value=>{if(value.role==='Employee'&&window.location.pathname!=='/employee')window.history.replaceState({},'',canonicalPortalPath(value.role));setUser(value);};

 useEffect(()=>{if(portalForLocation(window.location.pathname,window.location.search)==='employee'&&!/^\/employee(?:\/|$)/.test(window.location.pathname))window.history.replaceState({},'','/employee');api('/auth/me').then(acceptUser).catch(()=>{}).finally(()=>setReady(true));},[]);

 const logout=async()=>{await api('/auth/logout',{method:'POST'});setUser(null);};

 if(window.location.pathname==='/interview-registration')return <ConfigProvider theme={{token:palette}}><AntApp><CandidateRegistration/></AntApp></ConfigProvider>;

 if(!/^\/(?:employee(?:\/.*)?|login|login-help)?$/.test(window.location.pathname))return <ErrorState status={404} onBack={()=>window.location.assign('/')} />;

 return <ConfigProvider renderEmpty={()=> <Empty description="No records yet — add an entry or adjust your filters"/>} theme={{token:palette,components:{Table:{headerBg:'#dfeaf0',rowHoverBg:'#eaf5ef',cellPaddingBlock:16},Button:{primaryShadow:'none'}}}}><AntApp><Modal open={expired} closable={false} maskClosable={false} keyboard={false} title="Session expired" footer={<Button type="primary" onClick={()=>{setExpired(false);setUser(null);window.location.assign(user?.role==='Employee'?'/employee':'/');}}>Return to sign in</Button>}><p>Your session ended. Sign in again to continue. Unsaved changes have not been submitted.</p></Modal>{!ready?<div className="boot"><Spin size="large"/></div>:user?(user.must_change_password?<FirstPasswordChange onChanged={acceptUser} onLogout={logout}/>:user.role==='Employee'?<EmployeeWorkspace user={user} onLogout={logout}/>:portalForLocation(window.location.pathname,window.location.search)==='employee'?<div className="portal-session-card"><img src="/akshara-logo.png" alt="Akshara"/><h1>Employee portal</h1><p>You are signed in with an HR/Admin account. Use an employee account to view personal applications.</p><Button type="primary" href="/">Open HR workspace</Button><Button onClick={logout}>Sign out and use an employee account</Button></div>:<Shell user={user} onLogout={logout}/>):<InteractiveLogin onLogin={acceptUser}/>}</AntApp></ConfigProvider>;

}

createRoot(document.getElementById('root')).render(<AppErrorBoundary><App/></AppErrorBoundary>);

