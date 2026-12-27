import React from 'react';
import {ShieldCheck,ClipboardCheck,BadgeCheck} from 'lucide-react';
import {Row,fmt} from './api';
import './list-scores.css';

export function ApprovedMark({e}:{e:Row}){
 const pending=e.state==='UNIT_REVIEWED';
 if(!pending&&e.state!=='LOCKED')return null;
 const mark=pending||Number(e.approvalLevels)===1?e.scores?.level1:
  Number(e.approvalLevels)===2?e.scores?.level2:e.scores?.level2??e.scores?.level1;
 if(mark==null)return null;
 return <div className={'ls-approved'+(pending?' ls-pending':'')}>
  <ShieldCheck size={17}/>{pending?'Điểm duyệt cấp 1':'Điểm đã duyệt'}<strong>{fmt(mark)} đ</strong>
 </div>
}

export const scoreColumns=[
 {key:'self',label:'Tự chấm',Icon:ClipboardCheck},
 {key:'level1',label:'Duyệt cấp 1',Icon:ShieldCheck},
 {key:'level2',label:'Duyệt cấp 2',Icon:BadgeCheck}
];
export function ScoreCells({e,columns}:{e:Row;columns:typeof scoreColumns}){
 return <>{columns.map(({key,label,Icon})=>{
  const score=e.scores?.[key];
  return <td key={key} className="ls-cell" data-label={label}>
    {score==null?<span aria-label="Chưa có điểm">—</span>:<span className={'ls-mark ls-'+key}><Icon size={15}/>{fmt(score)}</span>}
  </td>
 })}</>
}
