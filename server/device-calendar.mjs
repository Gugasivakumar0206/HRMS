const stamp=r=>String(r.punch_time||'');
export function deviceCalendarIndex(raw){
 const map=new Map();for(const r of raw){if(!r.emp_id)continue;const key=Number(r.emp_id)+'/'+stamp(r).slice(0,10);if(!map.has(key))map.set(key,[]);map.get(key).push(r);}
 for(const rows of map.values())rows.sort((a,b)=>stamp(a).localeCompare(stamp(b)));
 return {cell(id,date){const rows=map.get(Number(id)+'/'+date)||[];return {device_calendar_count:rows.length,device_calendar_first:rows[0]?.punch_time||null,device_calendar_last:rows.at(-1)?.punch_time||null,device_calendar_out:rows.filter(r=>r.direction==='OUT').at(-1)?.punch_time||null,device_calendar_times:rows.map(r=>stamp(r).slice(11,19)+' '+(r.direction||'UNKNOWN')+(r.import_hold?' [review]':'')).join('; ')};}};
}
export function calendarPunches(raw,employeeId,from,to){return raw.filter(r=>Number(r.emp_id)===Number(employeeId)&&stamp(r).slice(0,10)>=from&&stamp(r).slice(0,10)<=to).sort((a,b)=>stamp(a).localeCompare(stamp(b))).map(r=>({id:r.id,time:r.punch_time,direction:r.direction||'UNKNOWN',device:r.device_serial||r.device_id||r.source_machine_ip||'',machine_id:r.machine_id||'',hold:r.import_hold||'',source_attendance_date:r.attendance_date||null,received_at:r.received_at||r.imported_at||null}));}
