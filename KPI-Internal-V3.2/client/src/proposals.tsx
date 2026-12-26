import React from 'react';
import {CheckCircle2,Clock3,XCircle,FileSignature} from 'lucide-react';
import {Row} from './api';
import {Card,Empty} from './ui';
export function ProposalStatus({status}:{status:string}){return <span className={'proposal-status '+status.toLowerCase()}>{status==='APPROVED'?<CheckCircle2 size={14}/>:status==='REJECTED'?<XCircle size={14}/>:<Clock3 size={14}/>} {status==='APPROVED'?'Đã duyệt':status==='REJECTED'?'Từ chối':'Chờ duyệt (cũ)'}</span>}
export function PersonalProposals({rows}:{rows:Row[];evalId?:string;editable?:boolean;onCreated?:(p:Row)=>void}){return <Card title="Lịch sử đề xuất nhiệm vụ"><p className="muted proposal-help">Dữ liệu lịch sử từ phiên bản cũ, chỉ đọc.</p>{rows.length?<div className="personal-proposal-list">{rows.map(p=><div className="person-proposal" key={p.id}><div className="mini-icon amber"><FileSignature size={19}/></div><div className="proposal-main"><b>{p.name}</b><small>{p.productLabel} · SL đề xuất: {p.quantity}{p.approvedQuantity?' · SL duyệt: '+p.approvedQuantity:''}</small>{p.reviewNote&&<p>{p.reviewNote}</p>}</div><ProposalStatus status={p.status}/></div>)}</div>:<Empty title="Không có đề xuất cũ"/>}</Card>}
