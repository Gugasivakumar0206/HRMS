export const clockTime=value=>!value?'':String(value).length>10?String(value).slice(11,16):String(value).slice(0,5);
const codes={Present:'P',Late:'P',Absent:'A','Half Day':'HD',OD:'OD',OnDuty:'OD',Duty:'OD','Week Off':'WO','Weekly Off':'WO',Holiday:'HOL','Comp-off':'CO',CL:'CL',SL:'SL',EL:'EL',LOP:'LOP'};
export function registerFlag(cell){
 if(!cell)return {code:'',label:'Future date',tone:'future'};
 if(cell.final_count===1)return {code:codes[cell.status]||cell.status,label:'Approved: '+cell.status,tone:cell.status==='Absent'?'absent':'approved'};
 if(cell.final_count>1)return {code:'REV',label:'Conflicting final attendance',tone:'review'};
 if(cell.status==='Outside service')return {code:'OS',label:'Outside service',tone:'muted'};
 if(cell.status==='Profile verification')return {code:'PV',label:'Profile verification pending',tone:'review'};
 if(cell.held_count)return {code:'HLD',label:'Source review hold',tone:'review'};
 if(cell.no_punch)return {code:'NP',label:'No mapped punch; attendance pending',tone:'pending'};
 if(cell.direction_review)return {code:'DIR',label:'Direction review pending',tone:'review'};
 if(cell.complete_pair)return {code:'PAIR',label:'Complete punch pair; approval pending',tone:'pair'};
 if(cell.single_punch)return {code:'SP',label:'Single punch; review pending',tone:'review'};
 if(cell.missing_punch)return {code:'MP',label:'Missing IN or OUT',tone:'review'};
 return {code:'REV',label:'Attendance review pending',tone:'review'};
}
export function registerTotals(cells){
 const total={present:0,absent:0,half:0,leave:0,off:0,od:0,pending:0,ot:0};
 for(const c of Object.values(cells||{})){
  if(c.final_count!==1){if(!['Outside service','Profile verification'].includes(c.status))total.pending++;continue;}
  if(['Present','Late'].includes(c.status))total.present++;
  else if(c.status==='Absent')total.absent++;
  else if(c.status==='Half Day')total.half++;
  else if(['OD','OnDuty','Duty'].includes(c.status))total.od++;
  else if(['Week Off','Weekly Off','Holiday'].includes(c.status))total.off++;
  else if(['CL','SL','EL','LOP','Comp-off'].includes(c.status))total.leave++;
  if(Number.isFinite(Number(c.ot_hours)))total.ot+=Number(c.ot_hours);
 }
 total.ot=Math.round(total.ot*100)/100;return total;
}
