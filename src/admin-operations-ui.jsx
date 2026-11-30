import React from 'react';
import {Tabs} from 'antd';
import {NativeRegister} from './workflow-ui';
import {ExpenseMasters} from './expense-masters-ui';
export function AdminOperations({workspace,modules}){const entries=[['eb','EB payments'],['travel','Travel & ticket bookings'],['milk','Pantry · Milk expenses'],['courier','Courier bills'],['expenses','Other expenses & settlements']];return <><div className="page-heading"><div><div className="eyebrow">ADMINISTRATION</div><h1>Office bills & bookings</h1><p>Record bills and bookings, route approval and retain payment references.</p></div></div><Tabs destroyOnHidden items={[{key:'masters',label:'Expense & vendor masters',children:<ExpenseMasters workspace={workspace}/>} ,...entries.filter(([key])=>modules?.[key]).map(([key,label])=>({key,label,children:<NativeRegister workspace={workspace} area="admin" slug={key}/>}))]}/></>;}
