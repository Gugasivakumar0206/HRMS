import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {assetValue,validateAsset} from './asset-tools.mjs';
import {pool,rows} from './db.mjs';
import {transact,operationalSchema} from './store.mjs';
import {Workflows} from './workflows.mjs';
const example={asset_code:'TEST-LAPTOP',asset_name:'Laptop',asset_category:'IT hardware',purchase_date:'2024-01-01',service_date:'2024-01-01',amount:120000,residual_value:12000,useful_life_months:12,location:'HO'};
test('depreciation handles leap-year daily proration, pre-service dates and residual floor',()=>{
 assert.equal(assetValue(example,'2023-12-01').book_value,120000);assert.equal(assetValue(example,'2024-01-01').accumulated_depreciation,0);
 const half=assetValue(example,'2024-07-02');assert.equal(half.life_days,366);assert.equal(half.elapsed_days,183);assert.equal(half.book_value,66000);
 assert.equal(assetValue(example,'2025-01-01').book_value,12000);assert.equal(assetValue(example,'2030-01-01').book_value,12000);
 assert.equal(assetValue({...example,service_date:'2024-01-31',useful_life_months:1},'2024-02-29').life_end,'2024-02-29');
 for(const changes of [{residual_value:130000},{useful_life_months:0},{useful_life_months:1.5},{amount:0},{service_date:'2023-01-01'},{asset_code:'bad code'}])assert.throws(()=>validateAsset({...example,...changes}));
});
test('asset purchase drafts, submission, final approval and unique tags retain approval controls',async()=>{
 await operationalSchema();const users=await rows('_registry','users'),creator=users.find(u=>u.role==='Developer'&&u.status==='Active'),reviewer=users.find(u=>u.role==='SuperAdmin'&&u.status==='Active');
 await transact('akshara_ho',creator,async db=>{
  const w=new Workflows('akshara_ho',creator,db),hr=new Workflows(w.scope,reviewer,db),draft=await w.saveRegister('admin','asset-register',{asset_name:'Unfinished test purchase'},{draft:true});assert.equal(draft.status,'Draft');
  await assert.rejects(()=>w.saveRegister('admin','asset-register',{...example,residual_value:130000,reviewer_id:reviewer.id}),e=>e.status===422);
  const r=await w.saveRegister('admin','asset-register',{...example,reviewer_id:reviewer.id});assert.equal(r.status,'Pending');await assert.rejects(()=>w.decide(r.id,{version:r.version,decision:'Approved',remarks:'Self approve'}),e=>e.status===403);
  await assert.rejects(()=>w.saveRegister('admin','asset-register',{...example,reviewer_id:reviewer.id}),e=>e.status===409);
  const approved=await hr.decide(r.id,{version:r.version,decision:'Approved',remarks:'Test purchase checked'});assert.equal(approved.status,'Approved');assert.equal(assetValue(approved.payload,'2025-01-01').book_value,12000);
  const support=await w.saveRegister('admin','edp-support',{requester:'Local rollback test',issue_type:'Hardware',event_date:'2030-01-01',priority:'High',description:'Test repair request',reviewer_id:reviewer.id});assert.equal((await hr.decide(support.id,{version:support.version,decision:'Approved',remarks:'Service authorized'})).status,'Approved');
 },{rollback:true});
});
after(()=>pool.end());
