import {problem} from './store.mjs';
export function overtimePay(row={}){
 const has=value=>value!==undefined&&value!==null&&value!=='';
 if(!has(row.ot_hours)&&!has(row.ot_hourly_rate))return {ot_hours:0,ot_hourly_rate:0,ot_amount:0};
 if(!has(row.ot_hours)||!has(row.ot_hourly_rate))problem(422,'Enter both OT hours and hourly rate (0 hours if none).');
 const hours=Number(row.ot_hours),rate=Number(row.ot_hourly_rate);
 if(!Number.isFinite(hours)||!Number.isFinite(rate)||hours<0||hours>744||rate<0||rate>100000||hours>0&&rate===0||!/^\d+(\.\d{1,4})?$/.test(String(hours))||!/^\d+(\.\d{1,2})?$/.test(String(rate)))problem(422,'Verify OT hours (up to 744) and hourly rate (up to two decimals).');
 const numerator=BigInt(Math.round(hours*10000))*BigInt(Math.round(rate*100));
 const amount=Number((numerator+5000n)/10000n)/100;
 return {ot_hours:hours,ot_hourly_rate:rate,ot_amount:amount};
}
