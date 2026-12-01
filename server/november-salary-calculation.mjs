import {problem} from './store.mjs';
export const sourceRounding='November source: whole earned, whole base net, OT paise';
export function sourceOvertime(row){
 const hours=Number(row.ot_hours||0),days=Number(row.working_days),gross=Number(row.gross),divisor=Number(row.ot_basis?.hours_per_day);
 if(![8,12].includes(divisor)||!Number.isFinite(hours)||hours<0||hours>744||!Number.isFinite(days)||days<1||days>31||!Number.isFinite(gross)||gross<=0||!/^\d+(\.\d{1,4})?$/.test(String(hours)))problem(422,'Invalid source OT hours, salary or divisor.');
 const numerator=BigInt(Math.round(gross*100))*BigInt(Math.round(hours*10000)),denominator=BigInt(Math.round(days*10000))*BigInt(divisor);
 return {ot_hours:hours,ot_hourly_rate:Math.round(gross/days/divisor*1000000)/1000000,ot_amount:Number((numerator*2n+denominator)/(denominator*2n))/100,ot_basis:{type:'Gross / period days / hours',hours_per_day:divisor}};
}
