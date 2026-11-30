import {createHash} from 'node:crypto';
import {pool,rows} from './db.mjs';

export const version=row=>createHash('sha256').update(JSON.stringify(row)).digest('hex');
export const stamp=()=>new Date().toISOString().slice(0,19).replace('T',' ');
export function problem(status,message){const error=new Error(message);error.status=status;throw error;}
export async function operationalSchema(){
 await pool.query(`CREATE TABLE IF NOT EXISTS app_rows(scope VARCHAR(80) NOT NULL,table_name VARCHAR(100) NOT NULL,row_key VARCHAR(500) NOT NULL,record_json LONGTEXT NOT NULL,PRIMARY KEY(scope,table_name,row_key)) ENGINE=InnoDB`);
 await pool.query(`CREATE TABLE IF NOT EXISTS app_locks(scope VARCHAR(80) PRIMARY KEY) ENGINE=InnoDB`);
 await pool.query(`CREATE TABLE IF NOT EXISTS app_audit(id BIGINT AUTO_INCREMENT PRIMARY KEY,scope VARCHAR(80) NOT NULL,actor_id BIGINT NOT NULL,action VARCHAR(100) NOT NULL,table_name VARCHAR(100) NOT NULL,row_key VARCHAR(500) NOT NULL,before_json LONGTEXT,after_json LONGTEXT,created_at DATETIME NOT NULL,INDEX(scope,created_at)) ENGINE=InnoDB`);
}
const sourceCache=new Map();
export async function read(scope,table,db=pool){
 const cacheKey=scope+'/'+table;
 if(!sourceCache.has(cacheKey)){const [original]=await db.execute('SELECT row_key,record_json FROM source_rows WHERE scope=? AND table_name=? ORDER BY source_order',[scope,table]);sourceCache.set(cacheKey,original.map(r=>[r.row_key,JSON.parse(r.record_json)]));}
 const [edits]=await db.execute('SELECT row_key,record_json FROM app_rows WHERE scope=? AND table_name=?',[scope,table]);
 const merged=new Map(sourceCache.get(cacheKey));
 for(const edit of edits)merged.set(edit.row_key,JSON.parse(edit.record_json));
 return [...merged.values()];
}
export async function write(db,scope,table,row,actor,action){
 const key=JSON.stringify([row.id]),old=(await read(scope,table,db)).find(r=>Number(r.id)===Number(row.id))||null;
 await db.execute('INSERT INTO app_rows(scope,table_name,row_key,record_json) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE record_json=VALUES(record_json)',[scope,table,key,JSON.stringify(row)]);
 await db.execute('INSERT INTO app_audit(scope,actor_id,action,table_name,row_key,before_json,after_json,created_at) VALUES(?,?,?,?,?,?,?,?)',[scope,actor.id,action,table,key,old?JSON.stringify(old):null,JSON.stringify(row),stamp()]);
 return row;
}
export async function insert(db,scope,table,values,actor,action='created'){
 const id=(await read(scope,table,db)).reduce((max,row)=>Math.max(max,Number(row.id)||0),0)+1;
 return write(db,scope,table,{id,...values},actor,action);
}
export async function transact(scope,actor,work,{rollback=false}={}){
 const db=await pool.getConnection();
 try{
  await db.beginTransaction();
  await db.execute('INSERT IGNORE INTO app_locks(scope) VALUES(?)',[scope]);
  await db.execute('SELECT scope FROM app_locks WHERE scope=? FOR UPDATE',[scope]);
  const result=await work(db);
  if(rollback)await db.rollback();else await db.commit();
  return result;
 }catch(error){await db.rollback();throw error;}finally{db.release();}
}
