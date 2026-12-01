export function payrollDraftRows(record){return Object.fromEntries((record.payload.rows||[]).map(r=>[r.employee_id,{...r,gross:r.monthly_gross??r.gross,extra:r.other_extra??r.extra??0}]));}
