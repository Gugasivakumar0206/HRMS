import {problem} from './store.mjs';
export const deductionTypes=['Advance recovery','Loan instalment','PF employee','ESI employee','LWF employee','Food subsidy','PT','TDS','Canteen','Hostel','Transport','Medical','Other'];
export function deductionLines(input){
 if(input===undefined)return null;if(!Array.isArray(input)||input.length>50)problem(422,'Enter up to 50 deduction lines per employee.');
 const lines=input.map(row=>{if(!row||!deductionTypes.includes(row.type)||!Number.isFinite(Number(row.amount))||Number(row.amount)<=0||Number(row.amount)>10000000||!/^\d+(\.\d{1,2})?$/.test(String(row.amount))||!String(row.reference||'').trim()||String(row.reference).length>300)problem(422,'Each deduction needs a valid type, positive amount (two decimals) and reference/reason.');return {type:row.type,amount:Math.round(Number(row.amount)*100)/100,reference:String(row.reference).trim()};});
 return {lines,total:lines.reduce((n,row)=>n+Math.round(row.amount*100),0)/100};
}
