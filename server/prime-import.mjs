import {createHash} from 'node:crypto';
import {inService} from './workforce-tools.mjs';
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function parseCSV(text,{headerlessAssmExport=false}={}){
 if(headerlessAssmExport)text='source_database,source_table,unitcode,empcode,punchtime,attndt,inout,machip,shiftcode,shiftcode_act\r\n'+String(text).replace(/^\uFEFF/,'');
 text=String(text).replace(/^\uFEFF/,'');const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}else if(c==='"'){if(cell)throw Error('Invalid CSV quoting.');quoted=true;}else if(c===','){row.push(cell);cell='';}else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(v=>v!==''))rows.push(row);row=[];cell='';}else cell+=c;}
 if(quoted)throw Error('Unclosed CSV quotation.');if(cell||row.length){row.push(cell);rows.push(row);}if(!rows.length)throw Error('CSV is empty.');
 const headers=rows.shift().map(h=>h.trim().toLowerCase());if(new Set(headers).size!==headers.length)throw Error('Duplicate CSV headers.');
 const required=['source_database','source_table','unitcode','empcode','punchtime','attndt','inout','machip','shiftcode','shiftcode_act'];if(required.some(h=>!headers.includes(h)))throw Error('Export with column headers using ASSM-November-Punch-Export.sql.');
 return rows.map((values,i)=>{if(values.length!==headers.length)throw Error('Wrong CSV column count at row '+(i+2));return Object.fromEntries(headers.map((h,n)=>[h,values[n].trim()]));});
}
function timeOf(value){
 const m=/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})(?:\.(\d{1,3}))?$/.exec(value);if(!m)return NaN;
 const iso=m[1]+'T'+m[2]+'.'+(m[3]||'0').padEnd(3,'0')+'+05:30',time=Date.parse(iso);if(!Number.isFinite(time)||new Date(time+19800000).toISOString().slice(0,19)!==m[1]+'T'+m[2])return NaN;return time;
}
export function planPrimeImport(input,people,existing,{now=Date.now(),live=false}={}){
 const seen=new Set(existing.map(r=>r.source_event_key).filter(Boolean)),records=[],issues=[];let duplicates=0;
 const codeIndex=new Map();for(const person of people)for(const code of new Set([person.emp_code,person.machine_id].filter(Boolean).map(v=>String(v).trim()))){if(!codeIndex.has(code))codeIndex.set(code,[]);codeIndex.get(code).push(person);}
 for(const [index,source] of input.entries()){
  if(source.source_database!=='PrimeERP_ASSM'||source.source_table!=='hr_card_reader_data_21'||source.unitcode!=='21')throw Error('Unexpected database/table/unit at CSV row '+(index+2)+'. Import stopped.');
  const ms=timeOf(source.punchtime);if(!Number.isFinite(ms)||!source.empcode)throw Error('Invalid employee code or timestamp at CSV row '+(index+2)+'.');
  if(live?source.punchtime<'2026-11-01':!source.punchtime.startsWith('2026-11-'))throw Error(live?'Live ASSM punches must be on or after November 2026.':'This export is restricted to November 2026.');
  const key=digest(['PrimeERP_ASSM','hr_card_reader_data_21',source.unitcode,source.empcode,ms,source.machip,source.inout]);if(seen.has(key)){duplicates++;continue;}seen.add(key);
  const matches=(codeIndex.get(source.empcode)||[]).filter(p=>inService(p,source.punchtime.slice(0,10))),holds=[];if(matches.length!==1)holds.push('Employee ID unmatched or ambiguous');else if(!['Active','Rejoined'].includes(matches[0].status))holds.push('Employee is not active');
  if(ms>now)holds.push('Future source punch timestamp');
  const sourceAttendance=timeOf(source.attndt);if(!Number.isFinite(sourceAttendance)||Math.abs(Date.parse(source.attndt.slice(0,10))-Date.parse(source.punchtime.slice(0,10)))>86400000)holds.push('Source attendance date requires review');
  const direction=source.inout==='I'?'IN':source.inout==='O'?'OUT':'UNKNOWN';if(direction==='UNKNOWN')holds.push('Source direction requires verification');
  const record={employee_code:source.empcode,emp_id:matches.length===1?Number(matches[0].id):null,punch_time:source.punchtime,direction,device_id:source.machip,source_event_key:key,source_system:'PrimeERP_ASSM',source_unitcode:source.unitcode,source_table:source.source_table,source_inout:source.inout,source_attendance_date:source.attndt,source_shiftcode:source.shiftcode,source_shiftcode_act:source.shiftcode_act,import_hold:holds.join('; '),source_row:index+2};records.push(record);
  if(holds.length)issues.push({csv_row:index+2,employee_code:source.empcode,punch_time:source.punchtime,reason:record.import_hold});
 }
 return {summary:{source_rows:input.length,new_punches:records.length,duplicates,ready:records.filter(r=>!r.import_hold).length,held:issues.length},records,issues};
}
