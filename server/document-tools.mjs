import {problem} from './store.mjs';
export function renderTemplate(content,context,custom={},allowed=[]){
 const required=[...new Set([...String(content).matchAll(/\{\{\s*([a-zA-Z_][\w.]*)\s*\}\}/g)].map(m=>m[1]))],values={},missing=[];
 for(const key of required){if(key.startsWith('custom.')){if(!/^custom\.[a-z][a-z0-9_]{0,60}$/.test(key))problem(422,'Invalid custom template field.');values[key]=custom[key.slice(7)];}else{if(!allowed.includes(key))problem(422,'Unsupported template field '+key+'.');values[key]=context[key];}if(values[key]===undefined||values[key]===null||String(values[key]).trim()==='')missing.push(key);if(typeof values[key]==='object'||String(values[key]??'').length>4000)problem(422,'Invalid value for '+key+'.');}
 if(missing.length)problem(422,'Complete these template fields first: '+missing.join(', '));
 const result=String(content).replace(/\{\{\s*([a-zA-Z_][\w.]*)\s*\}\}/g,(_,key)=>String(values[key]));if(result.includes('{{')||result.includes('}}'))problem(422,'Check the template placeholder syntax.');if(!result.trim())problem(422,'The template has no content.');return {content:result,fields:values};
}
export const csvCell=value=>'"'+String(value??'').replace(/^[=+@\t\r-]/,"'$&").replaceAll('"','""')+'"';
export const csvText=(header,rows)=>'\ufeff'+[header,...rows].map(row=>row.map(csvCell).join(',')).join('\r\n');
