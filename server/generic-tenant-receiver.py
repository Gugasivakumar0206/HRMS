from pathlib import Path
root=Path(__file__).resolve().parent
p=root/'ho-punch-sync.mjs';s=p.read_text(encoding='utf-8')
s=s.replace('{now=Date.now()}={}',"{now=Date.now(),scope='akshara_ho'}={}")
s=s.replace("digest(['ho-live-sqlite',machine||row.employee_code", "digest([scope==='akshara_ho'?'ho-live-sqlite':'tenant-live-'+scope,machine||row.employee_code||('source-row:'+row.source_id)")
s=s.replace("source_system:'HO live SQLite bridge'", "source_system:scope==='akshara_ho'?'HO live SQLite bridge':'Tenant SQLite bridge / '+scope")
s=s.replace("{rollback=false}={}){if(body?.source_id!=='ho-live-sqlite'", "{rollback=false,scope='akshara_ho',sourceId='ho-live-sqlite'}={}){if(body?.source_id!==sourceId")
part=s.index('export async function receiveHoBatch')
a=s[:part];b=s[part:].replace("transact('akshara_ho',",'transact(scope,').replace("read('akshara_ho',",'read(scope,').replace("['akshara_ho','raw_punches'","[scope,'raw_punches'").replace("['akshara_ho',actor.id",'[scope,actor.id').replace("body.source_id,'akshara_ho'","body.source_id,scope")
b=b.replace("await read(scope,'raw_punches',db));", "await read(scope,'raw_punches',db),{scope});")
p.write_text(a+b,encoding='utf-8')
p=root/'punch-receiver.mjs';s=p.read_text(encoding='utf-8');needle="app.post('/v1/collect/ho'"
route="app.post('/v1/collect/tenant/:scope',(req,res,next)=>{const source=config.tenant_sources?.[req.params.scope];if(!source||!validToken(String(req.get('Authorization')||'').replace(/^Bearer /,''),source.token_hash))return res.status(401).json({message:'Invalid unit collector credentials.'});next();},express.json({limit:'2mb'}),async(req,res)=>{const actor=(await read('_registry','users')).find(u=>Number(u.id)===config.actor_id&&u.status==='Active'&&u.role==='Developer');if(!actor)return res.status(503).json({message:'Import identity unavailable.'});res.json(await receiveHoBatch(req.body,actor,{scope:req.params.scope,sourceId:'tenant-live-'+req.params.scope}));});\n"
assert needle in s;s=s.replace(needle,route+needle);p.write_text(s,encoding='utf-8')
print('Scoped all-unit receiver enabled; no source rows imported')
