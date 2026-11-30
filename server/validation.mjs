export function validDay(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const timestamp=Date.parse(value+'T00:00:00Z');
 return Number.isFinite(timestamp)&&new Date(timestamp).toISOString().slice(0,10)===value;
}
export function validMonth(value){return typeof value==='string'&&/^\d{4}-\d{2}$/.test(value)&&validDay(value+'-01');}
