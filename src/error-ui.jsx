import React from 'react';
import {Button,Space} from 'antd';
import {DisconnectOutlined,LockOutlined,WarningOutlined,SearchOutlined,ReloadOutlined} from '@ant-design/icons';
export const errorCopy=status=>status===401?{title:'Your session has expired',message:'Sign in again to continue. Unsaved changes have not been submitted.',Icon:LockOutlined}:status===403?{title:'This page needs permission',message:'Your account does not have access to this unit or activity. Ask your administrator to review your access.',Icon:LockOutlined}:status===404?{title:'We could not find this page',message:'The page or record may have moved. Return to your workspace to continue.',Icon:SearchOutlined}:status===0?{title:'Connection unavailable',message:'We could not reach HRMS. Check your network or local service, then retry.',Icon:DisconnectOutlined}:{title:'We could not load this screen',message:'The service could not complete this request. Please retry in a moment.',Icon:WarningOutlined};
export function ErrorState({status=500,message,onRetry,onBack,compact=false}){const copy=errorCopy(status),Icon=copy.Icon;return <section className={'app-error-state '+(compact?'compact':'')} role="alert"><div className="error-symbol"><Icon/></div><div><span className="eyebrow">AKSHARA HRMS</span><h2>{copy.title}</h2><p>{message||copy.message}</p><Space wrap>{onRetry&&<Button type="primary" icon={<ReloadOutlined/>} onClick={onRetry}>Try again</Button>}{onBack&&<Button onClick={onBack}>Back to workspace</Button>}</Space></div></section>;}
export class AppErrorBoundary extends React.Component{
 constructor(props){super(props);this.state={failed:false};}
 static getDerivedStateFromError(){return {failed:true};}
 componentDidCatch(error){console.error('HRMS render failure:',error.name);}
 render(){return this.state.failed?<div className="error-page"><img src="/akshara-logo.png" alt="Akshara"/><ErrorState status={500} message="This screen could not be displayed. Reload to recover; a failed action has not been confirmed as saved." onRetry={()=>window.location.reload()} onBack={()=>window.location.assign('/')}/></div>:this.props.children;}
}
