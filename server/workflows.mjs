import {suppliedSalary,suppliedDetailsHeader} from './supplied-payroll-layout.mjs';
import {payrollXlsx} from './payroll-xlsx.mjs';
import {installPunchMappingReview} from './punch-mapping-review.mjs';
import {installHOPayrollWorkbook,hoImportDefinition,applyHOImport,snapshotPayrollRows,selectPayrollRows} from './ho-payroll-workbook.mjs';
import {installOrganisationMasters,nextDepartmentId} from './organisation-masters.mjs';
import {installEmployeeSupport,ticketFilePermit} from './employee-support.mjs';
import {recordPurpose,validateRecordFiles,bindRecordFiles,approveRecordFiles,recordFilePermit} from './record-attachments.mjs';
import {installBankLanguageMasters,letterLanguage} from './bank-language-masters.mjs';
import {installRotationSeries,validateSeriesProfile,applySeriesAssignment,payrollScheduleLock,temporaryConflict} from './rotation-series.mjs';
import {installAdminCentre,validateBudget} from './admin-centre.mjs';
import {installHRPlanning} from './hr-planning.mjs';
import {installHRReports} from './hr-reports.mjs';
import {installPayslipSecurity,guardHtmlSlip} from './payslip-security.mjs';
import {rosterForDate,rosterForEmployee,rosterForPunch} from './roster-selection.mjs';
import {brandMark} from './branding.mjs';
import {securityDutyReview} from './security-shifts.mjs';
import {installPunchAlerts} from './punch-alerts.mjs';
import {installWorkforceCosts} from './workforce-costs.mjs';
import {installEmployeeServices} from './employee-services.mjs';
import {installOfficeZoneSettings,requireZoneDeveloper} from './office-zone-settings.mjs';
import {legacyPrivateFile} from './legacy-private-files.mjs';
import fs from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {read,write,insert,transact,version,stamp,problem,operationalSchema} from './store.mjs';
import {fields,required,day,nextCode,payrollRows} from './rules.mjs';
import {validDay,validMonth} from './validation.mjs';
import {commonGroups,saveCommonPolicy,validateCommonApproval,shiftAnalytics,payloadOf} from './shift-tools.mjs';
import {reportingHod,teamContext,teamRequest} from './team-approvals.mjs';
import {assetDefinition,validateAsset,assetValue} from './asset-tools.mjs';
import {renderTemplate,csvText} from './document-tools.mjs';
import {bankExport} from './payroll-exports.mjs';
import {saveUpload,validateUploads,approveUploads,publicUpload} from './private-documents.mjs';
import {validateZone,currentZone,createLocationChallenge,consumeLocation} from './geo-tools.mjs';
import {installInterviews} from './interviews.mjs';
import {installPolicyLibrary} from './policy-library.mjs';
import {installPayrollDocuments} from './payroll-documents.mjs';
import {installFormCatalog} from './form-catalog.mjs';
import {installBankSourceApproval} from './bank-source-approval.mjs';
import {assetRequests,requestCompanyAssets,installCompanyAssets} from './company-assets.mjs';
import {installFuel} from './fuel-tools.mjs';
import {workforceDefinitions,onRoll,employed,superFlow,applyWorkforce,bmiValue,checkManpowerSlot,bmiNotification} from './workforce-tools.mjs';
import {installCelebrations} from './celebrations.mjs';
import {installStaffAccess} from './staff-access.mjs';
import {installDirectHoStatus} from './direct-ho-poller.mjs';
import {installPunchRemapping} from './punch-remapping.mjs';
import {installPayrollPreparation} from './payroll-preparation.mjs';
import {installAttendanceView} from './attendance-view.mjs';
import {installWorkforce} from './workforce-api.mjs';
import {installBonus,approveBonus} from './bonus-tools.mjs';
import {installExpenseMasters} from './expense-masters.mjs';
import {installManagementOverview} from './management-overview.mjs';
import {installPayrollCalendar,calendarFor,employeeBasis} from './payroll-calendar.mjs';

