import fs from 'node:fs/promises';
import {randomBytes,X509Certificate} from 'node:crypto';
import {pool} from './db.mjs';
import {read} from './store.mjs';
import {tokenHash,syncSchema} from './punch-sync.mjs';
try{
 const [local,assm]=process.argv.slice(2);if(![local,assm].every(v=>/^\d{1,3}(\.\d{1,3}){3}$/.test(v||'')))throw Error('Expected local and ASSM IPv4 addresses.');
 const directory=new URL('../var/sync-private/',import.meta.url),target=new URL('../../ASSM-React-Collector-Local/',import.meta.url);await fs.mkdir(target,{recursive:true});
 const cert=new X509Certificate(await fs.readFile(new URL('cert.pem',directory))),pin=cert.fingerprint256.replaceAll(':','');
 const configFile=new URL('collector.local.json',target),receiverFile=new URL('receiver.json',directory);let config;
 try{config=JSON.parse(await fs.readFile(configFile,'utf8'));const receiver=JSON.parse(await fs.readFile(receiverFile,'utf8'));if(receiver.assm_token_hash!==tokenHash(config.token))throw Error('Existing receiver/collector secrets differ. Review before rotation.');}catch(e){if(e.code!=='ENOENT')throw e;config={source_id:'assm-prime-21',receiver_url:'https://'+local+':4017',certificate_sha256:pin,token:randomBytes(32).toString('hex'),sql_server:'(local)',sql_database:'PrimeERP_ASSM',sql_credential_file:null};}
 const actor=(await read('_registry','users')).find(u=>u.username==='local.review'&&u.role==='Developer'&&u.status==='Active');if(!actor)throw Error('Local import service identity is unavailable.');
 await fs.writeFile(receiverFile,JSON.stringify({host:'0.0.0.0',port:4017,allowed_ips:['127.0.0.1',local,assm],assm_token_hash:tokenHash(config.token),actor_id:actor.id},null,2));
 config.receiver_url='https://'+local+':4017';config.certificate_sha256=pin;await fs.writeFile(configFile,JSON.stringify(config,null,2));
 for(const name of ['Collect-ASSM.ps1','Install-ASSM-Collector.ps1','Grant-ASSM-ReadOnly.sql','README.md'])await fs.copyFile(new URL('../collector/'+name,import.meta.url),new URL(name,target));
 await fs.writeFile(new URL('.gitignore',target),'collector.local.json\nstate/\noutbox/\n*.xml\n');await syncSchema();console.log('Collector prepared in outputs/ASSM-React-Collector-Local. Private token was not printed. Receiver port: 4017.');
}finally{await pool.end();}
