import fs from 'node:fs/promises';
import {randomUUID,createHash} from 'node:crypto';
import {problem,insert,write,stamp} from './store.mjs';
export function verifyFile(name,base64){
 if(typeof name!=='string'||name.length>180||/[\\/\x00-\x1f]/.test(name)||typeof base64!=='string'||!base64.length||base64.length>7*1024*1024||!/^[A-Za-z0-9+/]*={0,2}$/.test(base64))problem(422,'Choose a valid PDF, JPG or PNG file up to 5 MB.');
 const bytes=Buffer.from(base64,'base64');if(bytes.length<8||bytes.length>5*1024*1024)problem(422,'File must be between 8 bytes and 5 MB.');
 const ext=name.split('.').at(-1).toLowerCase(),valid=ext==='pdf'?bytes.subarray(0,5).equals(Buffer.from('%PDF-')):['jpg','jpeg'].includes(ext)?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:ext==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):false;if(!valid)problem(422,'The document type and file content must match PDF, JPG or PNG.');
 return {bytes,extension:ext,sha256:createHash('sha256').update(bytes).digest('hex')};
}
export async function saveUpload(w,input,employeeId,purpose){
 const verified=verifyFile(input.name,input.content),directory=new URL('../var/private-uploads/'+w.scope+'/',import.meta.url),filename=randomUUID()+'.'+verified.extension;await fs.mkdir(directory,{recursive:true});const file=new URL(filename,directory);await fs.writeFile(file,verified.bytes,{flag:'wx'});
 try{return await insert(w.db,w.scope,'private_uploads',{name:input.name,storage_file:filename,size:verified.bytes.length,sha256:verified.sha256,uploaded_by:Number(w.actor.id),employee_id:employeeId?Number(employeeId):null,purpose,status:'Uploaded',created_at:stamp()},w.actor,'private_document_uploaded');}catch(e){await fs.unlink(file).catch(()=>{});throw e;}
}
export async function validateUploads(w,ids,employeeId,purpose){
 if(!Array.isArray(ids)||!ids.length||ids.length>10||ids.some(id=>!Number.isInteger(Number(id))||Number(id)<1)||new Set(ids.map(Number)).size!==ids.length)problem(422,'Select 1 to 10 uploaded documents.');
 const all=await w.all('private_uploads');for(const id of ids){const row=all.find(r=>Number(r.id)===Number(id));if(!row||row.purpose!==purpose||row.status!=='Uploaded'||Number(row.uploaded_by)!==Number(w.actor.id)||Number(row.employee_id||0)!==Number(employeeId||0))problem(403,'Document upload is outside this request or already approved.');}return ids.map(Number);
}
export async function approveUploads(w,ids,employeeId,recordId){
 const uploads=await w.all('private_uploads');for(const id of ids){const upload=uploads.find(r=>Number(r.id)===Number(id));if(!upload||upload.status!=='Uploaded')problem(409,'A document changed or is already approved. Resubmit the request.');await write(w.db,w.scope,'private_uploads',{...upload,status:'Approved',employee_id:employeeId?Number(employeeId):null,approved_request_id:Number(recordId),approved_by:Number(w.actor.id),approved_at:stamp()},w.actor,'document_approved');}
}
export const publicUpload=row=>({id:row.id,name:row.name,size:row.size,status:row.status,created_at:row.created_at,approved_at:row.approved_at});
