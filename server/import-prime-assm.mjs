import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pool} from './db.mjs';
import {read,transact,operationalSchema} from './store.mjs';
import {parseCSV,planPrimeImport} from './prime-import.mjs';
import {commitPrimePlan} from './prime-import-storage.mjs';
try{
 const args=process.argv.slice(2),file=args[args.indexOf('--file')+1];if(!args.includes('--file')||!file||file.startsWith('--'))throw Error('Usage: node server/import-prime-assm.mjs --file <CSV> [--apply --confirmed-source]');
 const bytes=await fs.readFile(file),text=bytes[0]===255&&bytes[1]===254?bytes.subarray(2).toString('utf16le'):bytes.toString('utf8'),input=parseCSV(text,{headerlessAssmExport:args.includes('--headerless-assm-export')}),sha256=createHash('sha256').update(bytes).digest('hex');
 const apply=args.includes('--apply');if(apply&&!args.includes('--confirmed-source'))throw Error('Confirm ASSM unit 21 and I=IN/O=OUT semantics before using --apply --confirmed-source.');
 await operationalSchema();const actor=(await read('_registry','users')).find(u=>u.username==='local.review'&&u.status==='Active'&&u.role==='Developer');if(!actor)throw Error('Local import review account is unavailable.');
 await transact('adisankara',actor,async db=>{
  const existing=await read('adisankara','raw_punches',db),plan=planPrimeImport(input,await read('adisankara','employees',db),existing);
  await fs.writeFile(new URL('../var/ASSM-Prime-Import-Preview.json',import.meta.url),JSON.stringify({file_sha256:sha256,...plan.summary,issues:plan.issues},null,2));
  if(apply)await commitPrimePlan(db,actor,existing,plan,sha256);
  console.log(JSON.stringify({mode:apply?'Applied':'Preview only',...plan.summary,report:'var/ASSM-Prime-Import-Preview.json'}));
 },{rollback:!apply});
}catch(e){console.error(e.message);process.exitCode=1;}finally{await pool.end();}