const modules=JSON.parse(await fs.readFile(new URL('./modules.json',import.meta.url),'utf8'));
const applicationFields=JSON.parse(await fs.readFile(new URL('./application-fields.json',import.meta.url),'utf8'));
modules.hr['daily-strength']=['Daily department strength','Department workforce totals for the selected day.',{dept_id:'Department',work_date:'Date',on_roll:'On roll',present:'Present',absent:'Absent',leave:'Leave',od:'On duty',reason:'Notes'},['dept_id','work_date','on_roll','present','absent','leave','od']];
modules.admin['gate-movement']=['Gate movement','Record arrivals, exits and the purpose of movement.',{employee_code:'Employee (if applicable)',visitor:'Visitor / vehicle',direction:'IN / OUT',event_date:'Date',event_time:'Time',reason:'Purpose'},['direction','event_date','event_time','reason']];
modules.admin['daily-vehicle']=['Daily vehicle log','Vehicle readings, distance and fuel usage.',{vehicle_number:'Vehicle number',driver:'Driver',work_date:'Date',opening_meter:'Opening KM',closing_meter:'Closing KM',quantity:'Fuel litres',amount:'Cost',remarks:'Notes'},['vehicle_number','work_date','opening_meter','closing_meter']];
const clone=value=>JSON.parse(JSON.stringify(value));
modules.admin['asset-register']=assetDefinition;
modules.admin['licences']=['Licences & renewals','Upload unit licence documents with issue, expiry and renewal dates.',{licence_name:'Licence name',licence_number:'Licence number',authority:'Issuing authority',holder_name:'Licence holder / company',issue_date:'Issue date',expiry_date:'Expiry date',last_renewal_date:'Last renewed on',renewal_date:'Next renewal / follow-up date',owner_name:'Responsible person',remarks:'Notes'},['licence_name','licence_number','issue_date','expiry_date','renewal_date','owner_name']];
modules.admin['edp-support']=['IT service requests','Track IT support, hardware and software service requests through approval.',{asset_code:'Asset code (optional)',requester:'Requested by',issue_type:'Hardware / Software / Network',event_date:'Request date',priority:'Priority',description:'Issue / requirement',vendor:'Service vendor',amount:'Estimated cost'},['requester','issue_type','event_date','priority','description']];
Object.assign(modules.admin.fuel[2],{card_id:'Fuel card (optional for cash purchase)',card_name:'Fuel card label',transaction_reference:'Card transaction / voucher reference'});
modules.admin.milk=['Milk expenses','Record milk supply quantities and bills before settlement.',{vendor:'Milk supplier',event_date:'Supply / bill date',quantity:'Quantity (litres)',rate:'Rate per litre',amount:'Bill amount',invoice:'Bill / receipt number',remarks:'Supply period / notes'},['vendor','event_date','quantity','rate','amount','invoice']];
Object.assign(modules.admin.travel[2],{booking_reference:'PNR / ticket / booking reference',booking_date:'Booking date',booking_status:'Booking status',return_date:'Return date (optional)',remarks:'Journey / cancellation / settlement notes'});
Object.assign(modules.admin.eb[2],{bill_period:'Billing period',due_date:'Due date',bill_number:'Bill number'});
const special={
 'employee-documents':['Employee document approvals','HR verifies documents before they appear in the approved employee profile.',{employee_code:'Employee',document_type:'Document type',reason:'Submission notes'},['employee_code','document_type','reason']],
 'manual-attendance':['Manual attendance approvals','Present, Absent and Half Day entries require SuperAdmin approval.',{employee_code:'Employee',work_date:'Attendance date',status:'Attendance status',clock_in:'IN time (optional)',clock_out:'OUT time (optional)',reason:'Reason'},['employee_code','work_date','status','reason']],
 'common-shift-policy':['Common shift approvals','Review dynamic shift pools and employee coverage.',{},[]],
 'shift-roster':['Shift roster approvals','Approve expected shifts for dated absence reporting.',{},[]],
 'attendance-run':['Punch processing approvals','Review calculated attendance and punch exceptions.',{},[]],
 'directory-profile-change':['Profile approvals','Review employee corrections before applying them.',{},[]],
 'payroll-run':['Payroll runs','Prepare, review and approve monthly payroll.',{},[]],
 'attendance-correction':['Attendance corrections','Submit attendance changes for approval.',{employee_code:'Employee code',work_date:'Attendance date',status:'Attendance status',clock_in:'IN time',clock_out:'OUT time',reason:'Reason'},['employee_code','work_date','status','reason']],
 'leave-balance-adjustment':['Leave balance allocation','Approve opening balances and leave adjustments.',{employee_code:'Employee code',leave_type:'Leave type',movement:'Credit / Debit',amount:'Days',event_date:'Effective date',reason:'Reason'},['employee_code','leave_type','movement','amount','event_date','reason']]
};
special['hr-documents']=['HR document library','Upload HR reference documents and send them for approval.',{document_title:'Document title',document_type:'Document type',employee_code:'Employee (optional)',event_date:'Document date',remarks:'Notes'},['document_title','document_type','event_date']];
modules.admin['admin-documents']=['Administration document library','Upload bills, reference copies or office records for approval.',{document_title:'Document title',document_type:'Document type',event_date:'Document date',remarks:'Notes'},['document_title','document_type','event_date']];
special['rotation-assignment']=['Employee rotation series approvals','Approve effective employee series assignments.',{},[]];
Object.assign(special,workforceDefinitions);special['ho-workbook-import']=hoImportDefinition;
modules.admin.milk[0]='Pantry / Milk expenses';Object.assign(modules.admin.milk[2],{pantry_item:'Pantry item'});
Object.assign(modules.hr.onboarding[2],{bank_branch:'Bank branch',bank_master_id:'Saved bank / branch / IFSC',rotation_series_id:'Rotation series',rotation_effective_from:'Series starts on',rotation_effective_to:'Series ends on (optional)',rotation_start_index:'Series starting shift index (0 = first)',employment_stage:'Employment stage',probation_start_date:'Probation start date',probation_end_date:'Probation review / end date',confirmation_date:'Confirmed on',wedding_date:'Wedding date (optional)',on_roll:'On roll (default Yes)',emer_cnct_relationship:'Emergency contact relationship'});
const profileDefinition=clone(modules.hr.onboarding);
Object.assign(modules.hr.onboarding[2],{weekoff:'Weekly off',is_hod:'HOD / team approver',reporting_to_emp_id:'Reporting manager / HOD'});
Object.assign(profileDefinition[2],{weekoff:'Weekly off',status:'Employee status',is_hod:'HOD / team approver',reporting_to_emp_id:'Reporting manager / HOD'});
profileDefinition[3]=[];
export class Workflows {
 constructor(scope,actor,db){this.scope=scope;this.actor=actor;this.db=db;}
 all(table,scope=this.scope){return read(scope,table,this.db);}
 async record(id){const row=(await this.all('module_records')).find(r=>Number(r.id)===Number(id));if(!row)problem(404,'Record not found in this unit.');return row;}
 async employee(id){const row=(await this.all('employees')).find(r=>Number(r.id)===Number(id));if(!row)problem(404,'Employee not found in this unit.');return row;}
 async permit(area,module,action='view'){
  if(module==='budgets'&&action==='create'&&this.actor.role!=='SuperAdmin')problem(403,'Only SuperAdmin can allocate budgets.');
  if(['Developer','SuperAdmin','CompanyAdmin'].includes(this.actor.role))return;
  const permission=(await this.all('module_permissions','_registry')).find(p=>Number(p.user_id)===Number(this.actor.id)&&p.workspace_key===this.scope&&p.area===area&&p.module===module);
  if(!permission||(action!=='view'&&!Number(permission['can_'+action])))problem(403,'You do not have '+action+' access to this module.');
 }
 async reviewers(area,module){
  const permissions=await this.all('module_permissions','_registry');
  return (await this.all('users','_registry')).filter(u=>u.status==='Active'&&Number(u.id)!==Number(this.actor.id)&&(['Developer','SuperAdmin'].includes(u.role)||(u.workspace_key===this.scope&&(u.role==='CompanyAdmin'||permissions.some(p=>Number(p.user_id)===Number(u.id)&&p.workspace_key===this.scope&&p.area===area&&p.module===module&&Number(p.can_review)))))).map(u=>({id:u.id,name:u.name,role:u.role}));
 }
 definition(area,module){const definition=modules[area]?.[module]||(area==='hr'?special[module]:null);if(!definition)problem(404,'Register not found.');return definition;}
 grantModule(module){if(module==='admin-documents')return 'expenses';return ['ho-workbook-import','hr-documents','rotation-assignment','employee-documents','manual-attendance','directory-profile-change','attendance-correction','attendance-run','payroll-run','leave-balance-adjustment','common-shift-policy','shift-roster',...Object.keys(workforceDefinitions)].includes(module)?'onboarding':module;}
 async notify(userId,message){
  // Notifications share the unit lock and are stored with the unit's records.
  return insert(this.db,this.scope,'notifications',{user_id:Number(userId),message,created_at:stamp()},this.actor,'notification');
 }
 async flow(area,module,payload,reviewerId){
  if(module==='onboarding'&&payload.require_superadmin)return superFlow(this,{superadmin_id:payload.superadmin_id});
  if(area==='hr'&&module==='manual-attendance'){const people=(await this.all('users','_registry')).filter(u=>u.role==='SuperAdmin'&&u.status==='Active'&&Number(u.id)!==Number(this.actor.id));const reviewer=reviewerId?people.find(u=>Number(u.id)===Number(reviewerId)):people.length===1?people[0]:null;if(!reviewer)problem(422,'Select a different active SuperAdmin for manual attendance approval.');return {stages:[{label:'SuperAdmin',user_id:Number(reviewer.id)}],history:[]};}
  const employee=(await this.all('employees')).find(p=>p.emp_code===payload.employee_code);
  const department=payload.dept_id||employee?.dept_id;
  const routes=(await this.all('admin_masters')).filter(m=>m.type==='Approval route'&&m.name===area+'/'+module).sort((a,b)=>Number(b.id)-Number(a.id));
  let selected=null;
  for(const route of routes){const d=typeof route.details==='string'?JSON.parse(route.details):route.details;if(d.department_id&&Number(d.department_id)===Number(department)){selected={route_id:route.id,...d};break;}if(!d.department_id&&!selected)selected={route_id:route.id,...d};}
  if(routes.length&&!selected)problem(422,'No approval route matches the employee department. Configure the route first.');
  const reviewers=await this.reviewers(area,this.grantModule(module));
  const stages=selected?.stages||[{label:'Reviewer',user_id:Number(reviewerId)}];
  if(!stages.length||stages.some(stage=>!reviewers.some(u=>Number(u.id)===Number(stage.user_id))))problem(422,'Select an eligible reviewer for every approval stage. The requester cannot be an approver.');
  const mapped=stages.map(s=>({label:String(s.label||'Reviewer'),user_id:Number(s.user_id)}));
  if(area==='hr'&&['requests','advances'].includes(module)){
   const hod=await reportingHod(this,employee);if(hod){if(mapped.some(s=>s.user_id===hod.user_id))problem(422,'Choose a separate HR final reviewer after the HOD.');mapped.unshift({...hod,kind:'hod'});}
  }
  return {route_id:selected?.route_id||null,stages:mapped,history:[]};
 }
 async referenceTargets(values,employeeId=0){
  const people=await this.all('employees');
  const complete=employeeId?{...people.find(p=>Number(p.id)===Number(employeeId)),...values}:values;
  validateSeriesProfile(complete,await this.all('rotation_policies'));
  if(complete.bank_master_id){const bank=(await this.all('bank_masters')).find(b=>Number(b.id)===Number(complete.bank_master_id));if(!bank||bank.ifsc!==complete.ifsc_code||bank.bank_name!==complete.bank_name_custom)problem(422,'Choose a saved bank branch or clear its selection before entering manual bank details.');}
  if(complete.rotation_series_id&&employeeId){const old=people.find(p=>Number(p.id)===Number(employeeId));if(['rotation_series_id','rotation_effective_from','rotation_effective_to','rotation_start_index','weekoff'].some(k=>String(old?.[k]??'')!==String(complete[k]??'')))await payrollScheduleLock(this,[Number(employeeId)],complete.rotation_effective_from,complete.rotation_effective_to||'2100-12-31');}
  if(values.reporting_to_emp_id){const visited=new Set([Number(employeeId)]);let cursor=Number(values.reporting_to_emp_id);while(cursor){if(visited.has(cursor))problem(422,'Reporting assignment would create a cycle.');visited.add(cursor);cursor=Number(people.find(p=>Number(p.id)===cursor)?.reporting_to_emp_id)||0;}}
  if(values.machine_id&&people.some(p=>Number(p.id)!==Number(employeeId)&&employed(p)&&String(p.machine_id)===String(values.machine_id)))problem(422,'This Punch ID already belongs to another employee.');
  for(const [field,table] of [['dept_id','departments'],['shift_id','shift_timings'],['unit_id','units'],['reporting_to_emp_id','employees']]){
   if(!values[field])continue;
   const target=(await this.all(table)).find(r=>Number(r.id)===Number(values[field]));
   if(!target||(field==='reporting_to_emp_id'&&(!['Active','Rejoined'].includes(target.status)||Number(target.id)===Number(employeeId))))problem(422,'Choose a valid '+field.replaceAll('_',' ')+' in this unit.');
  }
 }
 async application(input={},requiredMeasurements=false){
  const allowed=new Set(Object.values(applicationFields).flatMap(section=>Object.keys(section)));
  const result={};for(const [key,value] of Object.entries(input)){if(!allowed.has(key)||typeof value==='object'||String(value??'').length>2000)problem(422,'Invalid application field.');result[key]=value===null?null:String(value).trim();}
  const setting=(await this.all('admin_masters')).filter(m=>m.type==='Application measurements').sort((a,b)=>Number(b.id)-Number(a.id))[0];
  const workspace=(await this.all('workspaces','_registry')).find(w=>w.workspace_key===this.scope);
  const mandatory=setting?setting.name==='Required':String(workspace?.sector||'').toLowerCase().includes('spin');
  for(const [key,min,max] of [['height_cm',30,300],['weight_kg',1,500]]){
   const value=result[key];if(requiredMeasurements&&mandatory)required(value,key.replace('_',' '));
   if(value!==undefined&&value!==null&&value!==''&&(!Number.isFinite(Number(value))||Number(value)<min||Number(value)>max))problem(422,'Check '+key.replace('_',' ')+'.');
  }return result;
 }
 async createProfile(input,submit){
  const values=fields(input,this.definition('hr','onboarding'),{draft:!submit});if(values.on_roll!=null&&values.on_roll!==''&&!['0','1'].includes(String(values.on_roll)))problem(422,'Choose Yes / No for on roll.');
  if(values.weekoff&&!['Roster / rotating','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].includes(values.weekoff))problem(422,'Choose a valid weekly off.');
  const app=await this.application(input.application||{},submit);
  if(submit){await this.referenceTargets(values);const people=await this.all('employees'),pending=(await this.all('module_records')).filter(r=>r.module==='onboarding'&&r.status==='Pending').map(r=>JSON.parse(r.payload));const reserved=[...people,...pending];if(!values.emp_code)values.emp_code=nextCode(reserved,this.scope,values.category);if(reserved.some(p=>p.emp_code===values.emp_code))problem(422,'Employee code already exists or awaits approval.');if(values.machine_id&&pending.some(p=>p.machine_id===values.machine_id))problem(422,'This Punch ID already awaits onboarding approval.');values.hrms_employee_code=nextCode(reserved,this.scope,values.category,true);}
  return {...values,on_roll:values.on_roll==null||values.on_roll===''?'1':values.on_roll,require_superadmin:input.require_superadmin===true,superadmin_id:input.superadmin_id?Number(input.superadmin_id):null,application:app,asset_requests:assetRequests(input.asset_requests)};
 }
 async saveRegister(area,module,input,{draft=false,id=null,expectedVersion=null}={}){
  const grant=this.grantModule(module);await this.permit(area,grant,'create');
  const def=this.definition(area,module);let old=null;
  if(id){old=await this.record(id);this.checkVersion(old,expectedVersion);if(old.area!==area||old.module!==module||old.status!=='Draft'||Number(old.created_by)!==Number(this.actor.id))problem(403,'Only your own draft can be edited.');}
  if(['ho-workbook-import','rotation-assignment','profile-changes','attendance-run','common-shift-policy','shift-roster',...Object.keys(workforceDefinitions)].includes(module))problem(422,'Use the dedicated profile, punch-processing or shift allocation form.');
  let payload;
  if(module==='onboarding'){payload=await this.createProfile(input,!draft);const candidateId=old?JSON.parse(old.payload).source_candidate_id:null;if(candidateId){const c=await this.record(candidateId),cp=JSON.parse(c.payload);if(cp.evaluation?.outcome!=='Recommended'||!['Selected','Offer'].includes(cp.stage))problem(422,'Candidate no longer has a selected interview outcome.');payload.source_candidate_id=candidateId;}}
  else if(module==='payroll-run'){const people=await this.all('employees'),cal=calendarFor(await this.all('admin_masters'),input.month);payload=payrollRows(people,{...input,rows:Array.isArray(input.rows)?input.rows.map(row=>{const p=people.find(e=>Number(e.id)===Number(row.employee_id)),b=p?employeeBasis(p,cal,input.month):{};return {...row,wage_basis:row.wage_basis||b.wage_basis||'Monthly',working_days:row.working_days??b.working_days??input.working_days};}):input.rows});}
  else payload=fields(input,def,{draft});
  if(module==='payroll-run')payload=await snapshotPayrollRows(this,payload);
  payload.attachment_ids=await validateRecordFiles(this,input.attachment_ids||[],area,module,old?.id);
  if(!draft&&['hr-documents','admin-documents'].includes(module)&&!payload.attachment_ids.length)problem(422,'Upload at least one document before submitting.');
  if(module==='requests'){
   if(input.location){if(payload.request_type!=='OD')problem(422,'Location capture is only used for OD requests.');if(this.actor.role!=='Employee')problem(422,'HR on-behalf entries must not claim to capture the employee location.');payload.request_location=await consumeLocation(this,input.location,'od');payload.location_name=String(input.location_name||'').trim().slice(0,200);}
   payload.end_date=payload.end_date||payload.start_date;payload.leave_type=input.leave_type||null;
   if(!draft&&(!validDay(payload.start_date)||!validDay(payload.end_date)||payload.end_date<payload.start_date))problem(422,'Choose a valid request start date and an end date on or after it.');
   if(!draft){if(payload.request_type==='Leave'&&!['CL','SL','EL','LOP'].includes(payload.leave_type))problem(422,'Select a leave type.');if(payload.request_type==='Permission'&&(!payload.from_time||!payload.to_time||payload.to_time<=payload.from_time))problem(422,'Choose valid permission times.');}
   if(!draft&&payload.request_type==='Permission'){if(payload.end_date!==payload.start_date)problem(422,'Permission applies to one day; use separate requests for different dates.');const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));payload.permission_minutes=minutes(payload.to_time)-minutes(payload.from_time);if((await this.all('module_records')).some(r=>r.module==='requests'&&['Pending','Approved'].includes(r.status)&&Number(r.id)!==Number(old?.id)&&(()=>{const p=JSON.parse(r.payload);return p.employee_code===payload.employee_code&&p.request_type==='Permission'&&p.start_date===payload.start_date&&p.from_time<payload.to_time&&p.to_time>payload.from_time;})()))problem(409,'An overlapping permission request is already recorded.');}
  }
  if(module==='recruitment')payload.stage='Applied';
  if(area==='admin'&&module==='fuel'&&!draft){if(payload.event_date>day())problem(422,'Future fuel transactions cannot be posted.');if(!payload.card_id)payload.card_name=null;if(!['Purchase','Issue'].includes(payload.movement)||!payload.vehicle_number)problem(422,'Choose Purchase / Issue and enter vehicle / equipment.');if(payload.movement==='Purchase'&&!(Number(payload.amount)>0))problem(422,'Enter a positive purchase cost.');if(payload.card_id){const card=(await this.all('fuel_cards')).find(c=>Number(c.id)===Number(payload.card_id)&&c.active);if(!card)problem(422,'Choose an active fuel card.');payload.card_name=card.name;if(!payload.transaction_reference)problem(422,'Enter the card transaction reference.');if((await this.all('module_records')).some(r=>r.module==='fuel'&&['Pending','Approved'].includes(r.status)&&Number(r.id)!==Number(old?.id)&&Number(JSON.parse(r.payload).card_id)===Number(payload.card_id)&&String(JSON.parse(r.payload).transaction_reference||'').toUpperCase()===payload.transaction_reference.toUpperCase()))problem(409,'This card transaction is already recorded.');}}
  if(area==='admin'&&module==='milk'&&!draft&&Math.round(Number(payload.quantity)*Number(payload.rate)*100)!==Math.round(Number(payload.amount)*100))problem(422,'Milk bill amount must equal litres × rate.');
  if(area==='admin'&&module==='licences'){if(payload.last_renewal_date&&(!validDay(payload.last_renewal_date)||payload.last_renewal_date>day()||payload.last_renewal_date<payload.issue_date))problem(422,'Check the last renewal date.');if(!draft&&(payload.expiry_date<payload.issue_date||(payload.renewal_date&&payload.renewal_date>payload.expiry_date)))problem(422,'Expiry must follow issue date; renewal follow-up must be on or before expiry.');if(input.upload_ids?.length)payload.upload_ids=await validateUploads(this,input.upload_ids,null,'licence');else if(!draft)problem(422,'Upload the licence document before submission.');}
  if(module==='employee-documents'){const person=(await this.all('employees')).find(p=>p.emp_code===payload.employee_code&&['Active','Rejoined'].includes(p.status));if(!person)problem(422,'Choose an active employee.');if(input.upload_ids?.length)payload.upload_ids=await validateUploads(this,input.upload_ids,person.id,'employee');else if(!draft)problem(422,'Upload employee documents first.');}
  if(area==='admin'&&input.vendor&&(await this.all('vendors')).length&&!(await this.all('vendors')).some(v=>v.name===input.vendor&&v.active))problem(422,'Create/select an active vendor master first.');
  if(area==='admin'&&payload.expense_head){const type=(await this.all('expense_types')).find(t=>t.name===payload.expense_head&&t.active);if((await this.all('expense_types')).length&&!type)problem(422,'Create/select an expense type master first.');if(type)payload.expense_group=type.group;}if(module==='milk')payload.expense_group='Pantry';
  if(module==='onboarding'&&input.upload_ids?.length)payload.upload_ids=await validateUploads(this,input.upload_ids,null,'onboarding');
  if(module==='manual-attendance'&&!draft&&(payload.clock_in||payload.clock_out))await this.validateClock(payload);
  if(module==='manual-attendance'&&!draft){if(!['Present','Absent','Half Day'].includes(payload.status))problem(422,'Choose Present, Absent or Half Day.');if(payload.work_date>day())problem(422,'Manual attendance cannot be marked for a future date.');if(Boolean(payload.clock_in)!==Boolean(payload.clock_out))problem(422,'Provide both times or leave both empty for manual marking.');if(payload.status==='Absent'&&(payload.clock_in||payload.clock_out))problem(422,'Absent attendance cannot have working times.');const person=(await this.all('employees')).find(p=>p.emp_code===payload.employee_code&&['Active','Rejoined'].includes(p.status));if(!person)problem(422,'Choose an active employee.');payload.attendance_version=version((await this.all('attendance')).find(a=>Number(a.emp_id)===Number(person.id)&&a.att_date===payload.work_date)||null);}
  if(area==='admin'&&module==='budgets'&&!draft)validateBudget(payload,await this.all('module_records'),old?.id);
  if(area==='admin'&&module==='asset-register'&&!draft){validateAsset(payload);if((await this.all('module_records')).some(r=>r.module==='asset-register'&&['Pending','Approved'].includes(r.status)&&Number(r.id)!==Number(old?.id)&&JSON.parse(r.payload).asset_code?.toLowerCase()===payload.asset_code.toLowerCase()))problem(409,'This asset code is already recorded or awaiting approval.');if(payload.custodian_code&&!(await this.all('employees')).some(e=>e.emp_code===payload.custodian_code&&['Active','Rejoined'].includes(e.status)))problem(422,'Choose an active custodian in this unit.');}
  if(!draft&&module==='daily-strength'&&['present','absent','leave','od'].reduce((sum,k)=>sum+Number(payload[k]||0),0)!==Number(payload.on_roll))problem(422,'Present, absent, leave and OD must add up to on-roll strength.');
  if(!draft&&module==='daily-vehicle'){if(Number(payload.closing_meter)<Number(payload.opening_meter))problem(422,'Closing meter must not be less than opening meter.');payload.distance=Number(payload.closing_meter)-Number(payload.opening_meter);}
  if(!draft&&module==='gate-movement'&&(!['IN','OUT'].includes(payload.direction)||(!payload.employee_code&&!payload.visitor)))problem(422,'Choose IN / OUT and identify the employee or visitor.');
  if(!draft&&module==='leave-balance-adjustment'&&(!['Credit','Debit'].includes(payload.movement)||!['CL','SL','EL'].includes(payload.leave_type)||Number(payload.amount)<=0||Number(payload.amount)>366))problem(422,'Choose CL, SL or EL, a credit/debit movement and up to 366 days.');
  if(module==='stock'&&!draft&&!['Receipt','Issue'].includes(payload.movement))problem(422,'Choose Receipt or Issue.');
  if(module==='attendance-correction'&&!draft){if(!['Present','Absent','OD','CL','SL','EL','LOP','Comp-off','Weekly Off','Holiday'].includes(payload.status))problem(422,'Select a valid attendance status.');await this.validateClock(payload);}
  if(payload.employee_code){const employee=(await this.all('employees')).find(p=>(p.emp_code===payload.employee_code||p.hrms_employee_code===payload.employee_code)&&p.status!=='Archived');if(!employee)problem(422,'Choose an employee in this unit.');payload.employee_code=employee.emp_code;payload.employee_id=employee.id;}
  if(module==='ot'&&!draft)await this.validateOT(payload);
  if(module==='policies'){
   payload.document_path=input.document_path||null;
   if(!draft&&(!payload.document_path||!payload.document_path.startsWith('documents/'+this.scope+'/')))problem(422,'Upload the policy PDF or DOCX.');
   if(!draft&&(await this.all('module_records')).some(r=>r.module==='policies'&&r.status!=='Rejected'&&r.id!==old?.id&&JSON.parse(r.payload).title===payload.title&&JSON.parse(r.payload).version===payload.version))problem(422,'This policy version already exists. Create a new version.');
  }
  if(!draft)payload._approval=await this.flow(area,module,payload,input.reviewer_id);
  const values={workspace_key:this.scope,area,module,payload:JSON.stringify(payload),status:draft?'Draft':'Pending',created_by:this.actor.id,created_at:old?.created_at||stamp(),updated_at:stamp()};
  const record=old?await write(this.db,this.scope,'module_records',{...old,...values},this.actor,'draft_updated'):await insert(this.db,this.scope,'module_records',values,this.actor,draft?'draft_saved':'submitted');
  await bindRecordFiles(this,record,payload);
  if(!draft)await this.notify(payload._approval.stages[0].user_id,def[0]+' #'+record.id+' needs approval.');
  return this.publicRecord(record);
 }
 checkVersion(row,expected){if(!expected||version(row)!==expected)problem(409,'This record changed. Reload before saving.');}
 publicRecord(row){return {...row,payload:typeof row.payload==='string'?JSON.parse(row.payload):row.payload,version:version(row)};}
 async profileChange(employeeId,input){
  await this.permit('hr','onboarding','create');const employee=await this.employee(employeeId);this.checkVersion(employee,input.version);
  const values=fields(input.changes,profileDefinition);delete values.emp_code;delete values.unit_id;delete values.service_unit;
  const changes=Object.fromEntries(Object.entries(values).filter(([key,value])=>Object.hasOwn(input.changes,key)&&String(value??'')!==String(employee[key]??'')));
  if(Object.hasOwn(changes,'full_name'))required(changes.full_name,'Employee name');
  if(Object.hasOwn(changes,'category'))required(changes.category,'Category');
  if(changes.on_roll!==undefined&&!['0','1'].includes(String(changes.on_roll)))problem(422,'Choose Yes / No for on roll.');
  if(changes.status&&['Left','Transferred'].includes(employee.status))problem(422,'Use the approved Rejoin / transfer flow to start a new service profile.');
  if(changes.status&&!['Active','Rejoined','Archived','Pending verification'].includes(changes.status))problem(422,'Choose a valid employee status.');
  if(changes.weekoff&&!['Roster / rotating','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].includes(changes.weekoff))problem(422,'Choose a weekly off.');
  await this.referenceTargets(changes,employee.id);const reason=String(required(input.reason,'Reason')).trim();if(reason.length>1000)problem(422,'Reason is too long.');
  let app=null;if(input.application){app=await this.application(input.application,true);if(input.application_version!==version(await this.employeeApplication(employee.id)))problem(409,'Application details changed. Reload first.');}
  if(!Object.keys(changes).length&&(!app||JSON.stringify(app)===JSON.stringify(await this.employeeApplication(employee.id))))problem(422,'Enter at least one change.');
  if((await this.all('module_records')).some(r=>['directory-profile-change'].includes(r.module)&&r.status==='Pending'&&Number(JSON.parse(r.payload).employee_id)===Number(employee.id)))problem(409,'This employee already has a pending profile request.');
  const payload={employee_id:employee.id,employee_code:employee.emp_code,employee_name:employee.full_name,changes,before:Object.fromEntries(Object.keys(changes).map(k=>[k,employee[k]??null])),version:version(employee),application:app,application_version:input.application_version||null,reason};
  payload._approval=await this.flow('hr','directory-profile-change',payload,input.reviewer_id);
  const record=await insert(this.db,this.scope,'module_records',{workspace_key:this.scope,area:'hr',module:'directory-profile-change',payload:JSON.stringify(payload),status:'Pending',created_by:this.actor.id,created_at:stamp(),updated_at:stamp()},this.actor,'profile_change_submitted');
  await this.notify(payload._approval.stages[0].user_id,'Profile request #'+record.id+' needs approval.');return this.publicRecord(record);
 }
 async employeeApplication(id){const record=(await this.all('module_records')).filter(r=>['onboarding','employee-application'].includes(r.module)&&['Approved','Recorded'].includes(r.status)&&Number(JSON.parse(r.payload).employee_id)===Number(id)).sort((a,b)=>Number(b.id)-Number(a.id))[0];return record?JSON.parse(record.payload).application||{}:{};}
 async validateClock(payload){for(const key of ['clock_in','clock_out'])if(payload[key]&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(payload[key]))problem(422,'Enter valid IN/OUT times.');if(payload.status==='Present'&&(!payload.clock_in||!payload.clock_out))problem(422,'Present attendance requires IN and OUT times.');}
 async correction(input){const person=(await this.all('employees')).find(p=>p.emp_code===input.employee_code);const attendance=(await this.all('attendance')).find(a=>Number(a.emp_id)===Number(person?.id)&&a.att_date===input.work_date);const result=await this.saveRegister('hr','attendance-correction',input,{draft:false});const raw=await this.record(result.id),p=JSON.parse(raw.payload);p.clock_in=input.clock_in||null;p.clock_out=input.clock_out||null;await this.validateClock(p);p.attendance_version=version(attendance||null);return this.publicRecord(await write(this.db,this.scope,'module_records',{...raw,payload:JSON.stringify(p)},this.actor,'correction_snapshot'));}
 async punchPreview(input){
  await this.permit('hr','onboarding');const from=String(input.from||''),to=String(input.to||'');if(!validDay(from)||!validDay(to)||to<from||(Date.parse(to)-Date.parse(from))/86400000>62)problem(422,'Choose up to 63 days.');
  const people=(await this.all('employees')).filter(p=>['Active','Rejoined'].includes(p.status)),shifts=await this.all('shift_timings'),attendance=await this.all('attendance'),groups=new Map(),holds=[],rosterRecords=await this.all('module_records'),seriesPolicies=await this.all('rotation_policies');
  const common=await commonGroups(this,people,shifts,from,to);holds.push(...common.holds);
  const upper=new Date(Date.parse(to)+86400000).toISOString().slice(0,10);
  for(const raw of await this.all('raw_punches')){
   const time=String(raw.punch_time),calendar=time.slice(0,10);if(calendar<from||calendar>upper)continue;if(raw.import_hold){holds.push({punch_id:raw.id,employee_code:raw.employee_code,date:calendar,reason:raw.import_hold});continue;}
   const matches=people.filter(p=>Number(p.id)===Number(raw.emp_id)||(raw.emp_id==null&&[p.emp_code,p.machine_id].some(code=>code&&String(code)===String(raw.employee_code))));
   if(matches.length!==1){holds.push({punch_id:raw.id,employee_code:raw.employee_code,reason:'Unmatched or ambiguous employee'});continue;}
   const employee=matches[0],roster=rosterForPunch(employee,time,shifts,rosterRecords,seriesPolicies,raw.direction);if(common.handled.has(Number(employee.id))&&!roster)continue;const shift=roster?.shift||shifts.find(s=>Number(s.id)===Number(employee.shift_id));if(!shift){holds.push({punch_id:raw.id,employee_code:employee.emp_code,reason:'Shift allocation required'});continue;}
   let date=roster?.date||calendar;if(!roster&&Number(shift.is_overnight)&&time.slice(11,16)<=String(shift.end_time).slice(0,5))date=new Date(Date.parse(calendar)-86400000).toISOString().slice(0,10);if(date<from||date>to)continue;
   const key=employee.id+'/'+date;if(!groups.has(key))groups.set(key,{employee,shift,date,punches:[],allocation_mode:roster?.temporary_override?'Temporary shift':roster?.rotation_policy_id?'Employee rotation series':'Fixed / dated roster',policy_id:roster?.rotation_policy_id||null,policy_version:roster?.rotation_policy_id?version(seriesPolicies.find(p=>Number(p.id)===Number(roster.rotation_policy_id))||null):null});groups.get(key).punches.push(raw);
  }
  for(const group of common.groups){if(rosterForEmployee(group.employee,group.date,rosterRecords,seriesPolicies))continue;groups.set(group.employee.id+'/'+group.date+'/'+group.shift.id,group);}
  const rows=[];
  const minute=value=>Number(value.slice(0,2))*60+Number(value.slice(3,5));
  for(const {employee,shift,date,punches,allocation_mode,policy_id,policy_version} of groups.values()){
   const old=attendance.find(a=>Number(a.emp_id)===Number(employee.id)&&a.att_date===date);
   if(old&&!String(old.notes||'').startsWith('Automatic punch sync')){holds.push({employee_code:employee.emp_code,date,reason:'Protected attendance; use a correction request'});continue;}
   punches.sort((a,b)=>String(a.punch_time).localeCompare(String(b.punch_time)));const directed=punches.some(p=>['IN','OUT'].includes(p.direction));
   const first=directed?punches.find(p=>p.direction==='IN')?.punch_time:punches[0].punch_time;
   let last=directed?punches.filter(p=>p.direction==='OUT').at(-1)?.punch_time:new Set(punches.map(p=>p.punch_time)).size>1?punches.at(-1).punch_time:null;if(first&&last&&last<=first)last=null;
   const result=!first?'Entry punch missing':!last?'Exit punch missing':securityDutyReview(employee,shift,first,last)||'Calculated';
   const lateMinutes=first?Math.max(0,Math.round((Date.parse(String(first).slice(0,19).replace(' ','T')+'+05:30')-Date.parse(date+'T'+String(shift.start_time).slice(0,5)+':00+05:30'))/60000)):0;
   rows.push({employee_id:employee.id,employee_code:employee.emp_code,name:employee.full_name,date,shift_id:shift.id,shift_name:shift.shift_name,allocation_mode:allocation_mode||'Fixed shift',policy_id:policy_id||null,policy_version:policy_version||null,clock_in:first?String(first).slice(11,16):null,clock_out:last?String(last).slice(11,16):null,result,is_late:lateMinutes>Number(shift.grace_minutes||0)?1:0,late_minutes:lateMinutes>Number(shift.grace_minutes||0)?lateMinutes:0,attendance_version:version(old||null),raw_ids:punches.map(p=>p.id),raw_version:version(punches.map(p=>[p.id,p.punch_time,p.direction])),shift_version:version(shift)});
  }
  rows.sort((a,b)=>a.date.localeCompare(b.date)||Number(a.employee_id)-Number(b.employee_id));return {from,to,rows,holds,preview_version:version({rows,holds})};
 }
 async submitPunchRun(input){const payload=await this.punchPreview(input);await this.permit('hr','onboarding','create');if(input.confirmed!==true)problem(422,'Confirm the punch-processing preview.');if(input.preview_version!==payload.preview_version)problem(409,'The punch preview changed. Review it again before submitting.');payload.exception_rows=payload.rows.filter(r=>r.result!=='Calculated');payload.rows=payload.rows.filter(r=>r.result==='Calculated');payload.complete_only=true;if(!payload.rows.length)problem(422,'No complete IN/OUT pairs. Review mapping, shifts and missing punches first.');const duplicate=(await this.all('module_records')).find(r=>r.module==='attendance-run'&&r.status==='Pending'&&(()=>{const p=JSON.parse(r.payload);return p.from===payload.from&&p.to===payload.to&&p.preview_version===payload.preview_version;})());if(duplicate)return this.publicRecord(duplicate);payload._approval=await this.flow('hr','attendance-run',payload,input.reviewer_id);const record=await insert(this.db,this.scope,'module_records',{workspace_key:this.scope,area:'hr',module:'attendance-run',payload:JSON.stringify(payload),status:'Pending',created_by:this.actor.id,created_at:stamp(),updated_at:stamp()},this.actor,'attendance_run_submitted');await this.notify(payload._approval.stages[0].user_id,'Attendance processing #'+record.id+' needs approval.');return this.publicRecord(record);}
 async validateOT(payload){
  const rule=(await this.all('earning_rules')).find(r=>Number(r.id)===Number(payload.rule_id)&&Number(r.confirmed)&&r.effective_from<=payload.work_date&&(!r.effective_to||r.effective_to>=payload.work_date));
  const person=(await this.all('employees')).find(p=>p.emp_code===payload.employee_code);
  if(!rule||rule.category!==person?.category)problem(422,'Choose a confirmed effective rule matching the employee category.');
  const a=(await this.all('attendance')).find(a=>Number(a.emp_id)===Number(person.id)&&a.att_date===payload.work_date);
  if(!a||a.status!=='Present'||!a.clock_in||!a.clock_out)problem(422,'OT requires complete present attendance.');
  const minutes=time=>{const m=String(time).match(/(\d{2}):(\d{2})/);if(!m)problem(422,'Invalid saved attendance time.');return Number(m[1])*60+Number(m[2]);};
  let elapsed=minutes(a.clock_out)-minutes(a.clock_in);if(elapsed<0)elapsed+=1440;
  const worked=Math.max(0,(elapsed-Number(rule.break_minutes||0))/60),extra=Math.max(0,worked-Number(rule.normal_hours||0)),units=rule.basis==='hour'?Number(payload.approved_hours):1;
  if(rule.basis==='hour'&&(!rule.normal_hours||units<=0||units>extra||(rule.hour_limit&&units>Number(rule.hour_limit))))problem(422,'Requested OT exceeds observed extra hours or the rule limit.');
  if((await this.all('module_records')).some(r=>r.module==='ot'&&['Pending','Approved','Closed'].includes(r.status)&&JSON.parse(r.payload).employee_code===payload.employee_code&&JSON.parse(r.payload).work_date===payload.work_date))problem(409,'An OT claim already exists for this employee/date.');
  Object.assign(payload,{basis:rule.basis,rate:Number(rule.rate),units,amount:Math.round(units*Number(rule.rate)*100)/100,worked_hours:worked,observed_extra_hours:extra});
 }
 async decide(id,input){
  if(this.actor.role==='Employee')await teamRequest(this,id);
  const record=await this.record(id),grant=this.grantModule(record.module);await this.permit(record.area,grant,'review');this.checkVersion(record,input.version);
  if(record.status!=='Pending')problem(409,'This request is no longer pending.');
  if(Number(record.created_by)===Number(this.actor.id))problem(403,'The requester cannot approve or reject their own request.');
  if(!['Approved','Rejected'].includes(input.decision))problem(422,'Choose approve or reject.');
  const remarks=String(required(input.remarks,'Decision remarks')).trim();if(remarks.length>1000)problem(422,'Decision remarks are too long.');
  const payload=JSON.parse(record.payload);let flow=payload._approval;
  if(!flow){flow=await new Workflows(this.scope,{...this.actor,id:record.created_by},this.db).flow(record.area,record.module,payload,this.actor.id);}
  const step=flow.history?.length||0;
  if(!flow.stages?.[step]||Number(flow.stages[step].user_id)!==Number(this.actor.id))problem(403,'Only the assigned next approver can decide this request.');
  flow.history=flow.history||[];flow.history.push({stage:flow.stages[step].label,actor_id:this.actor.id,decision:input.decision,at:stamp(),remarks});
  const status=input.decision==='Rejected'?'Rejected':flow.history.length===flow.stages.length?'Approved':'Pending';
  flow.result=status;payload._approval=flow;
  if(status==='Approved')await this.apply(record,payload);
  const result=await write(this.db,this.scope,'module_records',{...record,payload:JSON.stringify(payload),status,reviewed_by:this.actor.id,reviewed_at:stamp(),updated_at:stamp()},this.actor,'approval_'+input.decision.toLowerCase());
  await this.notify(status==='Pending'?flow.stages[flow.history.length].user_id:record.created_by,'Request #'+id+' '+(status==='Pending'?'needs the next approval.':'was '+status.toLowerCase()+'.'));
  return this.publicRecord(result);
 }
 async apply(record,payload){
  await approveRecordFiles(this,record,payload);
  if(record.module==='ho-workbook-import'){await applyHOImport(this,record,payload);return;}
  if(record.module==='rotation-assignment'){await applySeriesAssignment(this,payload);return;}
  if(record.area==='admin'&&record.module==='budgets'){validateBudget(payload,await this.all('module_records'),record.id);return;}
  if(Object.keys(workforceDefinitions).includes(record.module)&&record.module!=='bonus-run')await applyWorkforce(this,record,payload);
  if(record.module==='bonus-run')await approveBonus(this,record,payload);
  if(record.module==='employee-documents')await approveUploads(this,payload.upload_ids,payload.employee_id,record.id);
  if(record.area==='admin'&&record.module==='licences')await approveUploads(this,payload.upload_ids,null,record.id);
  if(record.module==='asset-register'){validateAsset(payload);if((await this.all('module_records')).some(r=>r.module==='asset-register'&&r.status==='Approved'&&Number(r.id)!==Number(record.id)&&JSON.parse(r.payload).asset_code?.toLowerCase()===payload.asset_code.toLowerCase()))problem(409,'Asset code already approved.');}
  if(record.module==='common-shift-policy')await validateCommonApproval(this,payload);
  if(record.module==='shift-roster'){
   if(payload.temporary_override){await payrollScheduleLock(this,payload.employee_ids,payload.from,payload.to);if(temporaryConflict(await this.all('module_records'),payload,record.id))problem(409,'Another temporary shift overlaps this change.');}
   const shift=(await this.all('shift_timings')).find(s=>Number(s.id)===Number(payload.shift_id));if(!shift||version(shift)!==payload.shift_version)problem(409,'Roster shift changed. Submit a fresh roster.');
   for(const id of payload.employee_ids){const p=await this.employee(id);if(!['Active','Rejoined'].includes(p.status))problem(409,'A rostered employee is no longer active.');}
  }
  if(record.module==='attendance-run'){
   if(payload.rows.some(r=>r.result!=='Calculated'||!r.clock_in||!r.clock_out))problem(422,'Missing IN/OUT rows cannot become Present. Resubmit complete pairs; correct exceptions separately.');const fresh=await this.punchPreview(payload);if(version(payload.complete_only?fresh.rows.filter(r=>r.result==='Calculated'):fresh.rows)!==version(payload.rows))problem(409,'Punches, shifts or attendance changed since preview. Submit a fresh run.');
   const attendance=await this.all('attendance'),raw=await this.all('raw_punches');
   for(const row of payload.rows){const old=attendance.find(a=>Number(a.emp_id)===Number(row.employee_id)&&a.att_date===row.date),values={...old,emp_id:row.employee_id,att_date:row.date,status:'Present',shift_id:row.shift_id,shift_name:row.shift_name,allocation_mode:row.allocation_mode,shift_policy_id:row.policy_id,clock_in:row.clock_in,clock_out:row.clock_out,is_late:row.is_late,late_minutes:row.late_minutes,ot_hours:old?.ot_hours||0,notes:'Automatic punch sync; '+row.result+'; approved run #'+record.id+'; overtime policy pending'};if(old)await write(this.db,this.scope,'attendance',values,this.actor,'punch_attendance_posted');else await insert(this.db,this.scope,'attendance',values,this.actor,'punch_attendance_posted');for(const id of row.raw_ids){const event=raw.find(p=>p.id===id);await write(this.db,this.scope,'raw_punches',{...event,emp_id:row.employee_id,attendance_date:row.date,result:row.result},this.actor,'punch_processing_result');}}
  }
  if(record.module==='profile-changes'){
   const person=await this.employee(payload.employee_id),changes={};const allowed=['full_name','phone','email','dob','wedding_date','permanent_address','temporary_address','emer_cnct_name','emer_cnct_relationship','emer_cnct_no','account_holder_name','account_no','ifsc_code'];
   for(const [field,change] of Object.entries(payload.changes||{})){if(!allowed.includes(field)||!change||!Object.hasOwn(change,'before')||!Object.hasOwn(change,'after'))problem(422,'Invalid employee profile change.');if(String(person[field]??'')!==String(change.before??''))problem(409,'Employee details changed after submission.');changes[field]=change.after;}
   if(!Object.keys(changes).length)problem(422,'No employee changes were submitted.');fields(changes,profileDefinition);if(Object.hasOwn(changes,'ifsc_code')&&changes.ifsc_code!==person.ifsc_code)changes.bank_master_id=null;await write(this.db,this.scope,'employees',{...person,...changes},this.actor,'self_profile_approved');
  }
  if(record.module==='directory-profile-change'){
   const person=await this.employee(payload.employee_id);this.checkVersion(person,payload.version);await this.referenceTargets(payload.changes,person.id);const updated={...person,...payload.changes};if(onRoll(updated))await checkManpowerSlot(this,updated,{excludeId:person.id});if(payload.application)await bmiNotification(this,updated,payload.application,record.created_by);
   if(payload.application){if(version(await this.employeeApplication(person.id))!==payload.application_version)problem(409,'The application changed since submission.');await insert(this.db,this.scope,'module_records',{workspace_key:this.scope,area:'hr',module:'employee-application',payload:JSON.stringify({employee_id:person.id,application:payload.application}),status:'Recorded',created_by:this.actor.id,created_at:stamp(),updated_at:stamp()},this.actor,'application_approved');}
   await write(this.db,this.scope,'employees',{...person,...payload.changes},this.actor,'profile_approved');
  }
  if(record.module==='onboarding'){
   const values={...payload};delete values._approval;delete values.application;delete values.employee_id;delete values.upload_ids;delete values.attachment_ids;delete values.source_candidate_id;delete values.asset_requests;delete values.require_superadmin;delete values.superadmin_id;const people=await this.all('employees');
   await this.referenceTargets(values);
   if(people.some(p=>p.emp_code===values.emp_code||p.hrms_employee_code===values.hrms_employee_code))problem(409,'Employee code was used after submission. Resubmit with a fresh code.');
   await checkManpowerSlot(this,values);const person=await insert(this.db,this.scope,'employees',{...values,status:'Active',ot_eligible:0,att_inc:0,late_deduction:0,prod_incentive:0,cl_balance:0,el_balance:0,sl_balance:0},this.actor,'employee_created');payload.employee_id=person.id;await bmiNotification(this,person,payload.application||{},record.created_by);if(payload.upload_ids?.length)await approveUploads(this,payload.upload_ids,person.id,record.id);
   if(payload.asset_requests?.length)await requestCompanyAssets(this,person,payload.asset_requests,'Approved onboarding #'+record.id);
   if(payload.source_candidate_id){const candidate=await this.record(payload.source_candidate_id),cp=JSON.parse(candidate.payload);if(cp.evaluation?.outcome!=='Recommended'||cp.joined_employee_id)problem(409,'Candidate selection changed or already joined.');Object.assign(cp,{stage:'Joined',joined_employee_id:person.id,joined_employee_code:person.emp_code,actual_joining_date:person.doj});await write(this.db,this.scope,'module_records',{...candidate,payload:JSON.stringify(cp),updated_at:stamp()},this.actor,'candidate_joined_after_profile_approval');}
  }
  if(record.module==='requests')await this.postRequest(record,payload);
  if(record.module==='leave-balance-adjustment'){
   const person=await this.employee(payload.employee_id),field=payload.leave_type.toLowerCase()+'_balance',delta=(payload.movement==='Credit'?1:-1)*Number(payload.amount),balance=Number(person[field]||0)+delta;if(balance<0)problem(422,'Leave balance cannot be negative.');
   if(payload.leave_type==='EL')await insert(this.db,this.scope,'module_records',{workspace_key:this.scope,area:'hr',module:'el-ledger',payload:JSON.stringify({employee_id:person.id,reference:'adjustment:'+record.id,units:Math.round(delta*100),kind:payload.movement,date:payload.event_date}),status:'Recorded',created_by:this.actor.id,created_at:stamp(),updated_at:stamp()},this.actor,'el_adjustment');
   await write(this.db,this.scope,'employees',{...person,[field]:balance},this.actor,'leave_balance_adjusted');
  }
  if(record.module==='stock'&&payload.movement==='Issue'){
   const balance=(await this.all('module_records')).filter(r=>r.module==='stock'&&r.status==='Approved').reduce((sum,r)=>{const p=JSON.parse(r.payload);return p.item===payload.item&&p.location===payload.location&&p.uom===payload.uom?sum+(p.movement==='Receipt'?1:-1)*Number(p.quantity):sum;},0);
   if(Number(payload.quantity)>balance)problem(422,'Insufficient approved stock.');
  }
  if(['attendance-correction','manual-attendance'].includes(record.module)){
   const person=(await this.all('employees')).find(p=>p.emp_code===payload.employee_code);if(!person)problem(422,'Employee unavailable.');
   if((await this.all('module_records')).some(r=>r.module==='payroll-run'&&r.status==='Approved'&&(()=>{const p=JSON.parse(r.payload);return p.month===String(payload.work_date).slice(0,7)&&p.rows?.some(row=>Number(row.employee_id)===Number(person.id));})()))problem(409,'Payroll is already approved for this period. Use an authorised payroll adjustment.');
   if(record.module==='attendance-correction')await this.validateClock(payload);else if(this.actor.role!=='SuperAdmin')problem(403,'Only SuperAdmin can approve manual attendance.');const attendance=(await this.all('attendance')).find(a=>Number(a.emp_id)===Number(person.id)&&a.att_date===payload.work_date);
   if(version(attendance||null)!==payload.attendance_version)problem(409,'Attendance changed after submission. Submit a fresh correction.');
   const value={...attendance,emp_id:person.id,att_date:payload.work_date,status:payload.status,clock_in:payload.clock_in||null,clock_out:payload.clock_out||null,...(record.module==='manual-attendance'?{day_credit:payload.status==='Half Day'?0.5:payload.status==='Present'?1:0,is_late:0,late_minutes:0,ot_hours:0}:{}),notes:(record.module==='manual-attendance'?'SuperAdmin manual attendance #':'Approved correction #')+record.id+'; '+payload.reason};
   if(attendance)await write(this.db,this.scope,'attendance',value,this.actor,'attendance_corrected');else await insert(this.db,this.scope,'attendance',value,this.actor,'attendance_corrected');
  }
  if(record.module==='payroll-run'){
   const people=await this.all('employees');
   for(const row of payload.rows)if(!people.some(p=>Number(p.id)===Number(row.employee_id)&&['Active','Rejoined'].includes(p.status)))problem(409,'An employee is no longer active. Resubmit the payroll.');
   if((await this.all('module_records')).some(r=>r.id!==record.id&&r.module==='payroll-run'&&r.status==='Approved'&&JSON.parse(r.payload).month===payload.month&&JSON.parse(r.payload).rows.some(old=>payload.rows.some(current=>Number(current.employee_id)===Number(old.employee_id)))))problem(409,'An employee already has an approved payroll run for this month.');
  }
 }
 async postRequest(record,p){
  const person=(await this.all('employees')).find(e=>e.emp_code===p.employee_code);if(!person)problem(422,'Employee unavailable.');
  if((await this.all('module_records')).some(r=>r.module==='payroll-run'&&r.status==='Approved'&&JSON.parse(r.payload).rows?.some(row=>Number(row.employee_id)===Number(person.id))&&JSON.parse(r.payload).month>=String(p.start_date).slice(0,7)&&JSON.parse(r.payload).month<=String(p.end_date||p.start_date).slice(0,7)))problem(409,'Payroll is already approved for this employee and period. Use an authorised payroll adjustment instead of changing the paid period.');
  if(p.request_type==='Permission')return;
  const status=p.request_type==='Leave'?p.leave_type:p.request_type;
  if(!['OD','Comp-off','CL','SL','EL','LOP'].includes(status))problem(422,'Request attendance policy is not configured.');
  if(!validDay(p.start_date)||!validDay(p.end_date)||p.end_date<p.start_date||(Date.parse(p.end_date)-Date.parse(p.start_date))/86400000>365)problem(422,'Invalid request period.');
  const dates=[];for(let at=Date.parse(p.start_date);at<=Date.parse(p.end_date);at+=86400000)dates.push(new Date(at).toISOString().slice(0,10));
  const attendance=await this.all('attendance');
  for(const date of dates){const old=attendance.find(a=>Number(a.emp_id)===Number(person.id)&&a.att_date===date);if(old&&(old.clock_in||old.clock_out||old.status!=='Absent'))problem(409,'Attendance conflict on '+date+'. Resolve it before approval.');}
  if(['CL','SL'].includes(status)){const field=status.toLowerCase()+'_balance',balance=Number(person[field]||0);if(balance<dates.length)problem(422,'Insufficient '+status+' balance. Allocate and approve leave balance first.');await write(this.db,this.scope,'employees',{...person,[field]:balance-dates.length},this.actor,'leave_balance_debited');}
  if(status==='EL'){
   const policyRow=(await this.all('admin_masters')).find(m=>m.type==='EL policy'&&m.name==='Active');if(!policyRow)problem(422,'Configure EL policy and ledger before approving EL.');const policy=JSON.parse(policyRow.details);
   if(!Number(person.el_eligible)||!policy.categories?.includes(person.category))problem(422,'Employee EL eligibility is not enabled for this category.');
   const ledger=(await this.all('module_records')).filter(r=>r.module==='el-ledger'&&Number(JSON.parse(r.payload).employee_id)===Number(person.id));
   const balance=ledger.reduce((sum,r)=>sum+Number(JSON.parse(r.payload).units),0);if(!ledger.length||balance<dates.length*100)problem(422,'Insufficient configured EL balance.');
   let consecutive=dates.length;for(const step of [-1,1]){let at=Date.parse(step<0?p.start_date:p.end_date);for(let n=0;n<366;n++){at+=step*86400000;if(attendance.some(a=>Number(a.emp_id)===Number(person.id)&&a.att_date===new Date(at).toISOString().slice(0,10)&&a.status==='EL'))consecutive++;else break;}}
   if(consecutive>Number(policy.consecutive_limit)&&Number(policy.extended_approver)!==Number(this.actor.id))problem(403,'Extended EL needs its configured approver.');
   for(const date of dates)await insert(this.db,this.scope,'module_records',{workspace_key:this.scope,area:'hr',module:'el-ledger',payload:JSON.stringify({employee_id:person.id,reference:'request:'+record.id+':'+date,units:-100,kind:'EL taken',date}),status:'Recorded',created_by:this.actor.id,created_at:stamp(),updated_at:stamp()},this.actor,'el_debited');
   await write(this.db,this.scope,'employees',{...person,el_balance:balance/100-dates.length},this.actor,'el_balance_updated');
  }
  for(const date of dates){const old=attendance.find(a=>Number(a.emp_id)===Number(person.id)&&a.att_date===date);const values={...old,emp_id:person.id,att_date:date,status,notes:'Approved request #'+record.id};if(old)await write(this.db,this.scope,'attendance',values,this.actor,'request_attendance_posted');else await insert(this.db,this.scope,'attendance',values,this.actor,'request_attendance_posted');}
 }
}

export async function installWorkflows(app,{scope,group}){
 await operationalSchema();
 const context=async(req,db)=>new Workflows(await scope(req),req.user,db);
 app.get('/api/admin/assets',async(req,res)=>{const w=await context(req);await w.permit('admin','asset-register');const date=String(req.query.as_of||day());if(!validDay(date))problem(422,'Choose a valid valuation date.');const q=String(req.query.q||'').toLowerCase();const items=(await w.all('module_records')).filter(r=>r.area==='admin'&&r.module==='asset-register'&&r.status==='Approved').map(r=>{const p=JSON.parse(r.payload);return {id:r.id,...p,...assetValue(p,date)};}).filter(p=>!q||[p.asset_code,p.asset_name,p.asset_category,p.serial_number,p.location].some(v=>String(v||'').toLowerCase().includes(q)));res.json({as_of:date,items,formula:'Straight line: (capitalised cost − residual value) × elapsed service days / useful-life days. Capped at residual value. Management estimate; Accounts must confirm the useful life and policy before statutory use.'});});
 const mutation=work=>async(req,res)=>{const key=await scope(req);const result=await transact(key,req.user,db=>work(new Workflows(key,req.user,db),req));res.json(result);};
 installInterviews(app,{context,mutation});
 installPolicyLibrary(app,{context,mutation});
 installPayrollDocuments(app,{context});
 installFormCatalog(app,{context,mutation});
 installBankSourceApproval(app,{mutation});
 installCompanyAssets(app,{context,mutation});
 installFuel(app,{context,mutation});
 installOfficeZoneSettings(app,{context,mutation});
 installCelebrations(app,{context});
 installStaffAccess(app,{context,mutation});
 installDirectHoStatus(app,{context});
 installPunchMappingReview(app,{context});
 installPunchRemapping(app,{context,mutation});
 installPayrollPreparation(app,{context,mutation});
 installAttendanceView(app,{context});
 installWorkforce(app,{context,mutation});
 installBonus(app,{context,mutation});
 installExpenseMasters(app,{context,mutation});
 installManagementOverview(app);
 installPayrollCalendar(app,{context,mutation});
 app.post('/api/private-uploads',mutation(async(w,req)=>{
  const purpose=String(req.body.purpose||'employee');let employeeId=null;
  if(req.user.role==='Employee'){const employee=await self(w);if(!['employee','service-ticket','grievance'].includes(purpose))problem(403,'Use your own employee document or ticket upload.');employeeId=employee.id;}
  else if(purpose==='licence')await w.permit('admin','licences','create');
  else if(['employee','onboarding'].includes(purpose)){await w.permit('hr','onboarding','create');if(purpose==='employee'){const employee=await w.employee(req.body.employee_id);if(!['Active','Rejoined'].includes(employee.status))problem(422,'Choose an active employee.');employeeId=employee.id;}}
  else if(purpose.startsWith('record:')){const [,area,module]=purpose.split(':');if(purpose!==recordPurpose(area,module))problem(422,'Invalid record upload purpose.');w.definition(area,module);await w.permit(area,w.grantModule(module),'create');}
  else problem(422,'Choose a valid document purpose.');return publicUpload(await saveUpload(w,req.body,employeeId,purpose));
 }));
 app.get('/api/private-uploads/:id/download',async(req,res)=>{
  const w=await context(req),upload=(await w.all('private_uploads')).find(r=>Number(r.id)===Number(req.params.id));if(!upload)problem(404,'Document not found in this unit.');
  if(req.user.role==='Employee'){const employee=await self(w);if(Number(upload.employee_id)!==Number(employee.id)||(upload.status!=='Approved'&&Number(upload.uploaded_by)!==Number(req.user.id)))problem(403,'This is not your employee document.');}
  else if(['service-ticket','grievance'].includes(upload.purpose))await ticketFilePermit(w,upload);
  else if(upload.purpose.startsWith('record:'))await recordFilePermit(w,upload);
  else await w.permit(upload.purpose==='licence'?'admin':'hr',upload.purpose==='licence'?'licences':'onboarding');
  if(!/^[a-f0-9-]{36}\.(pdf|png|jpg|jpeg)$/.test(upload.storage_file))problem(404,'Document storage reference is invalid.');const file=new URL('../var/private-uploads/'+w.scope+'/'+upload.storage_file,import.meta.url);try{await fs.access(file);}catch{problem(404,'Stored document is unavailable.');}const {fileURLToPath}=await import('node:url');res.set('X-Content-Type-Options','nosniff').download(fileURLToPath(file),upload.name);
 });
 app.get('/api/employees/:id/documents',async(req,res)=>{
  const w=await context(req);if(req.user.role==='Employee'){const employee=await self(w);if(Number(employee.id)!==Number(req.params.id))problem(403,'Use your own document profile.');}else await w.permit('hr','onboarding');await w.employee(req.params.id);res.json((await w.all('private_uploads')).filter(r=>r.purpose!=='licence'&&r.status==='Approved'&&Number(r.employee_id)===Number(req.params.id)).map(publicUpload));
 });
 app.get('/api/shift-workspace',async(req,res)=>{
  const w=await context(req);await w.permit('hr','onboarding');const employees=(await w.all('employees')).filter(p=>['Active','Rejoined'].includes(p.status)),records=await w.all('module_records'),allocations=await w.all('employee_shift_allocations'),seed=records.filter(r=>r.module==='shift-policy').sort((a,b)=>Number(b.id)-Number(a.id))[0],source=seed?payloadOf(seed):null,shifts=await w.all('shift_timings');
  const inherited=new Set(allocations.filter(a=>a.mode==='All Shift').map(a=>Number(a.employee_id)));
  res.json({shifts,employees:employees.map(p=>({id:p.id,emp_code:p.emp_code,full_name:p.full_name,category:p.category,shift_id:p.shift_id})),default_employee_ids:employees.filter(p=>!p.shift_id&&(!inherited.size||inherited.has(Number(p.id)))).map(p=>p.id),default_shift_ids:source?.windows?.filter(s=>String(s.scope||'').startsWith('All')).map(s=>s.shift_id)||[],source_policy:source,source_policy_status:seed?.status||null,source_all_shift_count:inherited.size,fixed_count:employees.filter(p=>p.shift_id).length,reviewers:await w.reviewers('hr','onboarding'),policies:records.filter(r=>r.module==='common-shift-policy').sort((a,b)=>Number(b.id)-Number(a.id)).map(r=>w.publicRecord(r))});
 });
 app.post('/api/shift-workspace/common',mutation((w,req)=>saveCommonPolicy(w,req.body)));
 app.post('/api/shift-workspace/roster',mutation(async(w,req)=>{
  await w.permit('hr','onboarding','create');const input=req.body;if(!Array.isArray(input.employee_ids)||input.employee_ids.length>5000)problem(422,'Choose a valid employee list.');const employees=await w.all('employees'),employee_ids=[...new Set(input.employee_ids.map(Number))],shift=(await w.all('shift_timings')).find(s=>Number(s.id)===Number(input.shift_id));
  if(!shift||!employee_ids.length||employee_ids.some(id=>!employees.some(p=>Number(p.id)===id&&['Active','Rejoined'].includes(p.status))))problem(422,'Choose active employees and a shift in this unit.');
  if(!validDay(input.from)||!validDay(input.to)||input.to<input.from||(Date.parse(input.to)-Date.parse(input.from))/86400000>62)problem(422,'Choose a valid roster duration up to 63 days.');
  const payload={employee_ids,shift_id:shift.id,shift_version:version(shift),from:input.from,to:input.to,reason:String(required(input.reason,'Reason')).slice(0,1000)};payload._approval=await w.flow('hr','shift-roster',payload,input.reviewer_id);
  const record=await insert(w.db,w.scope,'module_records',{workspace_key:w.scope,area:'hr',module:'shift-roster',payload:JSON.stringify(payload),status:'Pending',created_by:req.user.id,created_at:stamp(),updated_at:stamp()},req.user,'shift_roster_submitted');await w.notify(payload._approval.stages[0].user_id,'Shift roster #'+record.id+' needs approval.');return w.publicRecord(record);
 }));
 app.get('/api/shift-analytics',async(req,res)=>{const w=await context(req);res.json(await shiftAnalytics(w,String(req.query.from||''),String(req.query.to||'')));});
 app.get('/api/bank-references',async(req,res)=>{
  const w=await context(req);await w.permit('hr','onboarding');const people=await w.all('employees'),source=w.scope==='adisankara'?JSON.parse(await fs.readFile(new URL('../migration/assm-october-sources.json',import.meta.url),'utf8')):null;
  const items=(source?.banks||[]).map((b,i)=>{const person=people.find(p=>Number(p.id)===Number(b.employee_id));return {...b,id:i+1,employee_version:person?version(person):null,profile_name:person?.full_name||null,master_account:person?.account_no||null,master_ifsc:person?.ifsc_code||null,linked:!!person};});
  const q=String(req.query.q||'').toLowerCase();res.json({items:items.filter(b=>!q||[b.employee_code,b.beneficiary_name,b.profile_name].some(v=>String(v||'').toLowerCase().includes(q))),summary:source?.summary||null,master_accounts:people.filter(p=>p.status!=='Archived'&&p.account_no).length,note:'October reference only. Bank details reach the payroll master only through verified profile changes and approval.'});
 });
 const self=async w=>{if(w.actor.role!=='Employee'||!w.actor.employee_id)problem(403,'A linked employee account is required.');const person=await w.employee(w.actor.employee_id);if(!['Active','Rejoined'].includes(person.status))problem(403,'Employee account is not active.');return person;};
 app.get('/api/all-units',async(req,res)=>{
  if(!group(req.user)&&!(req.user.role==='CompanyAdmin'&&req.user.workspace_key==='akshara_ho'))problem(403,'Group or HO administrator access required.');const date=String(req.query.day||day());if(!validDay(date))problem(422,'Choose a valid date.');const result=[];
  for(const unit of await read('_registry','workspaces')){const totalPeople=(await read(unit.workspace_key,'employees')).filter(p=>p.status!=='Archived'),people=totalPeople.filter(onRoll),ids=new Set(people.map(p=>Number(p.id))),attendance=(await read(unit.workspace_key,'attendance')).filter(a=>a.att_date===date&&ids.has(Number(a.emp_id))),punches=(await read(unit.workspace_key,'raw_punches')).filter(p=>String(p.punch_time).slice(0,10)===date&&ids.has(Number(p.emp_id)));result.push({unit:unit.workspace_key,name:unit.display_name,total:totalPeople.length,on_roll:people.length,employees:people.length,punched:new Set(punches.map(p=>p.emp_id)).size,present:new Set(attendance.filter(a=>['Present','Half Day','OD','OnDuty','Duty','Late'].includes(a.status)).map(a=>a.emp_id)).size,absent:new Set(attendance.filter(a=>a.status==='Absent').map(a=>a.emp_id)).size,od:attendance.filter(a=>a.status==='OD').length,unprocessed:people.length-new Set(attendance.map(a=>a.emp_id)).size});}
  res.json(result);
 });
 installEmployeeServices(app,{context,mutation,self});
 installEmployeeSupport(app,{context,mutation,self});
 installBankLanguageMasters(app,{context,mutation});
 installRotationSeries(app,{context,mutation});
 installHOPayrollWorkbook(app,{context,mutation});
 installOrganisationMasters(app,{context,mutation});
 installHRPlanning(app,{context,mutation});
 installAdminCentre(app,{context,mutation});
 installHRReports(app,{context});
 installPayslipSecurity(app,{context,mutation,self});
 installPunchAlerts(app,{context,self});
 installWorkforceCosts(app,{context});
 app.get('/api/self',async(req,res)=>{
  const w=await context(req),employee=await self(w),application=await w.employeeApplication(employee.id),safe={...employee};delete safe.office_email_password;
  const records=(await w.all('module_records')).filter(r=>['employee-documents','requests','directory-profile-change','attendance-correction','ot','advances'].includes(r.module)&&(Number(JSON.parse(r.payload).employee_id)===Number(employee.id)||JSON.parse(r.payload).employee_code===employee.emp_code)).sort((a,b)=>Number(b.id)-Number(a.id));
  res.json({employee:{...safe,version:version(employee),application,application_version:version(application)},reviewers:await w.reviewers('hr','requests'),advance_reviewers:await w.reviewers('hr','advances'),document_reviewers:await w.reviewers('hr','onboarding'),correction_reviewers:await w.reviewers('hr','onboarding'),records:records.map(r=>w.publicRecord(r)),request_definition:modules.hr.requests,advance_definition:modules.hr.advances,application_fields:applicationFields});
 });
 app.post('/api/self/applications',mutation(async(w,req)=>{const employee=await self(w);if(req.body.request_type==='OD'&&!req.body.location)problem(422,'Capture your current GPS location for this OD application.');w.permit=async(area,module,action)=>{if(area!=='hr'||module!=='requests'||action!=='create')problem(403,'Use your employee application form.');};return w.saveRegister('hr','requests',{...req.body,employee_code:employee.emp_code},{draft:false});}));
 app.get('/api/self/office-zone',async(req,res)=>{const w=await context(req);await self(w);res.json({zone:await currentZone(w),note:'Office IN/OUT uses device-reported location and accuracy; it is not spoof-proof. Raw punches still require attendance processing/approval.'});});
 app.post('/api/self/location-challenge',mutation(async(w,req)=>{await self(w);return createLocationChallenge(w,req.body.purpose);}));
 app.post('/api/self/office-punch',mutation(async(w,req)=>{
  const employee=await self(w);if(!['IN','OUT'].includes(req.body.direction))problem(422,'Choose IN or OUT.');const zone=await currentZone(w);if(!zone?.enabled)problem(422,'Developer must enable the actual office centre and allowed radius first.');const location=await consumeLocation(w,req.body.location,'office',zone),events=(await w.all('raw_punches')).filter(p=>Number(p.emp_id)===Number(employee.id)&&p.source_system==='Office GPS punch').sort((a,b)=>Number(b.id)-Number(a.id));if((events[0]?.direction||'OUT')===req.body.direction)problem(409,req.body.direction==='IN'?'Already punched IN; punch OUT first.':'Punch IN before OUT.');
  const punch_time=new Date(Date.now()+19800000).toISOString().slice(0,23).replace('T',' '),row=await insert(w.db,w.scope,'raw_punches',{emp_id:employee.id,employee_code:employee.emp_code,punch_time,direction:req.body.direction,device_id:'Employee portal GPS',source_system:'Office GPS punch',source_event_key:'office:'+req.body.location.nonce,received_at:stamp(),geolocation:{...location,zone_id:zone.zone_id,zone_version:zone.zone_version,zone_name:zone.zone_name}},w.actor,'office_location_punch');return {id:row.id,punch_time:row.punch_time,direction:row.direction,distance_metres:location.distance_metres,status:'Raw punch saved; attendance processing/approval pending'};
 }));
 app.post('/api/self/advances',mutation(async(w,req)=>{const employee=await self(w);w.permit=async(area,module,action)=>{if(area!=='hr'||module!=='advances'||action!=='create')problem(403,'Use your employee advance form.');};return w.saveRegister('hr','advances',{...req.body,employee_code:employee.emp_code},{draft:false});}));
 app.post('/api/self/documents',mutation(async(w,req)=>{const employee=await self(w);w.permit=async(area,module,action)=>{if(area!=='hr'||module!=='onboarding'||action!=='create')problem(403,'Use your own document form.');};return w.saveRegister('hr','employee-documents',{...req.body,employee_code:employee.emp_code},{draft:false});}));
 app.get('/api/self/team',async(req,res)=>{
  const w=await context(req);await self(w);const person=await w.employee(w.actor.employee_id);if(String(person.is_hod)!=='1')return res.json({is_hod:false,members:[],records:[]});
  const {members}=await teamContext(w),ids=new Set(members.map(p=>Number(p.id)));
  const records=(await w.all('module_records')).filter(r=>['requests','advances'].includes(r.module)&&ids.has(Number(JSON.parse(r.payload).employee_id))).sort((a,b)=>Number(b.id)-Number(a.id)).map(r=>{const record=w.publicRecord(r),flow=record.payload._approval,next=flow?.stages?.[flow.history?.length||0];return {...record,employee_name:members.find(p=>Number(p.id)===Number(record.payload.employee_id))?.full_name,can_decide:r.status==='Pending'&&next?.kind==='hod'&&Number(next.user_id)===Number(w.actor.id)};});
  res.json({is_hod:true,members:members.map(p=>({id:p.id,emp_code:p.emp_code,full_name:p.full_name})),records});
 });
 app.post('/api/self/team/:id/review',mutation(async(w,req)=>{
  await self(w);await teamRequest(w,req.params.id);w.permit=async(area,module,action)=>{if(area!=='hr'||!['requests','advances'].includes(module)||action!=='review')problem(403,'Use your assigned team approval.');};return w.decide(req.params.id,req.body);
 }));
 app.post('/api/self/profile-changes',mutation(async(w,req)=>{
  const employee=await self(w),allowed=['full_name','phone','email','dob','wedding_date','permanent_address','temporary_address','emer_cnct_name','emer_cnct_relationship','emer_cnct_no','account_holder_name','account_no','ifsc_code'];
  if(Object.keys(req.body.changes||{}).some(k=>!allowed.includes(k)))problem(403,'This profile field must be changed by HR.');
  w.permit=async(area,module,action)=>{if(area!=='hr'||module!=='onboarding'||action!=='create')problem(403,'Use your own profile form.');};return w.profileChange(employee.id,req.body);
 }));
 app.get('/api/workflow/meta',async(req,res)=>{
  const w=await context(req);if(req.user.role==='Employee')problem(403,'Use your employee workspace.');
  const area=String(req.query.area||'hr'),module=String(req.query.module||'onboarding');await w.permit(area,w.grantModule(module));
  let canCreate=true,canReview=true;try{await w.permit(area,w.grantModule(module),'create');}catch{canCreate=false;}try{await w.permit(area,w.grantModule(module),'review');}catch{canReview=false;}
  res.json({definition:w.definition(area,module),canCreate,canReview,reviewers:await w.reviewers(area,w.grantModule(module)),departments:await w.all('departments'),units:await w.all('units'),shifts:await w.all('shift_timings'),rotation_series:await w.all('rotation_policies'),bank_masters:await w.all('bank_masters'),rules:await w.all('earning_rules'),designations:[...new Set([...(await w.all('employees')).map(p=>p.designation).filter(Boolean),...(await w.all('admin_masters')).filter(m=>m.type==='Designation').map(m=>m.name)])],categories:[...new Set([...(await w.all('employees')).map(p=>p.category).filter(Boolean),...(await w.all('admin_masters')).filter(m=>m.type==='Employee category').map(m=>m.name)])],employees:(await w.all('employees')).filter(p=>p.status!=='Archived').map(p=>({id:p.id,emp_code:p.emp_code,full_name:p.full_name,category:p.category})),reference_masters:(await w.all('admin_masters')).map(m=>({id:m.id,type:m.type,name:m.name})),fuel_cards:await w.all('fuel_cards'),bmi_rule:(await w.all('bmi_review_rules')).sort((a,b)=>Number(b.id)-Number(a.id))[0]||null,expense_types:await w.all('expense_types'),vendors:await w.all('vendors'),superadmins:(await w.all('users','_registry')).filter(u=>u.role==='SuperAdmin'&&u.status==='Active'&&Number(u.id)!==Number(w.actor.id)).map(u=>({id:u.id,name:u.name})),profile_fields:profileDefinition[2],application_fields:applicationFields});
 });
 app.get('/api/employees/:id',async(req,res)=>{const w=await context(req);await w.permit('hr','onboarding');const employee=await w.employee(req.params.id),application=await w.employeeApplication(employee.id);const safe={...employee};delete safe.office_email_password;res.json({...safe,on_roll:onRoll(employee)?'1':'0',bmi:bmiValue(application),bmi_review:bmiValue(application)!==null?'HR review — no automatic medical fitness decision':null,version:version(employee),application,application_version:version(application)});});
 app.get('/api/payroll/inputs',async(req,res)=>{
  const w=await context(req);await w.permit('hr','onboarding');const month=String(req.query.month||day().slice(0,7));if(!validMonth(month))problem(422,'Choose a month.');const cal=calendarFor(await w.all('admin_masters'),month),people=(await w.all('employees')).filter(p=>['Active','Rejoined'].includes(p.status));
  const verifiedRates=(await w.all('payroll_rate_inputs')).filter(r=>r.month===month).sort((a,b)=>Number(b.id)-Number(a.id));const records=(await w.all('module_records')).filter(r=>['ho-period-statement','employee-source-import'].includes(r.module)).sort((a,b)=>Number(b.id)-Number(a.id));
  const assm=JSON.parse(await fs.readFile(new URL('../migration/assm-october-sources.json',import.meta.url),'utf8'));
  res.json(people.map(p=>{const source=records.map(r=>JSON.parse(r.payload)).find(r=>Number(r.employee_id)===Number(p.id)&&r.source_gross_salary!==null&&r.source_gross_salary!==undefined);const wage=w.scope==='adisankara'?assm.wages.find(r=>Number(r.employee_id)===Number(p.id)):null;const rate=verifiedRates.find(r=>Number(r.employee_id)===Number(p.id));return {id:p.id,emp_code:p.emp_code,full_name:p.full_name,category:p.category,...employeeBasis(p,cal,month),...(rate?{wage_basis:rate.wage_basis}:{}),gross:rate?.rate??null,rate_reference:rate?rate.source_file+' / row '+rate.source_row:null,source_reference:source?.source_gross_salary??wage?.fields?.Actual??null};}));
 });
 app.get('/api/payroll/:id/export',async(req,res)=>{
  const w=await context(req);await w.permit('hr','onboarding');const record=await w.record(req.params.id);if(record.module!=='payroll-run'||record.status!=='Approved')problem(422,'Only an approved payroll run can be exported.');
  const p=selectPayrollRows(JSON.parse(record.payload),req.query.payroll_unit),exportType=String(req.query.type||'salary'),bankType=exportType.replace(/-xlsx$/,''),bank=['bank','sbi','neft'].includes(bankType),people=await w.all('employees');
  if(bank&&w.scope==='akshara_ho'&&bankType==='neft')problem(422,'Use HO Excel import & unit payroll > Overall & unit exports for payroll-unit remitter accounts.');
  if(bank){const master=(await w.all('admin_masters')).filter(r=>r.type==='Bank export').sort((a,b)=>Number(b.id)-Number(a.id))[0];let config={};if(master)try{config=JSON.parse(master.details);}catch{problem(422,'Check Bank export master details.');}const output=bankExport(p,people,bankType,config);if(exportType.endsWith('-xlsx'))return res.attachment(w.scope+'-'+p.month+'-'+bankType+'.xlsx').type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').send(await payrollXlsx([{name:bankType,headerRow:3,title:'Salary bank statement - '+p.month,header:output.header,rows:output.rows}]));return res.attachment(w.scope+'-'+p.month+'-'+exportType+'-review.csv').type('text/csv').send(csvText(output.header,output.rows));}
  if(['supplied-xlsx','assm-wages-xlsx'].includes(exportType)){const output=suppliedSalary(p,people,await w.all('departments'),exportType==='assm-wages-xlsx'?'assm-wages':w.scope);return res.attachment(w.scope+'-'+p.month+'-supplied-salary.xlsx').type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').send(await payrollXlsx([{name:w.scope,headerRow:output.headerRow,title:output.title,header:output.header,rows:output.rows},{name:'Period and OT details',header:suppliedDetailsHeader,rows:output.details}]));}if(exportType==='assm-layout'){
   if(w.scope!=='adisankara')problem(422,'This supplied salary layout belongs to ASSM.');const reference=JSON.parse(await fs.readFile(new URL('../migration/assm-october-sources.json',import.meta.url),'utf8')),header=reference.files.find(f=>f.file==='oct 26 wages overall.xlsx').sheets[0].values[1],departments=new Map((await w.all('departments')).map(d=>[Number(d.id),d.dept_name]));
   const output=[];for(const [i,r] of p.rows.entries()){const employee=people.find(e=>Number(e.id)===Number(r.employee_id))||{},application=await w.employeeApplication(r.employee_id),values={'Code':r.employee_code,'Name':r.name,'Category':employee.category,'D.O.J':employee.doj,'Father Name':application.father_name,'PF No':employee.pf_no,'PF UAN No':employee.uan_no,'ESI No':employee.esi_no,'SB A/C NO':employee.account_no,'Net Pay':r.net,'Bank Name':employee.bank_name_custom,'IFSC No':employee.ifsc_code,'Department':departments.get(Number(employee.dept_id)),'Designation':employee.designation,'Referred Guardian / Contractor':employee.contractor_name,'SalaryDays':r.working_days||p.working_days,'P.Days':r.paid_days,'Actual':r.monthly_gross,'Total Earning':Math.round((r.earned+r.extra)*100)/100,'Total Deduction':r.deductions};output.push(header.map((name,n)=>n===0?i+1:values[name]??''));}
   const note='ASSM salary layout review · '+p.month+' · Unavailable PF/ESI, allowance, leave/OT and deduction breakdown fields are blank; verify these before finalizing. No October calculation values were copied.';return res.attachment(w.scope+'-'+p.month+'-salary-layout-review.csv').type('text/csv').send(csvText([note], [header,...output]));
  }
  if(exportType!=='salary')problem(422,'Choose salary, bank, sbi, neft or assm-layout export.');
  const esc=value=>'"'+String(value??'').replace(/^[=+@\t\r-]/,"'$&").replaceAll('"','""')+'"';
  const header=bank?['Employee code','Beneficiary name','Account number','IFSC','Net amount']:['Employee code','Employee name','Month','Payroll unit','Working location','Gross / rate input','Wage basis','Period days','Payable days','Earned','OT hours','OT hourly rate','OT amount','Other extra','Total extra','Deductions','Net','Advance recovery','Loan instalment','Deduction details'];
  const rows=p.rows.map(r=>{const person=people.find(e=>Number(e.id)===Number(r.employee_id));if(bank&&(!person?.account_no||!/^\d{6,30}$/.test(person.account_no)||!person.ifsc_code||!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(person.ifsc_code)))problem(422,'Bank details need verification for '+r.employee_code+'.');return bank?[r.employee_code,person.account_holder_name||person.full_name,person.account_no,person.ifsc_code,r.net]:[r.employee_code,r.name,p.month,r.payroll_unit_name||'',r.working_location||'',r.monthly_gross,r.wage_basis||'Monthly',r.working_days||p.working_days,r.paid_days,r.earned,r.ot_hours??0,r.ot_hourly_rate??0,r.ot_amount??0,r.other_extra??r.extra,r.extra,r.deductions,r.net,(r.deduction_lines||[]).filter(d=>d.type==='Advance recovery').reduce((a,d)=>a+Number(d.amount),0),(r.deduction_lines||[]).filter(d=>d.type==='Loan instalment').reduce((a,d)=>a+Number(d.amount),0),JSON.stringify(r.deduction_lines||[])];});
  res.attachment(w.scope+'-'+p.month+'-'+(bank?'bank-review':'salary-register')+'.csv').type('text/csv').send('\ufeff'+[header,...rows].map(row=>row.map(esc).join(',')).join('\r\n'));
 });
 app.post('/api/employees/:id/changes',mutation((w,req)=>w.profileChange(req.params.id,req.body)));
 app.get('/api/reports/:kind/export',async(req,res)=>{
  const w=await context(req),kind=req.params.kind;let output=[];
  if(kind==='register'){const area=String(req.query.area||'hr'),module=String(req.query.module||'');w.definition(area,module);await w.permit(area,w.grantModule(module));const q=String(req.query.q||'').toLowerCase();output=(await w.all('module_records')).filter(r=>r.area===area&&r.module===module&&(req.query.status?r.status===req.query.status:r.status!=='Deleted')&&(!q||r.payload.toLowerCase().includes(q))).map(r=>{const p=JSON.parse(r.payload),safe=Object.fromEntries(Object.entries(p).filter(([k])=>!k.startsWith('_')&&!['version','application_version','document_path'].includes(k)).map(([k,v])=>[k,v&&typeof v==='object'?JSON.stringify(v):v]));return {reference:r.id,status:r.status,created_at:r.created_at,...safe};});}
  else if(kind==='employees'){await w.permit('hr','onboarding');const q=String(req.query.q||'').toLowerCase(),roll=String(req.query.roll||'on-roll'),departments=await w.all('departments');output=(await w.all('employees')).map(p=>({...p,department:departments.find(d=>Number(d.id)===Number(p.dept_id))?.dept_name||'',on_roll:onRoll(p)?'1':'0'})).filter(p=>p.status!=='Archived'&&(roll==='total'||roll==='left'&&p.status==='Left'||roll==='on-roll'&&onRoll(p))&&(!req.query.department||(req.query.department==='__unassigned__'?!p.department:p.department===req.query.department))&&(!req.query.category||p.category===req.query.category)&&(!q||[p.emp_code,p.full_name,p.machine_id,p.hrms_employee_code].some(v=>String(v||'').toLowerCase().includes(q)))).sort((a,b)=>a.department.localeCompare(b.department)||String(a.designation||'').localeCompare(String(b.designation||''))||String(a.full_name).localeCompare(String(b.full_name))).map(p=>Object.fromEntries(['emp_code','full_name','department','designation','on_roll',...Object.keys(profileDefinition[2]).filter(k=>!['emp_code','full_name','designation','on_roll','office_email_password'].includes(k)),'hrms_employee_code'].map(k=>[k,p[k]??''])));}
  else if(['raw','attendance'].includes(kind)){await w.permit('hr','onboarding');const from=String(req.query.from||day()),to=String(req.query.to||from);if(!validDay(from)||!validDay(to)||to<from||(Date.parse(to)-Date.parse(from))/86400000>62)problem(422,'Choose a valid range of up to 63 days.');const people=new Map((await w.all('employees')).map(p=>[Number(p.id),p])),q=String(req.query.q||'').toLowerCase();output=(await w.all(kind==='raw'?'raw_punches':'attendance')).filter(r=>{const date=String(kind==='raw'?r.punch_time:r.att_date).slice(0,10);return date>=from&&date<=to&&(!req.query.status||r.status===req.query.status);}).map(r=>({...r,category:people.get(Number(r.emp_id))?.category||'',employee_name:people.get(Number(r.emp_id))?.full_name||'',employee_code:people.get(Number(r.emp_id))?.emp_code||r.employee_code||''})).filter(r=>(!q||[r.employee_name,r.employee_code].some(v=>String(v).toLowerCase().includes(q)))&&(!req.query.category||String(r.category).trim().toLowerCase()===String(req.query.category).trim().toLowerCase()));}
  else if(kind==='assets'){await w.permit('admin','asset-register');const date=String(req.query.as_of||day());output=(await w.all('module_records')).filter(r=>r.module==='asset-register'&&r.status==='Approved').map(r=>{const p=JSON.parse(r.payload);return {...Object.fromEntries(Object.entries(p).filter(([k])=>!k.startsWith('_'))),...assetValue(p,date)};});}
  else problem(404,'Unknown report.');const header=[...new Set(output.flatMap(r=>Object.keys(r)))];res.attachment(w.scope+'-'+kind+'-report.csv').type('text/csv').send(csvText(header.length?header:['No matching records'],output.map(r=>header.map(k=>r[k]??''))));
 });
 app.get('/api/workflow/records',async(req,res)=>{
  const w=await context(req),area=String(req.query.area||'hr'),module=String(req.query.module||'onboarding');await w.permit(area,w.grantModule(module));
  let records=(await w.all('module_records')).filter(r=>r.area===area&&r.module===module&&(req.query.status==='Deleted'||r.status!=='Deleted'));
  if(req.query.status)records=records.filter(r=>r.status===req.query.status);
  if(req.query.q){const q=String(req.query.q).toLowerCase();records=records.filter(r=>r.payload.toLowerCase().includes(q));}
  records.sort((a,b)=>Number(b.id)-Number(a.id));const page=Math.max(1,Number(req.query.page)||1);
  const payments=area==='admin'&&['expenses','courier','edp','milk','travel'].includes(module)?await w.all('expense_payments'):[];
  res.json({items:records.slice((page-1)*25,page*25).map(r=>{const item=w.publicRecord(r),paid=payments.filter(p=>Number(p.record_id)===Number(r.id));const owns=Number(r.created_by)===Number(req.user.id)||['Developer','SuperAdmin','CompanyAdmin'].includes(req.user.role);return {...item,payments:paid,can_delete:owns&&['Draft','Pending','Rejected','Cancelled'].includes(r.status)&&!item.payload._approval?.history?.length,can_restore:owns&&r.status==='Deleted',paid_amount:paid.reduce((sum,p)=>sum+Number(p.amount),0)};}),total:records.length});
 });
 app.post('/api/workflow/records/:id/delete',mutation(async(w,req)=>{
  const r=await w.record(req.params.id);await w.permit(r.area,w.grantModule(r.module),'create');w.checkVersion(r,req.body.version);if(Number(r.created_by)!==Number(w.actor.id)&&!['Developer','SuperAdmin','CompanyAdmin'].includes(w.actor.role))problem(403,'Only the owner or unit administrator can delete this entry.');if(!['Draft','Pending','Rejected','Cancelled'].includes(r.status)||JSON.parse(r.payload)._approval?.history?.length)problem(422,'Posted, approved or partly reviewed entries cannot be deleted. Use the correction/reversal workflow.');return w.publicRecord(await write(w.db,w.scope,'module_records',{...r,status:'Deleted',deleted_from_status:r.status,deleted_by:w.actor.id,deleted_at:stamp(),updated_at:stamp()},w.actor,'record_soft_deleted'));
 }));
 app.post('/api/workflow/records/:id/restore',mutation(async(w,req)=>{
  const r=await w.record(req.params.id);await w.permit(r.area,w.grantModule(r.module),'create');w.checkVersion(r,req.body.version);if(r.status!=='Deleted'||!['Draft','Pending','Rejected','Cancelled'].includes(r.deleted_from_status))problem(422,'Entry is not restorable.');if(Number(r.created_by)!==Number(w.actor.id)&&!['Developer','SuperAdmin','CompanyAdmin'].includes(w.actor.role))problem(403,'Only the owner or unit administrator can restore this entry.');return w.publicRecord(await write(w.db,w.scope,'module_records',{...r,status:r.deleted_from_status,restored_by:w.actor.id,restored_at:stamp(),updated_at:stamp()},w.actor,'record_restored'));
 }));
 app.post('/api/workflow/records/:area/:module',(req,res,next)=>{if(!['hr','admin'].includes(req.params.area))return next('route');return mutation((w,req)=>w.saveRegister(req.params.area,req.params.module,req.body.payload,{draft:req.body.draft===true}))(req,res);});
 app.patch('/api/workflow/records/:area/:module/:id',mutation((w,req)=>w.saveRegister(req.params.area,req.params.module,req.body.payload,{draft:req.body.draft===true,id:req.params.id,expectedVersion:req.body.version})));
 app.post('/api/workflow/records/:id/review',mutation((w,req)=>w.decide(req.params.id,req.body)));
 app.post('/api/workflow/records/:id/stage',mutation(async(w,req)=>{
  await w.permit('hr','recruitment','review');const record=await w.record(req.params.id);if(record.module!=='recruitment')problem(404,'Candidate not found.');w.checkVersion(record,req.body.version);const p=JSON.parse(record.payload),from=p.stage||'Applied',next=req.body.stage;
  const transitions={Applied:['Screening','Rejected','Withdrawn'],Screening:['Interview','Rejected','Withdrawn'],Interview:['Selected','Rejected','Withdrawn'],Selected:['Offer','Rejected','Withdrawn'],Offer:['Joined','Withdrawn']};if(!transitions[from]?.includes(next))problem(422,'Invalid recruitment stage transition.');required(req.body.reason,'Reason');
  if(['Selected','Offer','Joined'].includes(next)&&Number(record.created_by)===Number(req.user.id))problem(403,'A different authorised reviewer must confirm this stage.');
  if(['Selected','Offer','Joined'].includes(next)&&p.evaluation?.outcome!=='Recommended')problem(422,'The assigned interviewer must complete a recommended evaluation first.');
  if(next==='Joined'){const person=(await w.all('employees')).find(e=>e.emp_code===req.body.employee_code&&['Active','Rejoined'].includes(e.status));if(!person||person.full_name.trim().toLowerCase()!==String(p.candidate_name).trim().toLowerCase())problem(422,'Select a matching, approved employee profile before joining.');p.joined_employee_id=person.id;p.joined_employee_code=person.emp_code;p.actual_joining_date=person.doj;}
  p.stage_history=[...(Array.isArray(p.stage_history)?p.stage_history:[]) ,{from,to:next,reason:String(req.body.reason).slice(0,1000),actor_id:req.user.id,at:stamp()}];p.stage=next;return w.publicRecord(await write(w.db,w.scope,'module_records',{...record,payload:JSON.stringify(p),updated_at:stamp()},req.user,'recruitment_stage_changed'));
 }));
 app.post('/api/workflow/records/:id/cancel',mutation(async(w,req)=>{const record=await w.record(req.params.id);await w.permit(record.area,w.grantModule(record.module),'create');w.checkVersion(record,req.body.version);if(Number(record.created_by)!==Number(req.user.id)||!['Draft','Pending'].includes(record.status))problem(403,'Only your own draft or pending request can be cancelled.');return w.publicRecord(await write(w.db,w.scope,'module_records',{...record,status:'Cancelled',updated_at:stamp()},w.actor,'cancelled'));}));
 app.post('/api/attendance/corrections',mutation((w,req)=>w.correction(req.body)));
 app.post('/api/attendance/preview',async(req,res)=>res.json(await(await context(req)).punchPreview(req.body)));
 app.post('/api/attendance/process',mutation((w,req)=>w.submitPunchRun(req.body)));
 app.post('/api/workflow/records/:id/payment',mutation(async(w,req)=>{
  const record=await w.record(req.params.id);await w.permit('admin',record.module,'review');if(record.area!=='admin'||!['expenses','courier','edp','milk','travel'].includes(record.module)||record.status!=='Approved')problem(422,'Only an approved bill can accept a payment.');
  const amount=Number(req.body.amount);if(!Number.isFinite(amount)||amount<=0||!validDay(req.body.paid_date))problem(422,'Enter a positive payment and valid date.');required(req.body.reference,'Payment reference');
  const paid=(await w.all('expense_payments')).filter(p=>Number(p.record_id)===Number(record.id)).reduce((s,p)=>s+Math.round(Number(p.amount)*100),0);if(Math.round(amount*100)+paid>Math.round(Number(JSON.parse(record.payload).amount)*100))problem(422,'Payment exceeds the outstanding balance.');
  return insert(w.db,w.scope,'expense_payments',{workspace_key:w.scope,record_id:record.id,amount,paid_date:req.body.paid_date,reference:String(req.body.reference).slice(0,200),actor_id:req.user.id,created_at:stamp()},w.actor,'payment_recorded');
 }));
 app.get('/api/workflow/records/:id/history',async(req,res)=>{const w=await context(req),record=await w.record(req.params.id);await w.permit(record.area,w.grantModule(record.module));const {pool}=await import('./db.mjs');const [history]=await pool.execute('SELECT actor_id,action,before_json,after_json,created_at FROM app_audit WHERE scope=? AND table_name=? AND row_key=? ORDER BY id',[w.scope,'module_records',JSON.stringify([record.id])]);res.json(history.map(h=>({...h,before:h.before_json?JSON.parse(h.before_json):null,after:JSON.parse(h.after_json),before_json:undefined,after_json:undefined})));});
 app.get('/api/settings',async(req,res)=>{const w=await context(req);if(!['Developer','SuperAdmin','CompanyAdmin'].includes(req.user.role))problem(403,'Administrator access required.');res.json({shifts:(await w.all('shift_timings')).map(r=>({...r,version:version(r)})),rules:await w.all('earning_rules'),masters:(await w.all('admin_masters')).map(r=>({...r,version:version(r)})),departments:await w.all('departments'),reviewers:await w.reviewers('hr','onboarding'),modules:{hr:{...modules.hr,...special},admin:modules.admin}});});
 app.post('/api/settings/:type',mutation(async(w,req)=>{
  if(!['Developer','SuperAdmin','CompanyAdmin'].includes(req.user.role))problem(403,'Administrator access required.');const type=req.params.type,input=req.body;
  let table,values;
  if(type==='shifts'){
   table='shift_timings';values=fields(input,['','',{shift_name:'Shift name',start_time:'Start time',end_time:'End time',duration_hours:'Hours',grace_minutes:'Grace minutes'},['shift_name','start_time','end_time','duration_hours','grace_minutes']]);if(values.duration_hours<=0||values.duration_hours>24||values.grace_minutes>240)problem(422,'Check shift hours and grace minutes.');values.is_overnight=values.end_time<values.start_time?1:0;
  }else if(type==='rules'){
   table='earning_rules';values=fields(input,['','',{name:'Rule name',category:'Category',basis:'Basis',rate:'Rate',normal_hours:'Normal hours',break_minutes:'Break minutes',hour_limit:'Hours limit',effective_from:'Effective from',effective_to:'Effective to'},['name','category','basis','rate','break_minutes','effective_from']]);
   if(!['hour','day'].includes(values.basis)||values.rate<=0||values.break_minutes>720||Number(values.hour_limit)>24||(values.basis==='hour'&&(!values.normal_hours||values.normal_hours>24)))problem(422,'Check the earning rule basis and time limits.');if(values.effective_to&&values.effective_to<values.effective_from)problem(422,'Effective end must follow start.');if(input.confirmed!==true)problem(422,'Confirm this rule version.');values.confirmed=1;values.workspace_key=w.scope;values.created_by=req.user.id;values.created_at=stamp();
  }else if(type==='masters'){
   table='admin_masters';required(input.type,'Master type');required(input.name,'Master name');values={workspace_key:w.scope,type:String(input.type).slice(0,100),name:String(input.name).slice(0,200),details:String(input.details||'').slice(0,10000),created_by:req.user.id,created_at:stamp()};
   if(input.type==='Office zone'){requireZoneDeveloper(w.actor);let zone;try{zone=JSON.parse(input.details);}catch{problem(422,'Enter valid office zone details.');}validateZone(zone);}
   if(input.type==='Bank export'){let settings;try{settings=JSON.parse(input.details);}catch{problem(422,'Enter valid Bank export JSON details.');}for(const key of ['remitter_account','remitter_name','remitter_address','payment_details','sender_info'])if(!String(settings[key]||'').trim())problem(422,'Bank export '+key+' is required.');if(!/^\d{6,30}$/.test(settings.remitter_account))problem(422,'Check remitter account.');}
   if(input.type==='Approval route'){
    const [area,module]=values.name.split('/');w.definition(area,module);let details;try{details=JSON.parse(values.details);}catch{problem(422,'Enter a valid approval route.');}
    const candidates=await w.reviewers(area,w.grantModule(module));const users=await w.all('users','_registry');
    const allowed=id=>candidates.some(u=>Number(u.id)===Number(id))||Number(id)===Number(req.user.id);
    if(!Array.isArray(details.stages)||!details.stages.length||details.stages.length>8||new Set(details.stages.map(s=>Number(s.user_id))).size!==details.stages.length||details.stages.some(s=>!s.label||!allowed(s.user_id)||!users.some(u=>u.status==='Active'&&Number(u.id)===Number(s.user_id))))problem(422,'Choose distinct active authorised approvers for 1 to 8 stages.');
    if(details.department_id&&!(await w.all('departments')).some(d=>Number(d.id)===Number(details.department_id)))problem(422,'Choose a department in this unit.');
   }
   if(input.type==='Application measurements'&&!['Required','Optional'].includes(input.name))problem(422,'Choose Required or Optional.');
   if(input.type==='Application measurements'&&req.user.role!=='Developer')problem(403,'Only the Developer can change mandatory measurement settings.');
   if(input.type==='EL policy'){
    let p;try{p=JSON.parse(values.details);}catch{problem(422,'Enter a valid EL policy.');}
    if(!Array.isArray(p.categories)||!p.categories.length||!/^\d{4}-(0[1-9]|1[0-2])$/.test(p.start_month)||![p.opening_balance,p.monthly_credit,p.consecutive_limit].every(n=>Number.isFinite(Number(n))&&Number(n)>=0)||Number(p.consecutive_limit)>366)problem(422,'Check EL categories, credit amounts and consecutive limit.');
   }
   if(input.type==='Form template'){if(!input.content||String(input.content).length>20000)problem(422,'Enter the template content, up to 20,000 characters.');values.details=JSON.stringify({role_group:String(input.role_group||'All').slice(0,100),form_type:String(input.form_type||'Letter').slice(0,100),language:letterLanguage(input.language),content:String(input.content)});}
  }else if(type==='departments'){table='departments';values={dept_name:String(required(input.dept_name,'Department name')).trim().slice(0,200)};}
  else problem(404,'Unknown setting.');
  if(input.id){if(type==='rules')problem(422,'Create a new rule version to preserve previous payroll calculations.');const old=(await w.all(table)).find(r=>Number(r.id)===Number(input.id));if(!old)problem(404,'Setting not found.');w.checkVersion(old,input.version);if(type==='masters'&&values.type==='Form template'){if(values.name===old.name)problem(422,'Enter a new template version name. Previous versions are retained.');return insert(w.db,w.scope,table,values,req.user,'template_version_created');}return write(w.db,w.scope,table,{...old,...values},req.user,'setting_updated');}
  if(table==='departments')values.id=nextDepartmentId(await w.all('departments'),await w.all('employees'));
  return insert(w.db,w.scope,table,values,req.user,'setting_created');
 }));
 app.get('/api/forms',async(req,res)=>{const w=await context(req);await w.permit('hr','onboarding');const templates=(await w.all('admin_masters')).filter(m=>m.type==='Form template').map(m=>{let details;try{details=JSON.parse(m.details);}catch{details={content:m.details,role_group:'All',form_type:'Letter'};}return {id:m.id,name:m.name,...details};});const generated=(await w.all('module_records')).filter(r=>r.module==='generated-form').sort((a,b)=>Number(b.id)-Number(a.id)).slice(0,100).map(r=>w.publicRecord(r));res.json({templates,generated,can_manage:['Developer','SuperAdmin','CompanyAdmin'].includes(req.user.role),employees:(await w.all('employees')).filter(p=>p.status!=='Archived').map(p=>({id:p.id,emp_code:p.emp_code,full_name:p.full_name}))});});
 app.post('/api/forms/generate',mutation(async(w,req)=>{
  await w.permit('hr','onboarding','create');const template=(await w.all('admin_masters')).find(m=>m.type==='Form template'&&Number(m.id)===Number(req.body.template_id));if(!template)problem(422,'Choose a configured form template.');let details;try{details=JSON.parse(template.details);}catch{details={content:template.details};}const person=await w.employee(req.body.employee_id),application=await w.employeeApplication(person.id),context={...person,today:day(),...Object.fromEntries(Object.entries(application).map(([k,v])=>['application.'+k,v]))},allowed=[...Object.keys(profileDefinition[2]),'hrms_employee_code','today',...Object.values(applicationFields).flatMap(section=>Object.keys(section).map(k=>'application.'+k))];
  if(req.body.language&&req.body.language!==(details.language||'und'))problem(422,'Select a template in the requested language. No automatic translation is performed.');
  const rendered=renderTemplate(details.content,context,req.body.values||{},allowed);return w.publicRecord(await insert(w.db,w.scope,'module_records',{workspace_key:w.scope,area:'hr',module:'generated-form',payload:JSON.stringify({employee_id:person.id,employee_code:person.emp_code,employee_name:person.full_name,template_id:template.id,template_name:template.name,language:letterLanguage(details.language),form_type:details.form_type||'Letter',template_version:version(template),content:rendered.content,merged_fields:rendered.fields}),status:'Recorded',created_by:req.user.id,created_at:stamp(),updated_at:stamp()},req.user,'form_generated'));
 }));
 app.get('/api/forms/generated/:id',async(req,res)=>{const w=await context(req);await w.permit('hr','onboarding');const record=await w.record(req.params.id);if(record.module!=='generated-form')problem(404,'Generated form not found.');const p=JSON.parse(record.payload),escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');if(req.query.download==='html')res.attachment('form-'+record.id+'.html');res.type('html').send('<!doctype html><html lang="'+escape(p.language||'und')+'"><head><meta charset="utf-8"><title>'+escape(p.template_name)+'</title><style>body{font:16px/1.8 "Nirmala UI","Noto Sans Tamil","Noto Sans Devanagari",sans-serif;color:#244251;margin:40px auto;max-width:780px;padding:30px}header{border-bottom:3px solid #17876e;padding-bottom:20px}h1{font-size:24px;color:#2177ac}.body{white-space:pre-wrap;padding:30px 0}.ref{color:#718895;font-size:12px}button{padding:10px 24px;background:#17876e;color:white;border:0;border-radius:8px}@media print{button{display:none}body{margin:0;max-width:none;padding:0}}</style></head><body><header>'+brandMark+'<h1>'+escape(p.template_name)+'</h1><div class="ref">'+escape(w.scope)+' · '+escape(p.employee_code)+' · Reference '+record.id+'</div></header><div class="body">'+escape(p.content)+'</div><button onclick="window.print()">Print / save PDF</button></body></html>');});
 app.post('/api/workflow/documents',async(req,res)=>{
  const w=await context(req);await w.permit('hr','policies','create');const extension=String(req.body.name||'').toLowerCase().endsWith('.pdf')?'pdf':String(req.body.name||'').toLowerCase().endsWith('.docx')?'docx':null;
  const content=Buffer.from(String(req.body.content||''),'base64');if(!extension||content.length<8||content.length>5*1024*1024||(extension==='pdf'&&!content.subarray(0,5).equals(Buffer.from('%PDF-')))||(extension==='docx'&&content.readUInt32LE(0)!==0x04034b50))problem(422,'Upload a PDF or DOCX up to 5 MB.');
  const directory=new URL('../var/documents/'+w.scope+'/',import.meta.url);await fs.mkdir(directory,{recursive:true});const name=randomUUID()+'.'+extension;await fs.writeFile(new URL(name,directory),content,{flag:'wx'});res.json({path:'documents/'+w.scope+'/'+name});
 });
 app.get('/api/workflow/records/:id/document',async(req,res)=>{const w=await context(req),record=await w.record(req.params.id);await w.permit(record.area,w.grantModule(record.module));const path=JSON.parse(record.payload).document_path||record.document_path;if(!path||path.includes('..')||path.includes('\\'))problem(404,'Document unavailable in this local copy.');let url;if(path.startsWith('documents/'+w.scope+'/'))url=new URL('../var/'+path,import.meta.url);else if(path.startsWith('policies/'+w.scope+'/'))url=legacyPrivateFile(path);else problem(404,'Document unavailable.');try{await fs.access(url);}catch{problem(404,'The original document file is not available in this local copy.');}const {fileURLToPath}=await import('node:url');res.download(fileURLToPath(url));});
 return {modules,special};
}
