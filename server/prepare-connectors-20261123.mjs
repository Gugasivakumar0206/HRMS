import fs from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {read,insert,transact,stamp} from './store.mjs';
import {tokenHash} from './punch-sync.mjs';
import {pool} from './db.mjs';
const root=new URL('../',import.meta.url),privateDir=new URL('var/sync-private/',root),dest=new URL('../HRMS-Punch-Connectors-20261123/',root);
try{
 const receiver=JSON.parse(await fs.readFile(new URL('receiver.json',privateDir),'utf8')),old=JSON.parse(await fs.readFile(new URL('../ASSM-React-Collector-Local/collector.local.json',root),'utf8')),hoToken=randomBytes(32).toString('hex');receiver.ho_token_hash=tokenHash(hoToken);receiver.allowed_ips=[...new Set([...receiver.allowed_ips,'127.0.0.1','192.168.200.103','192.168.2.16','192.168.6.200'])];await fs.writeFile(new URL('receiver.json',privateDir),JSON.stringify(receiver,null,2));
 for(const folder of ['ASSM','HO'])await fs.mkdir(new URL(folder+'/',dest),{recursive:true});
 for(const name of ['Collect-ASSM.ps1','Install-ASSM-Collector.ps1','Grant-ASSM-ReadOnly.sql'])await fs.copyFile(new URL('collector/'+name,root),new URL('ASSM/'+name,dest));
 const assm={...old,receiver_url:'https://192.168.200.103:4017'};await fs.writeFile(new URL('ASSM/collector.local.json',dest),JSON.stringify(assm,null,2));await fs.writeFile(new URL('../ASSM-React-Collector-Local/collector.local.json',root),JSON.stringify(assm,null,2));
 for(const name of ['Collect-HO.py','Install-HO-Collector.ps1'])await fs.copyFile(new URL('collector/'+name,root),new URL('HO/'+name,dest));
 await fs.writeFile(new URL('HO/collector.local.json',dest),JSON.stringify({source_id:'ho-live-sqlite',receiver_url:assm.receiver_url,certificate_sha256:assm.certificate_sha256,token:hoToken,sqlite_path:'D:\\AksharaHRMS-Test\\app\\storage\\app\\private\\tenants\\akshara_ho.sqlite'},null,2));
 const actor=(await read('_registry','users')).find(u=>u.username==='local.review'&&u.role==='Developer');if(!actor)throw Error('Local configuration identity missing');
 for(const [scope,days,basis] of [['akshara_ho',24,'Confirmed days'],['adisankara',26,'Calendar days']])await transact(scope,actor,async db=>{const old=(await read(scope,'admin_masters',db)).filter(r=>r.type==='Payroll calendar'&&r.name==='2026-11').sort((a,b)=>Number(b.id)-Number(a.id))[0];if(old){const p=JSON.parse(old.details);if(p.staff_days===days&&p.non_staff_basis===basis)return;}await insert(db,scope,'admin_masters',{workspace_key:scope,type:'Payroll calendar',name:'2026-11',details:JSON.stringify({staff_days:days,non_staff_basis:basis,confirmed_by:actor.id,confirmed_at:stamp(),reason:'User confirmed: HO 24; ASSM Staff 26, workers unit operates all week; do not infer paid weekly offs.'}),created_by:actor.id,created_at:stamp()},actor,'user_confirmed_november_calendar');});
 console.log(JSON.stringify({receiver:'https://192.168.200.103:4017',assm_source:'192.168.6.200 / PrimeERP_ASSM unit 21',ho_source:'192.168.2.16 / confirmed HO tenant file',ho_days:24,assm_staff_days:26,assm_other_monthly_basis:'30 calendar days in November; daily wage = verified rate × approved payable days',credentials:'Private config files written; no token printed'}));
}finally{await pool.end();}
