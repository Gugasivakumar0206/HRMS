import https from 'node:https';
import fs from 'node:fs/promises';
import express from 'express';
import {read} from './store.mjs';
import {syncSchema,validToken,receiveBatch} from './punch-sync.mjs';
import {receiveHoBatch} from './ho-punch-sync.mjs';
const directory=new URL('../var/sync-private/',import.meta.url),config=JSON.parse((await fs.readFile(new URL('receiver.json',directory),'utf8')).replace(/^\uFEFF/,''));
await syncSchema();const app=express();app.disable('x-powered-by');
app.use((req,res,next)=>{const address=req.socket.remoteAddress?.replace(/^::ffff:/,'');if(!config.allowed_ips.includes(address))return res.status(403).json({message:'Collector host is not allowed.'});next();});
app.get('/health',(req,res)=>res.json({service:'akshara-punch-receiver',ok:true}));
app.post('/v1/collect/tenant/:scope',(req,res,next)=>{const source=config.tenant_sources?.[req.params.scope];if(!source||!validToken(String(req.get('Authorization')||'').replace(/^Bearer /,''),source.token_hash))return res.status(401).json({message:'Invalid unit collector credentials.'});next();},express.json({limit:'2mb'}),async(req,res)=>{const actor=(await read('_registry','users')).find(u=>Number(u.id)===config.actor_id&&u.status==='Active'&&u.role==='Developer');if(!actor)return res.status(503).json({message:'Import identity unavailable.'});res.json(await receiveHoBatch(req.body,actor,{scope:req.params.scope,sourceId:'tenant-live-'+req.params.scope}));});
app.post('/v1/collect/ho',(req,res,next)=>{if(!validToken(String(req.get('Authorization')||'').replace(/^Bearer /,''),config.ho_token_hash))return res.status(401).json({message:'Invalid HO collector credentials.'});next();},express.json({limit:'2mb'}),async(req,res)=>{const actor=(await read('_registry','users')).find(u=>Number(u.id)===config.actor_id&&u.status==='Active'&&u.role==='Developer');if(!actor)return res.status(503).json({message:'Import service identity unavailable.'});res.json(await receiveHoBatch(req.body,actor));});
app.post('/v1/collect/assm',(req,res,next)=>{if(!validToken(String(req.get('Authorization')||'').replace(/^Bearer /,''),config.assm_token_hash))return res.status(401).json({message:'Invalid collector credentials.'});next();},express.json({limit:'2mb'}),async(req,res)=>{
 const actor=(await read('_registry','users')).find(u=>Number(u.id)===config.actor_id&&u.status==='Active'&&u.role==='Developer');if(!actor)return res.status(503).json({message:'Import service identity is unavailable.'});
 res.json(await receiveBatch(req.body,actor));
});
app.use((req,res)=>res.status(404).json({message:'Collector endpoint not found.'}));
app.use((error,req,res,next)=>{console.error(error.status?'Collector request rejected':error.code||error.name);res.status(error.status||500).json({message:error.status?error.message:'Receiver failed; retain the batch and retry.'});});
https.createServer({key:await fs.readFile(new URL('key.pem',directory)),cert:await fs.readFile(new URL('cert.pem',directory)),minVersion:'TLSv1.2'},app).listen(config.port,config.host,()=>console.log('Dedicated TLS punch receiver ready on port '+config.port));
