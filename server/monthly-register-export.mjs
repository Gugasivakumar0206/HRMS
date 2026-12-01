import {registerFlag,registerTotals,clockTime} from '../src/attendance-register-model.js';
export function monthlyRegisterSheet(report){
 const header=['Employee code','Employee','Machine ID','Department','Designation','Category','Details',...report.dates.map(d=>d.slice(8)),...'Present,Absent,Half day,Leave,Off,OD,Pending,OT h'.split(',')],rows=[];
 for(const p of report.items){const t=registerTotals(p.cells);for(const kind of ['Status','Shift','Device IN','Device OUT','Approved IN','Approved OUT','OT h','Remarks']){
  rows.push([p.employee_code,p.name,p.machine_id,p.department,p.designation,p.category,kind,...report.dates.map(date=>{const c=p.cells[date];if(!c)return '';const timings=[c.early_in?'Early IN '+c.early_in_minutes+'m':'',c.late_in?'Late IN '+c.late_in_minutes+'m':'',c.early_out?'Early OUT '+c.early_out_minutes+'m':''].filter(Boolean).join('; ');return kind==='Status'?registerFlag(c).code:kind==='Shift'?c.shift:kind==='Device IN'?clockTime(c.raw_in):kind==='Device OUT'?clockTime(c.raw_out):kind==='Approved IN'?clockTime(c.clock_in):kind==='Approved OUT'?clockTime(c.clock_out):kind==='OT h'?c.ot_hours??'':[c.remarks,timings].filter(Boolean).join('; ');}),...kind==='Status'?[t.present,t.absent,t.half,t.leave,t.off,t.od,t.pending,t.ot]:Array(8).fill('')]);
 }}return {name:'Monthly register',header,rows};
}
