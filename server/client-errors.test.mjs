import {test} from 'node:test';
import assert from 'node:assert/strict';
import {api} from '../src/client.js';
test('connection failures and non-JSON server failures have recovery messages without retrying a mutation',async()=>{
 const original=globalThis.fetch;let calls=0;
 try{
  globalThis.fetch=async()=>{calls++;throw new TypeError('fetch failed');};await assert.rejects(()=>api('/test',{method:'POST',body:'{}'}),e=>e.status===0&&/Cannot connect/.test(e.message));assert.equal(calls,1);
  globalThis.fetch=async()=>({status:503,ok:false,json:async()=>{throw Error('HTML response');}});await assert.rejects(()=>api('/test'),e=>e.status===503&&/temporarily unavailable/.test(e.message));
  globalThis.fetch=async()=>({status:200,ok:true,json:async()=>{throw Error('Bad JSON');}});await assert.rejects(()=>api('/test'),e=>e.status===502&&/unexpected response/.test(e.message));
 }finally{globalThis.fetch=original;}
});
test('session expiry notifies the shell but login errors and permission errors keep their own flow',async()=>{
 const original=globalThis.fetch,oldWindow=globalThis.window;const events=[];globalThis.window={dispatchEvent:e=>events.push(e.type)};
 try{
  globalThis.fetch=async()=>({status:401,ok:false,json:async()=>({message:'Session expired'})});await assert.rejects(()=>api('/employees?workspace=ho'),e=>e.status===401);assert.deepEqual(events,['hrms-session-expired']);
  await assert.rejects(()=>api('/auth/login',{method:'POST',body:'{}'}),e=>e.status===401);await assert.rejects(()=>api('/auth/me'),e=>e.status===401);assert.equal(events.length,1);
  globalThis.fetch=async()=>({status:403,ok:false,json:async()=>({message:'Outside your unit'})});await assert.rejects(()=>api('/employees'),e=>e.status===403&&e.message==='Outside your unit');assert.equal(events.length,1);
 }finally{globalThis.fetch=original;if(oldWindow===undefined)delete globalThis.window;else globalThis.window=oldWindow;}
});
