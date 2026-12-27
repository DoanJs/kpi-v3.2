import React,{useState} from 'react';
import {Link} from 'react-router-dom';
import {ShieldCheck,CalendarDays,History,Inbox,RefreshCw,Search,RotateCcw,FileArchive,Eye,FileDown,CheckCheck,Clock3,ChevronRight,Undo2,Building2} from 'lucide-react';
import {Row,subjectLabel,downloadWord,fetchWord,saveDownload,wordFileName} from './api';
import {useApp} from './context';
import {Header,Btn,Badge,Loading,Alert,Empty,useResource,useAction} from './ui';
import './reviews.css';

const vn=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function stamp(value:unknown){
 const date=new Date(Number(value));
 if(value==null||!Number.isFinite(+date))return {iso:'',text:'—'};
 const [day,clock]=vn.format(date).split(', ');
 return {iso:day.split('/').reverse().join('-'),text:day+' · '+clock};
}
const fold=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
const allowed=(e:Row)=>e.state==='LOCKED'&&e.canOpen&&e.lastAction==='APPROVE';
const path=(e:Row)=>'/reviews/'+encodeURIComponent(e.id)+'/export.docx';
const pad=(v:number)=>String(v).padStart(2,'0');

export function ReviewsPage(){
 const {user}=useApp(),action=useAction();
 const [history,setHistory]=useState(false),[revision,reload]=useState(0);
 const pending=useResource<Row[]>('/reviews',revision),processed=useResource<Row[]>('/review-history',revision);
 const source=history?processed:pending;
 const [mode,setMode]=useState('action'),[unit,setUnit]=useState('month'),[date,setDate]=useState(''),[query,search]=useState('');
 const [picked,pick]=useState<string[]>([]),[progress,status]=useState(''),[failed,fail]=useState<Row[]>([]);
 const rows=source.data||[],busy=action.busy;
 const when=(e:Row)=>stamp(history?e.lastAt:e.updatedAt);
 const years=[...new Set(rows.map(e=>mode==='period'?String(e.period?.year||''):when(e).iso.slice(0,4)).filter(Boolean))].sort().reverse();
 const term=fold(query.trim());
 const visible=rows.filter(e=>{
  if(!fold([e.staffNameSnapshot,e.unitNameSnapshot,e.period?.label].join(' ')).includes(term))return false;
  if(!date)return true;
  if(mode==='action')return when(e).iso.startsWith(date);
  const p=e.period;
  return unit==='year'?String(p?.year)===date:(p?.kind||'MONTH')==='MONTH'&&p?.year+'-'+pad(Number(p?.month))===date;
 });
 const eligible=history?visible.filter(allowed):[];
 const chosen=eligible.filter(e=>picked.includes(e.id));
 const all=eligible.length>0&&chosen.length===eligible.length;
 function clear(){pick([]);status('');fail([]);action.setError('')}
 function reset(){clear();search('');setDate('');setMode('action');setUnit('month')}
 function batch(list:Row[]){
  void action.run(async()=>{
   fail([]);status('Đang chuẩn bị ZIP…');
   const {zipSync}=await import('fflate');
   const files:Record<string,Uint8Array>={},missed:Row[]=[];
   let size=0;
   for(const [idx,e] of list.entries()){
    status('Đang tải '+(idx+1)+'/'+list.length+' phiếu');
    try{
     const blob=await fetchWord(path(e));
     const name=wordFileName(e,e.period).slice(0,-5).replace(/[^\p{L}\p{M}\p{N} ._()-]/gu,'-').slice(0,140);
     files[String(idx+1).padStart(4,'0')+' - '+name+'.docx']=new Uint8Array(await blob.arrayBuffer());
     size+=blob.size;
    }catch(err:any){
     if(err.status===401)throw err;
     missed.push(e);
    }
    if(size>200*1024*1024||idx>=65533){status('');throw Error('Tệp quá lớn. Hãy chọn ít phiếu hơn mỗi lần tải.')}
   }
   fail(missed);
   const count=list.length-missed.length;
   if(count){
    const zip=zipSync(files,{level:0});
    saveDownload(new Blob([new Uint8Array(zip)],{type:'application/zip'}),'KPI-'+(date||'da-duyet')+'-'+count+'-phieu.zip');
   }
   status(count?'Đã tạo ZIP gồm '+count+'/'+list.length+' phiếu.':'Không tạo được ZIP.');
  });
 }
 const label=history?'Ngày xử lý':'Ngày cập nhật';
 return <div className="krv">
 <Header title="Xét duyệt KPI" desc="Theo dõi phiếu và kết quả phê duyệt." actions={<Btn disabled={busy} variant="secondary" onClick={()=>{clear();reload(n=>n+1)}}><RefreshCw size={16}/>Tải lại</Btn>}/>
 <div className="krv-nav">{[false,true].map(p=><button key={String(p)} type="button" disabled={busy} aria-pressed={history===p} onClick={()=>{setHistory(p);reset()}}>
 {p?<History/>:<Inbox/>}{p?'Đã xử lý':'Chờ duyệt'}<b>{(p?processed:pending).data?.length??'—'}</b></button>)}</div>
 <section className="krv-box">
 <fieldset disabled={busy}>
 <label><span><Search/>Tìm kiếm</span><input type="search" placeholder="Cán bộ, đơn vị, kỳ đánh giá…" value={query} onChange={e=>{clear();search(e.target.value)}}/></label>
 <label><span><Clock3/>Lọc theo</span><select value={mode} onChange={e=>{clear();setMode(e.target.value);setDate('');setUnit('month')}}><option value="action">{label}</option><option value="period">Kỳ đánh giá</option></select></label>
 <div><span><CalendarDays/>Khoảng thời gian</span><div className="krv-range">{[['day','Ngày'],['month','Tháng'],['year','Năm']].filter(([k])=>mode==='action'||k!=='day').map(([k,l])=><button key={k} type="button" aria-pressed={unit===k} onClick={()=>{clear();setUnit(k);setDate('')}}>{l}</button>)}</div></div>
 <label><span>{unit==='year'?'Chọn năm':unit==='month'?'Chọn tháng':'Chọn ngày'}</span>{unit==='year'?<select value={date} onChange={e=>{clear();setDate(e.target.value)}}><option value="">Tất cả năm</option>{years.map(y=><option key={y}>{y}</option>)}</select>:<input type={unit==='month'?'month':'date'} value={date} onChange={e=>{clear();setDate(e.target.value)}}/>}</label>
 <Btn variant="secondary" onClick={reset}><RotateCcw size={15}/>Đặt lại</Btn>
 </fieldset>
 {action.error&&<Alert tone="error">{action.error}</Alert>}
 {!user.staffId?<Alert>Tài khoản chưa liên kết hồ sơ cán bộ.</Alert>:source.loading?<Loading/>:source.error?<Alert tone="error">{source.error}</Alert>:<>
 <div className="krv-bar"><strong>{visible.length}/{rows.length} phiếu</strong>
 {history&&<><label><input type="checkbox" ref={el=>{if(el)el.indeterminate=!!chosen.length&&!all}} checked={all} disabled={busy||!eligible.length} onChange={()=>{clear();pick(all?[]:eligible.map(x=>x.id))}}/>Chọn tất cả ({eligible.length})</label>
 <Btn disabled={busy||!eligible.length} onClick={()=>batch(chosen.length?chosen:eligible)}><FileArchive size={18}/>{chosen.length?'Tải ZIP đã chọn':'Tải ZIP theo bộ lọc'} ({chosen.length||eligible.length})</Btn></>}</div>
 {history&&<div className="krv-tip"><ShieldCheck/>Chỉ tải phiếu đã duyệt cuối mà bạn có quyền mở.</div>}
 {progress&&!action.error&&<p role="status">{progress}</p>}
 {!!failed.length&&<Alert tone="warning"><div>Chưa tải được {failed.length} phiếu. {failed.map(e=>e.staffNameSnapshot+' · '+e.period?.label).join(', ')} <Btn disabled={busy} variant="secondary" onClick={()=>batch(failed)}>Thử lại các phiếu lỗi</Btn></div></Alert>}
 {!visible.length?<Empty title={rows.length?'Không có phiếu phù hợp':'Chưa có phiếu'} text={rows.length?'Thử thay đổi thời gian hoặc từ khóa.':'Danh sách này hiện trống.'}/>:<>
 <div className="krv-line krv-head"><span>Cán bộ</span><span>Kỳ đánh giá · Đơn vị</span><span>{history?'Đã xử lý':'Cập nhật gần nhất'}</span><span>Trạng thái</span><span>Thao tác</span></div>
 {visible.map(e=><article className="krv-line" key={e.id}>
 <div className="krv-person">{history&&<input type="checkbox" aria-label={'Chọn '+e.staffNameSnapshot+' '+e.period?.label} disabled={busy||!allowed(e)} checked={allowed(e)&&picked.includes(e.id)} onChange={()=>{status('');fail([]);pick(prev=>prev.includes(e.id)?prev.filter(id=>id!==e.id):[...prev,e.id])}}/>}
 <span className="avatar">{e.staffNameSnapshot?.[0]}</span><div><b>{e.staffNameSnapshot}</b><small>{subjectLabel(e.subjectType)}</small></div></div>
 <div><b>{e.period?.label}</b><small><Building2/>{e.unitNameSnapshot}</small></div>
 <div>{history?(e.lastAction==='APPROVE'?<b className="krv-ok"><CheckCheck/>Đã duyệt</b>:<b className="krv-back"><Undo2/>Đã trả về</b>):<b>Cấp {e.state==='SUBMITTED'?1:2}/{e.approvalLevels}</b>}<small>{when(e).text}</small>{history&&e.note&&<small>{e.note}</small>}</div>
 <div><Badge state={!history&&e.period?.state!=='OPEN'?'CLOSED':e.state}/></div>
 <div className="krv-actions">{(!history||e.canOpen)&&<Link className={'btn '+(history?'secondary':'primary')} to={'/reviews/'+e.id}>{history?<Eye size={15}/>:<ChevronRight size={15}/>}{history?(e.state==='LOCKED'?'Xem phiếu':'Xét duyệt'):e.period?.state==='OPEN'?'Xem và duyệt':'Xem phiếu'}</Link>}
 {history&&allowed(e)&&<Btn variant="secondary" disabled={busy} onClick={()=>void action.run(()=>downloadWord(path(e),wordFileName(e,e.period)))}><FileDown size={16}/>Word</Btn>}</div>
 </article>)}</>}
 </>}
 </section></div>
}
