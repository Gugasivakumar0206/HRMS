import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pool} from './db.mjs';
const manifest=JSON.parse(await fs.readFile(new URL('../migration/manifest.json',import.meta.url),'utf8'));
let total=0;
for(const source of manifest){
 for(const table of source.tables){
  const [rows]=await pool.execute('SELECT row_key,record_json,record_hash FROM source_rows WHERE scope=? AND table_name=? ORDER BY source_order',[source.scope,table.name]);
  if(rows.length!==table.count)throw new Error('Count changed in '+source.scope+'/'+table.name);
  const hash=createHash('sha256');
  for(const row of rows){const actual=createHash('sha256').update(row.record_json).digest('hex');if(actual!==row.record_hash)throw new Error('Original value changed in '+source.scope+'/'+table.name);hash.update(row.row_key+'|'+actual+'\n');}
  if(hash.digest('hex')!==table.sha256)throw new Error('Original table changed in '+source.scope+'/'+table.name);
  total+=rows.length;
 }
 console.log(source.scope+': original values verified');
}
const [[operational]]=await pool.query('SELECT COUNT(*) AS overlays FROM app_rows');
const report={verified_at:new Date().toISOString(),source_records:total,all_source_values_unchanged:true,operational_rows:Number(operational.overlays)};
await fs.writeFile(new URL('../migration/source-preservation.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify(report));await pool.end();
