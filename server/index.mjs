import {alertsFor} from './punch-alerts.mjs';
import {dashboardSummary} from './dashboard-tools.mjs';
import {celebrations} from './celebrations.mjs';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import {randomBytes,createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {validDay,validMonth} from './validation.mjs';
import {pool,schema,rows} from './db.mjs';
import {read} from './store.mjs';
import {installWorkflows,Workflows} from './workflows.mjs';
import {changeOwnPassword} from './staff-access.mjs';
import {startDirectHoPoller} from './direct-ho-poller.mjs';
import {onRoll} from './workforce-tools.mjs';
import {installPublicInterviews} from './interviews.mjs';
import {syncSchema,syncState} from './punch-sync.mjs';

const app=express();
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:'15mb'}));
app.use(cookieParser());
await schema();
await syncSchema();
const cache=new Map();
async function data(scope,table){
 return read(scope,table);
}
const hash=value=>createHash('sha256').update(value).digest('hex');
const group=user=>['Developer','SuperAdmin'].includes(user.role);
const publicUser=user=>({id:user.id,name:user.name,role:user.role,workspace:user.workspace_key,must_change_password:Number(user.must_change_password||0)===1});
function fail(status,message){const e=new Error(message);e.status=status;throw e;}
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
async function scope(req){
 const key=String(req.query.workspace||req.user.workspace_key||'akshara_ho');
 const allowed=(await data('_registry','workspaces')).some(w=>w.workspace_key===key&&(group(req.user)||key===req.user.workspace_key));
 if(!allowed)fail(403,'This unit is outside your access.');
 return key;
}
async function permitted(req,key,area,module){
 if(group(req.user)||req.user.role==='CompanyAdmin')return;
 const ok=(await data('_registry','module_permissions')).some(g=>Number(g.user_id)===Number(req.user.id)&&g.workspace_key===key&&g.area===area&&(!module||g.module===module));
 if(!ok)fail(403,'This module is outside your access.');
}
async function people(key){
 const departments=new Map((await data(key,'departments')).map(d=>[d.id,d.dept_name]));
 const shifts=new Map((await data(key,'shift_timings')).map(s=>[s.id,s]));
 return (await data(key,'employees')).filter(p=>p.status!=='Archived').map(row=>{
  const p={...row,department:departments.get(row.dept_id)||'',shift:shifts.get(row.shift_id)||null};
  delete p.office_email_password;
  return p;
 });
}
function paged(items,req){
 const page=Math.max(1,Number(req.query.page)||1),size=Math.min(100,Math.max(1,Number(req.query.pageSize)||25));
 return {items:items.slice((page-1)*size,page*size),total:items.length,page,pageSize:size};
}
const assm=JSON.parse(await fs.readFile(new URL('../migration/assm-october-sources.json',import.meta.url),'utf8'));
const modules=JSON.parse(await fs.readFile(new URL('./modules.json',import.meta.url),'utf8'));
const attempts=new Map();
app.get('/api/health',async(req,res)=>{await pool.query('SELECT 1');res.json({status:'ok',database:'MySQL',build:'hrms-attendance-exports-20261201',today:today()});});
app.post('/api/auth/login',async(req,res)=>{
 const username=String(req.body.username||'').trim().toLowerCase(),password=String(req.body.password||'');
 const portal=req.body.portal;if(portal!==undefined&&!['employee','admin'].includes(portal))fail(422,'Choose a valid sign-in portal.');
 if(!username||username.length>100||!password||password.length>200)fail(422,'Enter your username and password.');
 const attemptKey=req.ip+':'+username,attempt=attempts.get(attemptKey);
 if(attempt?.until>Date.now()&&attempt.count>=5)fail(429,'Retry after one minute.');
 const matches=(await data('_registry','users')).filter(u=>[u.email,u.username,u.phone].some(v=>v&&String(v).toLowerCase()===username));
 const user=matches.length===1?matches[0]:null;
 if(!user||user.status!=='Active'||!await bcrypt.compare(password,String(user.password).replace(/^\$2y\$/,'$2b$'))){
  attempts.set(attemptKey,{count:attempt?.until>Date.now()?attempt.count+1:1,until:Date.now()+60000});
  fail(401,'The username or password is incorrect.');
 }
 if((portal==='employee'&&user.role!=='Employee')||(portal==='admin'&&user.role==='Employee'))fail(403,portal==='employee'?'Use HR & Admin sign-in for this account.':'Use the Employee portal for this account.');
 attempts.delete(attemptKey);
 const token=randomBytes(32).toString('hex');
 await pool.execute('INSERT INTO app_sessions(token_hash,user_id,expires_at) VALUES(?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 8 HOUR))',[hash(token),user.id]);
 res.cookie('akshara_session',token,{httpOnly:true,sameSite:'strict',secure:process.env.COOKIE_SECURE===undefined?process.env.NODE_ENV==='production':process.env.COOKIE_SECURE==='1',maxAge:28800000});
 res.json(publicUser(user));
});
installPublicInterviews(app);
app.use('/api',async(req,res,next)=>{
 const token=req.cookies.akshara_session;
 if(!token)return res.status(401).json({message:'Sign in to continue.'});
 const [sessions]=await pool.execute('SELECT user_id FROM app_sessions WHERE token_hash=? AND expires_at>UTC_TIMESTAMP()',[hash(token)]);
 const user=sessions[0]&&(await data('_registry','users')).find(u=>Number(u.id)===Number(sessions[0].user_id));
 if(!user||user.status!=='Active')return res.status(401).json({message:'Your session expired.'});
 req.user=user;res.set('Cache-Control','private, no-store');
 if(Number(user.must_change_password)===1&&!['/auth/me','/auth/logout','/auth/password'].includes(req.path))return res.status(403).json({message:'Set a personal password before continuing.',password_change_required:true});
 if(!['GET','HEAD'].includes(req.method)&&req.get('x-hrms-request')!=='1')return res.status(403).json({message:'Reload and retry.'});
 next();
});
app.post('/api/auth/password',async(req,res)=>res.json(await changeOwnPassword(req.user,req.body,hash(req.cookies.akshara_session))));
app.get('/api/auth/me',(req,res)=>res.json(publicUser(req.user)));
app.post('/api/auth/logout',async(req,res)=>{await pool.execute('DELETE FROM app_sessions WHERE token_hash=?',[hash(req.cookies.akshara_session)]);res.clearCookie('akshara_session').json({ok:true});});
const nativeWorkflows=await installWorkflows(app,{scope,group});
Object.assign(modules.hr,nativeWorkflows.modules.hr,nativeWorkflows.special);
Object.assign(modules.admin,nativeWorkflows.modules.admin);
app.get('/api/bootstrap',async(req,res)=>{
 const key=await scope(req),granted={hr:{},admin:{}};
 for(const area of ['hr','admin'])for(const [slug,definition] of Object.entries(modules[area])){
  try{await permitted(req,key,area,new Workflows(key,req.user).grantModule(slug));granted[area][slug]=definition;}catch(e){if(e.status!==403)throw e;}
 }
 res.json({user:publicUser(req.user),workspace:key,workspaces:(await data('_registry','workspaces')).filter(w=>group(req.user)||w.workspace_key===req.user.workspace_key),modules:granted,today:today()});
});
app.get('/api/dashboard',async(req,res)=>{
 const key=await scope(req);await permitted(req,key,'hr','onboarding');
 const day=String(req.query.day||today());if(!validDay(day))fail(422,'Choose a valid date.');
 res.json(dashboardSummary(await people(key),await data(key,'raw_punches'),await data(key,'attendance'),day));
});
app.get('/api/employees',async(req,res)=>{
 const key=await scope(req);await permitted(req,key,'hr','onboarding');
 const all=await people(key),roll=String(req.query.roll||'on-roll'),q=String(req.query.q||'').trim().toLowerCase();
 let result=all.filter(p=>roll==='total'||roll==='left'?roll==='total'||p.status==='Left':onRoll(p)).filter(p=>!q||[p.full_name,p.emp_code,p.machine_id,p.hrms_employee_code].some(v=>String(v||'').toLowerCase().includes(q)));
 if(req.query.department)result=result.filter(p=>(req.query.department==='__unassigned__'?!p.department:p.department===req.query.department));
 if(req.query.category)result=result.filter(p=>p.category===req.query.category);
 result.sort((a,b)=>String(a.department).localeCompare(String(b.department))||String(a.designation||'').localeCompare(String(b.designation||''))||a.full_name.localeCompare(b.full_name));
 const list=result.map(p=>({id:p.id,emp_code:p.emp_code,full_name:p.full_name,machine_id:p.machine_id,department:p.department,category:p.category,designation:p.designation,phone:p.phone,status:p.status,on_roll:onRoll(p)?'1':'0'}));
 res.json({...paged(list,req),counts:{total:all.length,on_roll:all.filter(onRoll).length,left:all.filter(p=>p.status==='Left').length},departments:[...new Set(all.map(p=>p.department))].filter(Boolean).sort(),categories:[...new Set(all.map(p=>p.category))].filter(Boolean).sort()});
});
app.get('/api/employees/:id',async(req,res)=>{const key=await scope(req);await permitted(req,key,'hr','onboarding');const p=(await people(key)).find(p=>Number(p.id)===Number(req.params.id));if(!p)fail(404,'Employee not found.');res.json(p);});
app.get('/api/attendance',async(req,res)=>{
 const key=await scope(req);await permitted(req,key,'hr','onboarding');
 const from=String(req.query.from||today()),to=String(req.query.to||from);
 if(!validDay(from)||!validDay(to)||to<from||(Date.parse(to)-Date.parse(from))/86400000>62)fail(422,'Choose a valid range up to 63 days.');
 const employees=new Map((await people(key)).map(p=>[p.id,p])),raw=req.query.view==='raw',q=String(req.query.q||'').toLowerCase();
 const category=String(req.query.category||'').trim().toLowerCase();
 let result=(await data(key,raw?'raw_punches':'attendance')).filter(row=>{const day=raw?String(row.punch_time).slice(0,10):row.att_date;return day>=from&&day<=to;}).map(row=>({...row,name:employees.get(row.emp_id)?.full_name||'',employee_code:employees.get(row.emp_id)?.emp_code||row.employee_code||'',machine_id:employees.get(row.emp_id)?.machine_id||row.employee_code||'',shift_name:row.shift_name||employees.get(row.emp_id)?.shift?.shift_name||''}));
 result=result.map(r=>({...r,category:employees.get(r.emp_id)?.category||''}));if(category)result=result.filter(r=>String(r.category).trim().toLowerCase()===category);
 if(req.query.status&&!raw)result=result.filter(r=>r.status===req.query.status);
 if(q)result=result.filter(r=>[r.name,r.employee_code,r.machine_id].some(v=>String(v).toLowerCase().includes(q)));
 const categories=[...new Map([...employees.values()].filter(p=>p.category).map(p=>[p.category.trim().toLowerCase(),p.category])).values()].sort(),daily=[];
 if(from===to){const final=new Map((await data(key,'attendance')).filter(a=>a.att_date===from).map(a=>[Number(a.emp_id),a])),punched=new Set((await data(key,'raw_punches')).filter(p=>String(p.punch_time).slice(0,10)===from&&!p.import_hold&&p.emp_id).map(p=>Number(p.emp_id))),grouped=new Map();for(const p of employees.values()){if(!onRoll(p)||(p.doj&&String(p.doj).slice(0,10)>from)||(category&&String(p.category).trim().toLowerCase()!==category))continue;const label=String(p.category||'Unclassified').trim(),groupKey=label.toLowerCase();if(!grouped.has(groupKey))grouped.set(groupKey,{category:label,total:0,punched:0,present:0,absent:0,half_day:0,od:0,other:0,unprocessed:0});const group=grouped.get(groupKey);group.total++;if(punched.has(Number(p.id)))group.punched++;const a=final.get(Number(p.id)),status=a?.status;group[!a?'unprocessed':status==='Present'?'present':status==='Absent'?'absent':status==='Half Day'?'half_day':status==='OD'?'od':'other']++;}daily.push(...grouped.values());}
 res.json({...paged(result.sort((a,b)=>String(b.punch_time||b.att_date).localeCompare(String(a.punch_time||a.att_date))),req),categories,daily_category_summary:daily});
});
app.get('/api/punch-status',async(req,res)=>{
 const key=await scope(req);await permitted(req,key,'hr','onboarding');const month=String(req.query.month||today().slice(0,7));if(!validMonth(month))fail(422,'Choose a valid month.');
 const punches=await data(key,'raw_punches'),selected=punches.filter(p=>String(p.punch_time).slice(0,7)===month);
 const latest=(field)=>punches.reduce((last,p)=>String(p[field]||'')>last?String(p[field]):last,'')||null;
 res.json({workspace:key,month,saved_punches:selected.length,held_punches:selected.filter(p=>p.import_hold).length,last_saved_punch:latest('punch_time'),last_received_at:latest('received_at')||latest('imported_at'),unmapped_punches:selected.filter(p=>!p.emp_id).length,final_attendance:(await data(key,'attendance')).filter(p=>String(p.att_date).slice(0,7)===month).length,collector_contacts:await syncState(key),live_connection_verified:false});
});
app.get('/api/payroll/sources',async(req,res)=>{
 const key=await scope(req);await permitted(req,key,'hr','onboarding');
 let result;
 if(key==='adisankara')result=assm.wages.map(r=>({...r,gross:r.fields.Actual,net:r.fields['Net Pay'],bank:assm.banks.find(b=>b.employee_code===r.employee_code),linked:r.employee_id!==null}));
 else{const employees=new Map((await people(key)).map(p=>[p.id,p]));result=(await data(key,'module_records')).filter(r=>['ho-period-statement','employee-source-import'].includes(r.module)).map(r=>{const p=JSON.parse(r.payload);return {...p,name:employees.get(p.employee_id)?.full_name||p.name||'',employee_code:employees.get(p.employee_id)?.emp_code||p.source_code||'',gross:p.source_gross_salary,period:p.source_period,linked:employees.has(p.employee_id)};}).filter(p=>p.gross!==undefined);}
 const q=String(req.query.q||'').toLowerCase();if(q)result=result.filter(r=>[r.name,r.employee_code].some(v=>String(v).toLowerCase().includes(q)));
 if(req.query.linked==='no')result=result.filter(r=>!r.linked);
 res.json({...paged(result,req),summary:key==='adisankara'?assm.summary:null});
});
app.get('/api/readiness',async(req,res)=>{
 const key=await scope(req);await permitted(req,key,'hr','onboarding');
 const employees=await people(key),month=String(req.query.month||today().slice(0,7));
 if(!validMonth(month))fail(422,'Choose a month.');
 const fields=[['machine_id','Punch ID'],['shift_id','Shift allocation'],['weekoff','Weekly off'],['phone','Phone'],['wage_type','Wage basis'],['basic_salary','Approved basic salary'],['account_no','Bank account'],['ifsc_code','IFSC'],['reporting_to_emp_id','Reporting person']];
 res.json({month,people:employees.length,counts:fields.map(([field,label])=>({field,label,total:employees.length,filled:employees.filter(p=>p[field]!==null&&p[field]!==undefined&&p[field]!==''&&(field!=='basic_salary'||Number(p[field])>0)).length})),rawEvents:(await data(key,'raw_punches')).filter(p=>String(p.punch_time).startsWith(month)).length,finalAttendance:(await data(key,'attendance')).filter(p=>String(p.att_date).startsWith(month)).length,source:key==='adisankara'?assm.summary:null});
});
app.get('/api/shifts',async(req,res)=>{const key=await scope(req);await permitted(req,key,'hr','onboarding');res.json(await data(key,'shift_timings'));});
app.get('/api/registers/:area/:module',async(req,res)=>{
 const key=await scope(req),{area,module}=req.params,definition=modules[area]?.[module];
 if(!definition)fail(404,'Register not found.');
 await permitted(req,key,area,module);
 res.json({...paged((await data(key,'module_records')).filter(r=>r.area===area&&r.module===module).map(r=>({...r,payload:JSON.parse(r.payload)})).reverse(),req),definition});
});
app.get('/api/notifications',async(req,res)=>{const key=await scope(req);const legacy=(await data('_registry','module_notifications')).filter(n=>Number(n.user_id)===Number(req.user.id)&&n.workspace_key===key).map(n=>({...n,id:'legacy-'+n.id})),native=(await data(key,'notifications')).filter(n=>Number(n.user_id)===Number(req.user.id)).map(n=>({...n,id:'native-'+n.id}));let reminders=[];if(req.user.role!=='Employee'){try{const w=new Workflows(key,req.user);await w.permit('hr','onboarding');reminders=celebrations(await data(key,'employees'),{days:7}).items.map(p=>({id:'celebration-'+p.employee_id+'-'+p.kind+'-'+p.date,message:p.label+': '+p.name+' ('+p.code+') on '+p.date+(p.days_away===0?' — Today':''),created_at:p.date+' 00:00:00'}));}catch(error){if(error.status!==403&&error.statusCode!==403)throw error;}}const alertWorkflow=new Workflows(key,req.user);let punchAlerts=[];if(req.user.role==='Employee'){punchAlerts=(await alertsFor(alertWorkflow)).filter(a=>Number(a.employee_id)===Number(req.user.employee_id));}else{try{await alertWorkflow.permit('hr','onboarding');punchAlerts=await alertsFor(alertWorkflow);}catch(error){if(error.status!==403)throw error;}}res.json([...punchAlerts.slice(0,20),...reminders.slice(0,20),...[...legacy,...native].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))).slice(0,50)].map(n=>({id:n.id,message:n.message,created_at:n.created_at})));});
app.get('/api/migration',async(req,res)=>{if(!group(req.user))fail(403,'Administrator access required.');const [checks]=await pool.query('SELECT scope,row_count,verified_at FROM migration_checks ORDER BY scope');res.json(checks);});
app.use('/api',(req,res)=>res.status(404).json({message:'API endpoint not found.'}));
app.get('/assets/:file',async(req,res,next)=>{
 const file=req.params.file;if(!/^[a-zA-Z0-9_.-]+\.(js|css)$/.test(file))return next();
 res.vary('Accept-Encoding');
 if(!req.acceptsEncodings('gzip'))return next();
 const compressed=fileURLToPath(new URL('../dist/assets/'+file+'.gz',import.meta.url));
 try{await fs.access(compressed);}catch{return next();}
 res.set({'Content-Encoding':'gzip','Cache-Control':'public, max-age=31536000, immutable'}).type(file.endsWith('.js')?'application/javascript':'text/css').sendFile(compressed);
});
app.use(express.static(fileURLToPath(new URL('../dist/',import.meta.url))));
app.get('/{*path}',(req,res)=>res.sendFile(fileURLToPath(new URL('../dist/index.html',import.meta.url))));
app.use((error,req,res,next)=>{if(res.headersSent)return next(error);if(!error.status)console.error(error.code||error.message);res.status(error.status||500).json({message:error.status?error.message:'Unable to complete the request. Check the local service log.'});});
const listenHost=process.env.HOST||'127.0.0.1';
app.listen(Number(process.env.PORT||4016),listenHost,()=>console.log('React HRMS ready at http://'+listenHost+':'+(process.env.PORT||4016)));

await startDirectHoPoller();
