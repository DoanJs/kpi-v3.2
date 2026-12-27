import React,{useState} from 'react';
import {ArrowRight,ArrowDownRight,ArrowUpRight,GitCompareArrows,MessageSquareText,RotateCcw,Send,ShieldCheck,History} from 'lucide-react';
import {Row,fmt} from './api';
import './score-history.css';

const label=(h:Row)=>h.action==='SUBMIT'?'Tự chấm':(h.action==='RETURN'?'Trả phiếu':'Duyệt')+' cấp '+h.level;
const points=(v?:number)=>v==null?'—':fmt(v)+' đ';
const stamp=(ms:number)=>new Date(Number(ms)).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
function delta(a?:number,b?:number,unit=' đ'){
 if(a==null||b==null)return null;
 const n=Number((b-a).toFixed(4));
 const Icon=n>0?ArrowUpRight:n<0?ArrowDownRight:ArrowRight;
 return <span className={'sh-delta '+(n>0?'sh-up':n<0?'sh-down':'')}><Icon size={15}/>{n>0?'+':n<0?'−':''}{fmt(Math.abs(n))}{unit}</span>
}
function value(cell:Row|null){
 return !cell?'—':<>{cell.text&&<span>{cell.text}</span>}{cell.points!=null&&<strong>{points(cell.points)}</strong>}</>
}
function status(h:Row){
 switch(h.comparison){
  case 'return':return 'Yêu cầu chỉnh sửa';
  case 'base':return 'Mốc đối chiếu';
  case 'diff':return h.changes.length?h.changes.length+' mục thay đổi':'Không thay đổi';
  default:return 'Thiếu dữ liệu so sánh';
 }
}

export function ScoreHistory({history,selfLabel,initialId}:{history:Row[];selfLabel:string;initialId:string}){
 const [previousMode,setPreviousMode]=useState(false);
 const [selected,choose]=useState<string>(initialId),[filter,setFilter]=useState('');
 const newest=[...history].reverse();
 const h=newest.find(x=>x.id===selected)??newest.find(x=>x.fromSelf?.length||x.changes?.length)??newest[0];
 if(!h)return <div className="sh-empty"><History size={25}/>Lịch sử sẽ hiển thị sau lần gửi duyệt đầu tiên.</div>;
 const earlier=newest.slice(newest.indexOf(h)+1);
 const prev=earlier.find(x=>x.action!=='RETURN'),self=earlier.find(x=>x.action==='SUBMIT');
 const switchable=!!self&&Array.isArray(h.fromSelf);
 const useSelf=switchable&&!previousMode;
 const from=useSelf?self:prev;
 const beforeLabel=from?.action==='SUBMIT'?(h.action==='SUBMIT'?'Lần gửi trước':selfLabel):from?label(from):'Trước';
 const afterLabel=h.action==='SUBMIT'?'Gửi lại':label(h);
 const rows:Row[]=(useSelf?h.fromSelf:h.changes)||[],groups=Array.from(new Set(rows.map(x=>x.group)));
 const current=h.result,prior=from?.result;
 return <section className="sh-wrap" aria-label="Đối chiếu điểm">
  <div className="sh-summary">
   <div><GitCompareArrows size={24}/><b>{h.comparison==='diff'?'Đối chiếu điểm':status(h)}</b></div>
   {from&&h.comparison==='diff'&&<><div><small>{beforeLabel} · {from.actorName}</small><strong>{points(prior?.total)}</strong></div><ArrowRight size={19}/></>}
   <div><small>{label(h)} · {h.actorName}</small><strong>{h.action==='RETURN'?stamp(h.createdAt):points(current?.total)}</strong></div>
   {h.comparison==='diff'&&delta(prior?.total,current?.total)}
  </div>
  <div className="sh-grid">
   <aside aria-label="Các lần gửi và duyệt">{newest.map(x=>{
    const Icon=x.action==='RETURN'?RotateCcw:x.action==='SUBMIT'?Send:ShieldCheck;
    return <button key={x.id} aria-pressed={x===h} onClick={()=>{choose(x.id);setFilter('');setPreviousMode(false)}}>
     <b><Icon size={16}/>{label(x)}{x.action!=='RETURN'&&<strong>{points(x.result?.total)}</strong>}</b>
     <span>{x.actorName}</span><small>{stamp(x.createdAt)}</small>
     <em className={x.changes?.length?'sh-highlight':''}>{status(x)}{x.comparison==='diff'?' so với lần trước':''}</em>
    </button>})}</aside>
   <article aria-live="polite">
    {switchable&&<div className="sh-filters sh-mode">
     <span>So sánh với</span>
     {[false,true].map(v=><button key={String(v)} aria-pressed={previousMode===v} onClick={()=>{setPreviousMode(v);setFilter('')}}>{v&&prev?label(prev):selfLabel}</button>)}
    </div>}
    <div className="sh-title"><GitCompareArrows size={18}/>{h.comparison==='diff'?rows.length+' mục thay đổi so với '+beforeLabel:status(h)}</div>
    {h.action==='APPROVE'&&current?.calculatedTotal!=null&&current.total!==current.calculatedTotal&&<p className="sh-note">Điểm tính tự động {points(current.calculatedTotal)} · Điểm cấp duyệt ghi nhận {points(current.total)}</p>}
    {h.note&&<p className="sh-note"><MessageSquareText size={16}/>{h.note}</p>}
    {!rows.length?<p className="sh-info">{h.comparison==='return'?'Lần trả phiếu này không ghi nhận điểm mới.':h.comparison==='base'?'Phiếu này được dùng làm mốc để so sánh với lần chấm tiếp theo.':h.comparison==='diff'?'Các mục chấm điểm được giữ nguyên so với '+beforeLabel+'.':'Chưa đủ dữ liệu để đối chiếu chi tiết lần này.'}</p>:<>
     <div className="sh-filters">{['',...groups].map(g=><button key={g} aria-pressed={filter===g} onClick={()=>setFilter(g)}>{g||'Tất cả'} · {g?rows.filter(r=>r.group===g).length:rows.length}</button>)}</div>
     <div className="sh-row sh-head"><span>Cột thay đổi</span><span>{beforeLabel}</span><span>{afterLabel}</span><span>Chênh lệch</span></div>
     {rows.filter(r=>!filter||filter===r.group).map((r,i)=><div className="sh-row" key={i}>
      <div><small>{r.group} · {r.field}</small><b>{r.title}</b></div>
      <div data-label={beforeLabel}>{value(r.before)}</div><div data-label={afterLabel}>{value(r.after)}</div>
      <div>{(r.field==='KPI'&&r.before&&r.after?delta(parseFloat(r.before.text.replace(',','.')),parseFloat(r.after.text.replace(',','.')),' điểm %'):delta(r.before?.points,r.after?.points))??(!r.before?'Bổ sung':!r.after?'Bỏ mục':'—')}</div>
     </div>)}
    </>}
   </article>
  </div>
 </section>
}
