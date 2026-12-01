import {useState,useEffect,useCallback} from 'react';
export async function api(path,options={}){
 let response;try{response=await fetch('/api'+path,{...options,headers:{'Content-Type':'application/json','x-hrms-request':'1',...options.headers}});}catch(cause){if(cause.name==='AbortError')throw cause;const error=new Error('Cannot connect to HRMS. Check your connection and retry.');error.status=0;throw error;}
 let body;try{body=await response.json();}catch{const error=new Error(response.status>=500?'The service is temporarily unavailable. Please retry.':'The service returned an unexpected response. Reload and retry.');error.status=response.ok?502:response.status;throw error;}
 if(!response.ok){const error=new Error(body?.message||'Unable to complete this request.');error.status=response.status;if(response.status===401&&!['/auth/login','/auth/me','/auth/logout'].includes(path.split('?')[0])&&typeof window!=='undefined')window.dispatchEvent(new CustomEvent('hrms-session-expired'));throw error;}
 return body;
}
export function dataForPath(state,path){return state.path===path?state:{path,loading:true,data:null,error:'',errorStatus:null};}
export async function readData(path,{signal,timeoutMs=45000}={}){
 const controller=new AbortController();let timedOut=false;
 const cancel=()=>controller.abort();if(signal?.aborted)cancel();else signal?.addEventListener('abort',cancel,{once:true});
 const timer=setTimeout(()=>{timedOut=true;controller.abort();},timeoutMs);
 try{return await api(path,{signal:controller.signal});}catch(error){if(timedOut){const e=new Error('The report did not finish within 45 seconds. Retry or run the server diagnostic report. No data was changed.');e.status=408;throw e;}throw error;}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
}
export function useData(path){
 const [state,setState]=useState({path,loading:true,data:null,error:''}),[revision,setRevision]=useState(0);
 useEffect(()=>{let active=true;const controller=new AbortController();setState(s=>({...s,path,loading:true,data:s.path===path?s.data:null,error:'',errorStatus:null}));readData(path,{signal:controller.signal}).then(data=>{if(active)setState({path,data,loading:false,error:'',errorStatus:null});}).catch(e=>{if(active)setState({path,data:null,loading:false,error:e.message,errorStatus:e.status});});return()=>{active=false;controller.abort();};},[path,revision]);
 return {...dataForPath(state,path),reload:useCallback(()=>setRevision(n=>n+1),[])};
}
export const query=(workspace,params={})=>new URLSearchParams({workspace,...params}).toString();
