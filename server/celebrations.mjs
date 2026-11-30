import {day} from './rules.mjs';
import {validDay} from './validation.mjs';
import {csvText} from './document-tools.mjs';
import {problem} from './store.mjs';
const kinds={birthday:['Birthday','dob'],wedding:['Wedding anniversary','wedding_date'],work:['Work anniversary','doj']};
export function celebrations(people,{asOf=day(),days=30,kind='',q=''}={}){
 if(!validDay(asOf)||!Number.isInteger(days)||days<0||days>366||kind&&!kinds[kind])problem(422,'Choose a valid reminder period (0–366 days) and event type.');
 const active=people.filter(p=>['Active','Rejoined'].includes(p.status)&&(!p.doj||String(p.doj).slice(0,10)<=asOf)),items=[],missing=[];
 for(const p of active){const identity={employee_id:p.id,code:p.emp_code,name:p.full_name,category:p.category||'',designation:p.designation||''};
  const gaps={...identity,dob:'',wedding_date:'',doj:''};let hasGap=false;
  for(const [key,[label,field]] of Object.entries(kinds)){
   const source=String(p[field]||'').slice(0,10);if(!validDay(source)||source>asOf){gaps[field]='';hasGap=true;continue;}gaps[field]=source;
   if(kind&&key!==kind)continue;
   let year=Number(asOf.slice(0,4)),event;
   for(let attempt=0;attempt<2;attempt++,year++){
    const normal=year+source.slice(4),leapAdjusted=!validDay(normal);event=leapAdjusted?year+'-02-28':normal;
    const years=year-Number(source.slice(0,4));if(event<asOf||years<1)continue;
    const away=Math.round((Date.parse(event+'T00:00:00Z')-Date.parse(asOf+'T00:00:00Z'))/86400000);
    if(away<=days)items.push({...identity,kind:key,label,date:event,days_away:away,completed_years:years,leap_adjusted:leapAdjusted});break;
   }
  }
  if(hasGap)missing.push(gaps);
 }
 const matches=p=>!q||[p.name,p.code,p.category,p.designation].some(v=>String(v||'').toLowerCase().includes(q.toLowerCase()));
 return {as_of:asOf,days,items:items.filter(matches).sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name)),missing:missing.filter(matches),summary:{active_employees:active.length,upcoming:items.length,missing_dates:missing.length},note:'In-app reminders use approved profile dates. Blank wedding dates can mean not applicable; HR must confirm. February 29 events appear on February 28 in non-leap years. Work anniversaries use this service profile joining date.'};
}
export function installCelebrations(app,{context}){
 async function report(req){const w=await context(req);await w.permit('hr','onboarding');return {w,result:celebrations(await w.all('employees'),{days:Number(req.query.days??30),kind:String(req.query.kind||''),q:String(req.query.q||'')})};}
 app.get('/api/celebrations',async(req,res)=>res.json((await report(req)).result));
 app.get('/api/celebrations/export',async(req,res)=>{const {w,result:r}=await report(req),collection=req.query.collection==='1';res.attachment(w.scope+(collection?'-anniversary-date-collection.csv':'-upcoming-reminders.csv')).type('text/csv').send(collection?csvText(['Employee code','Employee name','Category','Designation','Date of birth (YYYY-MM-DD)','Wedding date (YYYY-MM-DD; leave blank if not applicable)','Joining date (YYYY-MM-DD)'],r.missing.map(p=>[p.code,p.name,p.category,p.designation,p.dob,p.wedding_date,p.doj])):csvText(['Employee code','Employee name','Category','Event','Date','Days away','Completed years'],r.items.map(p=>[p.code,p.name,p.category,p.label,p.date,p.days_away,p.completed_years])));});
}
