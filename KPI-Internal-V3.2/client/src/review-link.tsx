import React from 'react';
import {Link} from 'react-router-dom';
import {ShieldCheck} from 'lucide-react';
import {Row} from './api';
import {useResource} from './ui';

export function ReviewLink(){
 const {data,error}=useResource<Row[]>('/reviews');
 const count=data?.filter(e=>e.period?.state==='OPEN').length;
 return <Link className="btn primary" to="/reviews"><ShieldCheck size={17}/> Duyệt KPI{!error&&count!==undefined?' ('+count+')':''}</Link>;
}
