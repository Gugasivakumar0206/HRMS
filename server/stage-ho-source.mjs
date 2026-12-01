// Run from the installed app folder after authenticating with the companion PowerShell helper.
import fs from 'node:fs/promises';import {read,transact} from './store.mjs';import {Workflows} from './workflows.mjs';import {stageHOSource} from './ho-confirmed-source.mjs';import {pool} from './db.mjs';
try{
 const actorId=Number(process.argv[2]),filename=process.argv[3];if(!Number.isSafeInteger(actorId)||actorId<1||!filename)throw Error('Provide authenticated HR/Admin actor ID and source package path.');
 const actor=(await read('_registry','users')).find(u=>Number(u.id)===actorId&&u.status==='Active'&&['Developer','SuperAdmin','CompanyAdmin'].includes(u.role));if(!actor)throw Error('Active HR/Admin identity required.');
 const input=JSON.parse(await fs.readFile(filename,'utf8'));
 console.log(JSON.stringify(await transact('akshara_ho',actor,db=>stageHOSource(new Workflows('akshara_ho',actor,db),input))));
 console.log('Source update staged for independent SuperAdmin approval. Master data/payroll has not been posted.');
}finally{await pool.end();}
