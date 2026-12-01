import fs from 'node:fs/promises';import path from 'node:path';import {pathToFileURL} from 'node:url';import {createRequire} from 'node:module';import {resetSuperAdmin} from './superadmin-reset-core.mjs';
let pool;
try{
 const root=path.resolve(process.argv[2]||''),app=path.join(root,'app');
 if(!process.argv[2])throw Error('Installed server root is required.');
 let input='';for await(const chunk of process.stdin){input+=chunk;if(input.length>8192)throw Error('Recovery input is too large.');}
 const payload=JSON.parse(input);input='';const password=Buffer.from(String(payload.password_b64||''),'base64').toString('utf8');delete payload.password_b64;
 process.chdir(app);const require=createRequire(path.join(app,'package.json')),bcrypt=require('bcryptjs');
 const environment=require('dotenv').config({path:path.join(app,'.env'),override:true,quiet:true});if(environment.error)throw Error('Installed application environment could not be loaded.');
 const store=await import(pathToFileURL(path.join(app,'server/store.mjs')).href),database=await import(pathToFileURL(path.join(app,'server/db.mjs')).href);pool=database.pool;
 if(database.database!=='akshara_hrms_server'||!['127.0.0.1','localhost'].includes(database.connectionOptions.host)||database.connectionOptions.port!==3317)throw Error('Expected the installed VeemBackup HRMS database on loopback port 3317. No account was changed.');
 const result=await resetSuperAdmin({...payload,password},{hash:p=>bcrypt.hash(p,12),compare:(p,h)=>bcrypt.compare(p,h),now:store.stamp,transaction:work=>store.transact('_registry',{id:0,role:'ServerAdministrator'},db=>work({users:()=>store.read('_registry','users',db),save:user=>store.write(db,'_registry','users',user,{id:user.id},'superadmin_password_recovered_by_server_administrator'),revokeSessions:async id=>{const [r]=await db.execute('DELETE FROM app_sessions WHERE user_id=?',[id]);return r.affectedRows;}}))});
 result.login_verified=false;
 try{const config=JSON.parse(await fs.readFile(path.join(root,'private/server.json'),'utf8')),port=Number(config.app_port);if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid app port');const base='http://127.0.0.1:'+port,response=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:result.username,password,portal:'admin'}),signal:AbortSignal.timeout(5000)});if(response.ok){const user=await response.json();result.login_verified=user.role==='SuperAdmin';const cookie=response.headers.get('set-cookie')?.split(';')[0];if(cookie)await fetch(base+'/api/auth/logout',{method:'POST',headers:{'Content-Type':'application/json','x-hrms-request':'1',cookie},body:'{}',signal:AbortSignal.timeout(5000)});}}catch{result.login_note='Password reset completed; verify sign-in in the HRMS browser.';}
 console.log(JSON.stringify(result));
}catch(error){console.error('SuperAdmin reset failed: '+(error.code||error.message));process.exitCode=1;}finally{if(pool)await pool.end();}
