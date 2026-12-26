import React,{useState} from 'react';
import {AlertCircle,Building2,FolderLock,ClipboardPlus,CheckCircle2,RotateCcw,Trash2,MessageSquareText,Eye,Target,Clock3,Layers,Plus,Pencil} from 'lucide-react';
import {Row,fmt} from './api';
import {Btn,Field,Modal,Alert} from './ui';
import {sourceLabel} from './library';
import {defaultBreakdown,normalEntries,isNormal,ScoreBreakdown,ScoreEntry,ScoreGroup,entryCount,entryText,dimensionPoints,validEntry,MAX_SCORE_PERCENT,MAX_SCORE_ENTRIES} from './score-breakdown';
export const maxDraft=(qty:number)=>({quantity:qty,completedQty:qty,breakdown:defaultBreakdown(qty)});
const cols:[string,number][]=[['stt',34],['name',202],['product',85],['unit',63],['registered',62],['planned',73],['completed',65],['quantityPoint',70],['qpositive',140],['qnegative',140],['qualityPoint',70],['ppositive',140],['pnegative',140],['progressPoint',70],['note',74],['actions',70]];
const width=cols.reduce((n,[,w])=>n+w,0);
type Props={tasks:Row[];drafts:Row[];lines:Record<string,Row>;editable:boolean;ownEdit:boolean;busy:boolean;onPatch:(index:number,patch:Row)=>void;onRemove:(task:Row)=>void};
type Dimension='quality'|'progress';
const groupTitle=(d:Dimension,g:ScoreGroup)=>d==='quality'?(g==='POSITIVE'?'Đảm bảo / vượt mức':'Còn thiếu sót / chỉnh sửa'):(g==='POSITIVE'?'Đảm bảo / vượt tiến độ':'Chậm tiến độ / nhắc nhở');
function NumericCell({id,label,value,editable,onChange,min=0,max=100000}:{id:string;label:string;value:number|null|undefined;editable:boolean;onChange:(n:number|null)=>void;min?:number;max?:number}){
 if(!editable)return <span className="v31-number-read">{value==null?'—':fmt(value)}</span>;
 return <input className="v31-grid-number" type="number" aria-label={label+' · '+id} title={label} min={min} max={max} step={1} value={value??''} onChange={ev=>onChange(ev.target.value===''?null:Number(ev.target.value))}/>;
}
function SourceMark({source}:{source:string}){const Icon=source==='PERSONAL'?FolderLock:source==='SHARED'?Building2:ClipboardPlus;return <span className={'v31-source '+source.toLowerCase()} title={sourceLabel(source)}><Icon size={11}/>{source==='ASSIGNED'?'Nhiệm vụ cũ':sourceLabel(source)}</span>}
function LevelCell({entries,editable,onClick,label}:{entries:ScoreEntry[];editable:boolean;onClick:()=>void;label:string}){
 const contents=entries.length?entries.map((x,i)=><span className={'v32-level '+(x.percent==null?'missing':'')} key={i}><b>{fmt(x.quantity)} × {x.percent==null?'…':fmt(x.percent)}%</b>{x.description&&<small>{x.description}</small>}</span>):<span className="v32-empty-level">{editable?<><Plus size={13}/> Thêm mức</>:'—'}</span>;
 return editable?<button type="button" className="v32-level-button" onClick={onClick} title={label} aria-label={label}>{contents}</button>:<div className="v32-level-view">{contents}</div>;
}
function BreakdownModal({dimension,task,completed,entries,editable,onClose,onApply}:{dimension:Dimension;task:Row;completed:number|null;entries:ScoreEntry[];editable:boolean;onClose:()=>void;onApply:(entries:ScoreEntry[])=>void}){
 const [levels,setLevels]=useState<ScoreEntry[]>(()=>entries.map(x=>({...x})));
 const total=entryCount(levels),valid=completed!=null&&total<=completed&&levels.length<=MAX_SCORE_ENTRIES&&levels.every(validEntry);
 const update=(index:number,patch:Partial<ScoreEntry>)=>setLevels(old=>old.map((x,i)=>i===index?{...x,...patch}:x));
 const add=(group:ScoreGroup)=>setLevels(old=>[...old,{group,quantity:Math.max(1,Number(completed??0)-entryCount(old)),percent:group==='POSITIVE'?100:null,description:''}]);
 return <Modal wide title={dimension==='quality'?'Chấm điểm chất lượng':'Chấm điểm tiến độ'} desc={task.taskName} onClose={onClose}>
  <div className="modal-body stack-form">
   <div className="v32-dimension-summary"><div><small>Số sản phẩm đã hoàn thành</small><strong>{completed==null?'Chưa nhập':fmt(completed)}</strong></div><div><small>Đã phân loại</small><strong>{fmt(total)} / {fmt(completed)}</strong></div><div><small>Điểm của nhóm</small><strong>{fmt(dimensionPoints(levels,Number(task.unitPoints)))}</strong></div></div>
   {editable&&<Alert>Nhập số sản phẩm và tỷ lệ phần trăm thực tế cho từng mức. Ví dụ: 2 sản phẩm × 100% và 1 sản phẩm × 120%. Các mức không bị cố định.</Alert>}
   {(['POSITIVE','NEGATIVE'] as ScoreGroup[]).map(group=><section key={group} className={'v32-level-section '+group.toLowerCase()}><div className="section-heading"><h3>{groupTitle(dimension,group)}</h3>{editable&&<Btn variant="secondary" disabled={levels.length>=MAX_SCORE_ENTRIES||!completed} onClick={()=>add(group)}><Plus size={15}/> Thêm mức</Btn>}</div>
    {!levels.some(x=>x.group===group)&&<small className="muted">Chưa phân loại sản phẩm.</small>}
    {levels.map((x,i)=>x.group===group&&<div key={i} className="v32-level-edit"><Field label="Số sản phẩm"><input aria-label={'Số sản phẩm mức '+(i+1)} type="number" min={1} max={100000} step={1} value={x.quantity||''} disabled={!editable} onChange={e=>update(i,{quantity:Number(e.target.value)})}/></Field><Field label="Tỷ lệ (%)"><input aria-label={'Tỷ lệ mức '+(i+1)} type="number" min={0} max={MAX_SCORE_PERCENT} step="0.0001" value={x.percent??''} disabled={!editable} placeholder="Nhập %" onChange={e=>update(i,{percent:e.target.value===''?null:Number(e.target.value)})}/></Field><Field label="Diễn giải"><input maxLength={500} value={x.description} disabled={!editable} placeholder={group==='POSITIVE'?'Ví dụ: Vượt mức':'Ví dụ: Chỉnh sửa 2 lần'} onChange={e=>update(i,{description:e.target.value})}/></Field><div className="v32-level-points"><small>Điểm</small><b>{fmt(dimensionPoints([x],Number(task.unitPoints)))}</b></div>{editable&&<button className="icon-btn danger-text" type="button" aria-label={'Xóa mức '+(i+1)} onClick={()=>setLevels(old=>old.filter((_,j)=>i!==j))}><Trash2 size={17}/></button>}</div>)}
   </section>)}
   {editable&&(!valid?<Alert tone="warning">Kiểm tra số lượng và tỷ lệ: không vượt số hoàn thành, số sản phẩm là số nguyên dương, tỷ lệ từ 0 đến {fmt(MAX_SCORE_PERCENT)}%.</Alert>:total!==completed?<Alert tone="warning">Còn {fmt(Number(completed)-total)} sản phẩm chưa phân loại. Có thể lưu nháp, nhưng cần phân loại đủ trước khi gửi duyệt.</Alert>:<Alert tone="success">Đã phân loại đủ số sản phẩm.</Alert>)}
  </div><div className="modal-footer"><Btn variant="secondary" onClick={onClose}>{editable?'Hủy':'Đóng'}</Btn>{editable&&<Btn disabled={!valid} onClick={()=>onApply(levels)}><CheckCircle2 size={16}/> Áp dụng</Btn>}</div>
 </Modal>;
}
export function TaskScoreTable({tasks,drafts,lines,editable,ownEdit,busy,onPatch,onRemove}:Props){
 const [detail,setDetail]=useState<{id:string;note:string}|null>(null),[breakdownEdit,setBreakdownEdit]=useState<{id:string;dimension:Dimension}|null>(null);
 const byId=new Map(drafts.map((v,i)=>[v.assignmentId,{v,i}]));
 const detailTask=detail?tasks.find(t=>t.id===detail.id):undefined,detailDraft=detail?byId.get(detail.id):undefined;
 const breakdownTask=breakdownEdit?tasks.find(t=>t.id===breakdownEdit.id):undefined,breakdownDraft=breakdownEdit?byId.get(breakdownEdit.id):undefined;
 const sums=(key:string)=>drafts.reduce((n,v)=>n+Number(v[key]??0),0),sumPoints=(key:string)=>tasks.reduce((n,t)=>n+Number(lines[t.id]?.[key]??0),0);
 const dimensionSum=(d:Dimension,g:ScoreGroup)=>drafts.reduce((n,v)=>n+entryCount((v.breakdown as ScoreBreakdown)[d].filter(x=>x.group===g)),0);
 const invalid=tasks.filter(t=>!lines[t.id]?.ok).length;
 return <>
  <div className="v31-table-summary"><span><Layers size={15}/> <b>{tasks.length}</b> công việc · chọn ô chất lượng / tiến độ để phân loại theo %</span>{invalid>0?<span className="v31-row-error"><AlertCircle size={15}/> {invalid} dòng cần kiểm tra</span>:<span className="v31-row-ok"><CheckCircle2 size={15}/> Đủ số liệu nhiệm vụ</span>}<small className="v31-scroll-tip">Vuốt ngang để xem các cột bên phải</small></div>
  <div className="v31-grid-scroll" role="region" aria-label="Bảng chấm điểm nhiệm vụ" tabIndex={0}>
   <table className="v31-score-table v32-score-table" style={{minWidth:width}} aria-label="Bảng chấm điểm nhiệm vụ chuyên môn">
    <colgroup>{cols.map(([k,w])=><col key={k} style={{width:w}}/>)}</colgroup>
    <thead><tr className="v31-group-head">
      <th rowSpan={2} className="v31-pin-index" scope="col">STT</th><th rowSpan={2} className="v31-pin-name" scope="col">Nội dung nhiệm vụ</th>
      <th colSpan={4} scope="colgroup" className="v31-head-plan"><Layers size={14}/> Nhiệm vụ đăng ký</th><th colSpan={2} scope="colgroup" className="v31-head-qty"><Target size={14}/> Số lượng</th>
      <th colSpan={3} scope="colgroup" className="v31-head-quality"><CheckCircle2 size={14}/> Chất lượng</th><th colSpan={3} scope="colgroup" className="v31-head-progress"><Clock3 size={14}/> Tiến độ</th><th rowSpan={2} scope="col">Ghi chú</th><th rowSpan={2} scope="col">Thao tác</th>
     </tr><tr className="v31-sub-head">
      <th className="v31-head-plan">Sản phẩm</th><th className="v31-head-plan">Điểm/SP</th><th className="v31-head-plan">SL đăng ký</th><th className="v31-head-plan">Tổng điểm</th>
      <th className="v31-head-qty">SL hoàn thành</th><th className="v31-head-qty">Điểm SL</th>
      <th className="v31-head-quality">Đảm bảo / vượt mức</th><th className="v31-head-quality">Thiếu sót / chỉnh sửa</th><th className="v31-head-quality">Điểm CL</th>
      <th className="v31-head-progress">Đảm bảo / vượt tiến độ</th><th className="v31-head-progress">Chậm tiến độ / nhắc nhở</th><th className="v31-head-progress">Điểm TĐ</th>
     </tr></thead>
    <tbody>{tasks.map((task,index)=>{
     const entry=byId.get(task.id);if(!entry)return null;const {v,i}=entry,line=lines[task.id];if(!line)return null;
     const b=v.breakdown as ScoreBreakdown,standardQuality=isNormal(b.quality,v.completedQty),standardProgress=isNormal(b.progress,v.completedQty),standard=v.completedQty===v.quantity&&standardQuality&&standardProgress,full=line.ok&&standard;
     const title=task.taskName,openDetail=()=>setDetail({id:task.id,note:v.note||''});
     const group=(d:Dimension,g:ScoreGroup)=><LevelCell entries={b[d].filter(x=>x.group===g)} editable={editable} label={groupTitle(d,g)+' · '+title} onClick={()=>setBreakdownEdit({id:task.id,dimension:d})}/>;
     return <tr key={task.id} className={!line.ok?'v31-invalid-row':''} data-task-id={task.id}>
      <td className="v31-pin-index">{index+1}</td><td className="v31-pin-name"><button type="button" className="v31-task-name" title={title+(task.description?' · '+task.description:'')} onClick={openDetail}>{title}</button><div className="v31-task-meta"><SourceMark source={task.source}/>{full?<span className="v31-row-ok"><CheckCircle2 size={12}/> Đạt</span>:!line.ok?<span className="v31-row-error"><AlertCircle size={12}/> Kiểm tra</span>:null}</div></td>
      <td><span className="v31-product" title={task.productLabel}>{task.productLabel}</span></td><td className="v31-point">{fmt(task.unitPoints)}</td>
      <td><NumericCell id={title} label="Số lượng đăng ký" value={v.quantity||null} editable={editable&&task.source!=='ASSIGNED'} min={1} onChange={n=>{const qty=n??0;onPatch(i,{quantity:qty,...(standard?maxDraft(qty):{})})}}/></td><td className="v31-point v31-cell-plan">{fmt(line.base)}</td>
      <td><NumericCell id={title} label="Số lượng hoàn thành" value={v.completedQty} editable={editable} onChange={n=>onPatch(i,{completedQty:n,breakdown:{quality:standardQuality?normalEntries(n??0):b.quality,progress:standardProgress?normalEntries(n??0):b.progress}})}/></td><td className="v31-point v31-cell-qty">{fmt(line.q)}</td>
      <td>{group('quality','POSITIVE')}</td><td>{group('quality','NEGATIVE')}</td><td className="v31-point v31-cell-quality">{fmt(line.c)}</td>
      <td>{group('progress','POSITIVE')}</td><td>{group('progress','NEGATIVE')}</td><td className="v31-point v31-cell-progress">{fmt(line.t)}</td>
      <td><button type="button" className={'v31-note-button '+(v.note?'has-note':'')} title={v.note||'Ghi chú'} aria-label={'Ghi chú · '+title} onClick={openDetail}><MessageSquareText size={15}/><span>{v.note||'—'}</span></button></td>
      <td><div className="v31-row-actions">{editable&&<button type="button" className="v31-icon-action v31-reset" disabled={busy||v.quantity<1} title="Khôi phục mức 100%" aria-label={'Đạt tối đa · '+title} onClick={()=>onPatch(i,maxDraft(v.quantity))}><RotateCcw size={15}/></button>}{ownEdit&&task.source!=='ASSIGNED'&&<button type="button" className="v31-icon-action v31-remove" disabled={busy} title="Bỏ khỏi phiếu" aria-label={'Bỏ công việc · '+title} onClick={()=>onRemove(task)}><Trash2 size={15}/></button>}{!editable&&<button type="button" className="v31-icon-action" title="Xem chi tiết" onClick={openDetail}><Eye size={15}/></button>}</div></td>
     </tr>
    })}</tbody>
    <tfoot><tr><td className="v31-pin-index">Σ</td><td className="v31-pin-name">Tổng cộng</td><td>—</td><td>—</td><td>{fmt(sums('quantity'))}</td><td className="v31-cell-plan">{fmt(sumPoints('base'))}</td><td>{fmt(sums('completedQty'))}</td><td className="v31-cell-qty">{fmt(sumPoints('q'))}</td><td>{fmt(dimensionSum('quality','POSITIVE'))} SP</td><td>{fmt(dimensionSum('quality','NEGATIVE'))} SP</td><td className="v31-cell-quality">{fmt(sumPoints('c'))}</td><td>{fmt(dimensionSum('progress','POSITIVE'))} SP</td><td>{fmt(dimensionSum('progress','NEGATIVE'))} SP</td><td className="v31-cell-progress">{fmt(sumPoints('t'))}</td><td>—</td><td>—</td></tr></tfoot>
   </table>
  </div>
  {invalid>0&&<div className="v31-table-warning"><AlertCircle size={14}/> Phân loại đủ số sản phẩm hoàn thành ở cả chất lượng và tiến độ; mỗi mức cần có tỷ lệ %.</div>}
  {breakdownEdit&&breakdownTask&&breakdownDraft&&<BreakdownModal key={breakdownEdit.id+breakdownEdit.dimension} dimension={breakdownEdit.dimension} task={breakdownTask} completed={breakdownDraft.v.completedQty} entries={breakdownDraft.v.breakdown[breakdownEdit.dimension]} editable={editable} onClose={()=>setBreakdownEdit(null)} onApply={entries=>{onPatch(breakdownDraft.i,{breakdown:{...breakdownDraft.v.breakdown,[breakdownEdit.dimension]:entries}});setBreakdownEdit(null)}}/>}
  {detail&&detailTask&&detailDraft&&<Modal title="Chi tiết nhiệm vụ" onClose={()=>setDetail(null)}><div className="modal-body stack-form"><div><h3>{detailTask.taskName}</h3><div className="v31-detail-meta"><SourceMark source={detailTask.source}/><span>{detailTask.productLabel} · {fmt(detailTask.unitPoints)} điểm/SP</span></div></div>{detailTask.description&&<p className="v31-full-description">{detailTask.description}</p>}{(['quality','progress'] as Dimension[]).map(d=><div key={d}><b>{d==='quality'?'Chất lượng':'Tiến độ'}</b>{(['POSITIVE','NEGATIVE'] as ScoreGroup[]).map(g=><div key={g}><small>{groupTitle(d,g)}: {detailDraft.v.breakdown[d].filter((x:ScoreEntry)=>x.group===g).map(entryText).join('; ')||'—'}</small></div>)}</div>)}<Field label="Ghi chú kết quả"><textarea rows={5} maxLength={2000} value={detail.note} disabled={!editable} onChange={e=>setDetail({...detail,note:e.target.value})}/></Field></div><div className="modal-footer"><Btn variant="secondary" onClick={()=>setDetail(null)}>{editable?'Hủy':'Đóng'}</Btn>{editable&&<Btn onClick={()=>{onPatch(detailDraft.i,{note:detail.note});setDetail(null)}}>Áp dụng</Btn>}</div></Modal>}
 </>;
}
