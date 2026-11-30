import https from 'node:https';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const root=new URL('../var/sync-private/',import.meta.url),config=JSON.parse(await fs.readFile(new URL('receiver.json',root),'utf8')),ca=await fs.readFile(new URL('cert.pem',root)),collector=JSON.parse(await fs.readFile(new URL('../../ASSM-React-Collector-Local/collector.local.json',import.meta.url),'utf8'));
function request(path,{token,body}={}){return new Promise((resolve,reject)=>{const bytes=body?JSON.stringify(body):null,req=https.request({hostname:'127.0.0.1',port:config.port,path,method:bytes?'POST':'GET',ca,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(bytes?{'Content-Type':'application/json'}:{})}},res=>{let data='';res.on('data',chunk=>data+=chunk);res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(data)}));});req.on('error',reject);if(bytes)req.write(bytes);req.end();});}
assert.equal((await request('/health')).body.ok,true);
assert.equal((await request('/v1/collect/assm',{body:{}})).status,401);
assert.equal((await request('/v1/collect/assm',{token:'wrong',body:{}})).status,401);
assert.equal((await request('/v1/collect/assm',{token:collector.token,body:{source_id:'ho'}})).status,422);
assert.equal((await request('/api/employees')).status,404);
console.log('TLS identity, receiver health, token rejection, cross-source rejection and ingest-only isolation verified. No live contact or punch was fabricated.');
