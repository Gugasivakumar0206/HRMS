import {useState,useEffect,useCallback} from 'react';
export async function api(path,options={}){
 let response;try{response=await fetch('/api'+path,{...options,headers:{'Content-Type':'application/json','x-hrms-request':'1',...options.headers}});}catch(cause){if(cause.name==='AbortError')throw cause;const error=new Error('Cannot connect to HRMS. Check your connection and retry.');error.status=0;throw error;}
 let body;try{body=await response.json();}catch{const error=new Error(response.status>=500?'The service is temporarily unavailable. Please retry.':'The service returned an unexpected response. Reload and retry.');error.status=response.ok?502:response.status;throw error;}
 if(!response.ok){const error=new Error(body?.message||'Unable to complete this request.');error.status=response.status;if(response.status===401&&!['/auth/login','/auth/me','/auth/logout'].includes(path.split('?')[0])&&typeof window!=='undefined')window.dispatchEvent(new CustomEvent('hrms-session-expired'));throw error;}
 return body;
}
export function useData(path){
 const [state,setState]=useState({loading:true,data:null,error:''}),[revision,setRevision]=useState(0);
 useEffect(()=>{let active=true;setState(s=>({...s,loading:true,error:'',errorStatus:null}));api(path).then(data=>{if(active)setState({data,loading:false,error:'',errorStatus:null});}).catch(e=>{if(active)setState({data:null,loading:false,error:e.message,errorStatus:e.status});});return()=>{active=false;};},[path,revision]);
 return {...state,reload:useCallback(()=>setRevision(n=>n+1),[])};
}
export const query=(workspace,params={})=>new URLSearchParams({workspace,...params}).toString();
