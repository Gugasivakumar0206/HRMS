import {validDay} from './validation.mjs';
import {problem} from './store.mjs';
export const assetDefinition=['Asset purchase & register','Record purchased assets, ownership and useful-life inputs for approval.',{asset_code:'Asset code / tag',asset_name:'Asset name',asset_category:'Category',serial_number:'Serial number',vendor:'Vendor',invoice:'Invoice number',purchase_date:'Purchase date',service_date:'In-service date',amount:'Capitalised purchase cost',residual_value:'Residual value',useful_life_months:'Useful life (months)',location:'Location',department:'Department',custodian_code:'Employee custodian',warranty_date:'Warranty expiry',remarks:'Notes'},['asset_code','asset_name','asset_category','purchase_date','service_date','amount','residual_value','useful_life_months','location']];
export function validateAsset(p){
 if(!validDay(p.purchase_date)||!validDay(p.service_date)||p.service_date<p.purchase_date)problem(422,'In-service date must be on or after purchase date.');
 if(!Number.isFinite(Number(p.amount))||Number(p.amount)<=0||!Number.isFinite(Number(p.residual_value))||Number(p.residual_value)<0||Number(p.residual_value)>Number(p.amount))problem(422,'Enter positive asset cost and residual value between zero and cost.');
 if(!Number.isInteger(Number(p.useful_life_months))||Number(p.useful_life_months)<1||Number(p.useful_life_months)>1200)problem(422,'Useful life must be 1 to 1200 months.');
 if(!/^[A-Za-z0-9][A-Za-z0-9_./-]{0,79}$/.test(p.asset_code||''))problem(422,'Use a valid asset code of up to 80 characters.');
}
export function assetValue(p,asOf){
 validateAsset(p);if(!validDay(asOf))problem(422,'Choose a valid valuation date.');
 const [y,m,d]=p.service_date.split('-').map(Number),months=Number(p.useful_life_months),end=new Date(Date.UTC(y,m-1+months,1)),last=new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()+1,0)).getUTCDate();end.setUTCDate(Math.min(d,last));
 const lifeDays=(end.getTime()-Date.parse(p.service_date))/86400000,elapsed=Math.min(lifeDays,Math.max(0,(Date.parse(asOf)-Date.parse(p.service_date))/86400000)),cost=Math.round(Number(p.amount)*100),residual=Math.round(Number(p.residual_value)*100),depreciation=Math.min(cost-residual,Math.round((cost-residual)*elapsed/lifeDays));
 return {method:'Straight line · daily proration',as_of:asOf,life_end:end.toISOString().slice(0,10),elapsed_days:elapsed,life_days:lifeDays,purchase_cost:cost/100,residual_value:residual/100,accumulated_depreciation:depreciation/100,book_value:(cost-depreciation)/100};
}
