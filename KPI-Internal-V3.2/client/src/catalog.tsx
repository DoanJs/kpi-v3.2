import React,{useState} from 'react';
import {ArrowDown,Plus,LibraryBig,Inbox,Layers,Eye,CalendarRange,FileText,Send,Pencil,CalendarDays,Target,Clock3,CheckCircle2,BookOpen} from 'lucide-react';
import {api,Row,subjects,subjectLabel,fmt,currentMonth} from './api';
import {useApp} from './context';
import {Header,Card,Btn,Badge,Alert,Loading,Empty,Field,Select,SearchBox,Modal,FormFooter,Table,ResourceError,useAction,useResource} from './ui';
import {ALL_MONTHS,effectiveVersion,calendarLabel,monthMaskToMonths} from './calendar';
import {options,newVersionForm,versionPayload,VersionFields} from './catalog-form';
import {taskTone,workStamp,workDate,workTime} from './library';

export function CatalogPage(){
 const {refs,user,reload,notify}=useApp(),[refresh,sr]=useState(0),[q,sq]=useState(''),[sub,ss]=useState(''),[year,sy]=useState(Number(currentMonth().slice(0,4))),[month,sm]=useState(''),[edit,se]=useState<Row|null>(null),[detail,sd]=useState<Row|null>(null),[types,sty]=useState(false);
 const d=useResource<Row[]>('/catalog',refresh),a=useAction();
 const done=()=>{sr(x=>x+1);reload()};const published=(d.data||[]).map(c=>({c,versions:ALL_MONTHS.map(m=>effectiveVersion(c,year*100+m)),latest:c.versions.find((v:Row)=>v.applyYear===year)||c.versions[0]}));
 const rows=published.flatMap(x=>{
  const selectedMonths=month?[Number(month)]:ALL_MONTHS;
  const effective=selectedMonths.map(m=>x.versions[m-1]).filter(Boolean);
  const unique=[...new Map(effective.map(v=>[v.id,v])).values()];
  const publishedRows=unique.map(v=>({...x,v,activeMonths:ALL_MONTHS.filter(m=>x.versions[m-1]?.id===v.id)}));
  const draftRows=x.c.versions.filter((v:Row)=>v.state==='DRAFT'&&(v.applyYear===year||Math.floor(v.validFrom/100)===year)&&(!month||v.monthMask==null||monthMaskToMonths(v.monthMask).includes(Number(month)))).map((draft:Row)=>({...x,v:draft,activeMonths:[]}));
  return [...publishedRows,...draftRows];
 }).filter(x=>x.v&&(!sub||x.v.subjectTypes.includes(sub))&&(x.c.code+' '+x.v.name+' '+x.v.productLabel).toLowerCase().includes(q.trim().toLowerCase())).sort((a,b)=>workStamp(b.v)-workStamp(a.v)||String(a.v.id).localeCompare(String(b.v.id)));
 const publish=(v:Row)=>{if(!window.confirm('Công bố phiên bản này? Quy định sẽ áp dụng cho lần chọn công việc tiếp theo; phiếu cũ không thay đổi.'))return;void a.run(async()=>{await api('/catalog-versions/'+v.id+'/publish','POST',{revision:v.revision});notify('Đã công bố phiên bản');sd(null);done()})};
 return <><Header title="Kho KPI đơn vị" desc="Quản lý danh mục và định mức theo từng tháng hoặc năm" actions={<><Btn variant="secondary" onClick={()=>sty(true)}><Layers size={17}/> Loại sản phẩm</Btn><Btn onClick={()=>se({})}><Plus size={17}/> Thêm nhiệm vụ</Btn></>}/><div className="feature-banner catalog-banner"><div className="feature-icon"><LibraryBig size={30}/></div><div><h2>Kho KPI</h2><p>Danh mục chính thức có thể bổ sung bất kỳ lúc nào. Mỗi phiên bản có lịch áp dụng độc lập theo năm.</p></div><div className="banner-metrics"><b>{(d.data||[]).length}</b><small>Nhiệm vụ</small></div></div><Card className="catalog-results">{a.error&&<Alert tone="error">{a.error}</Alert>}<div className="toolbar catalog-toolbar"><SearchBox value={q} onChange={sq} placeholder="Tìm tên nhiệm vụ, loại sản phẩm"/><Select value={sub} onChange={ss} options={subjects} placeholder="Tất cả đối tượng"/><label className="year-filter"><CalendarDays size={17}/><input aria-label="Năm lọc" type="number" min="2000" max="2100" value={year||''} onChange={e=>sy(Number(e.target.value))}/></label><Select value={month} onChange={sm} options={ALL_MONTHS.map(m=>({value:String(m),label:'Tháng '+m}))} placeholder="Cả năm"/></div>{d.loading?<Loading/>:d.error?<ResourceError error={d.error} onRetry={done}/>:rows.length?(
 <table className="work-rows catalog-rows" aria-label="Danh mục nhiệm vụ đơn vị">
  <thead><tr>
   <th className="wr-index" scope="col">STT</th><th scope="col">Tên nhiệm vụ</th>
   <th className="wr-type" scope="col">Loại sản phẩm</th>
   <th className="wr-points" scope="col">Điểm/SP</th><th className="wr-period" scope="col">Áp dụng</th>
   <th className="wr-date" scope="col" aria-sort="descending" title="Ngày công bố hoặc ngày tạo bản nháp">Thời gian <ArrowDown size={14}/></th>
   <th className="wr-action" scope="col">Thao tác</th>
  </tr></thead>
  <tbody>{rows.map(({c,v,activeMonths},i)=>{
   const stamp=workStamp(v);
   const draft=v.state==='DRAFT';
   return <tr key={v.id}>
    <td className="wr-index">{i+1}</td>
    <td className="wr-name"><b>{v.name}</b>
     <small>{c.code} · v{v.versionNo} · {refs.units.find(u=>u.id===c.ownerUnitId)?.name||'Toàn đơn vị'}</small>
     <small className="catalog-subjects">{v.subjectTypes.map((s:string)=><span key={s} className={'subject-tag '+s}>{subjectLabel(s)}</span>)}</small>
    </td>
    <td className="wr-type"><span className={'v3-type '+taskTone(v.productLabel)}><Layers size={14}/>{v.productLabel}</span></td>
    <td className="wr-points">{fmt(v.unitPoints)}<span> điểm/SP</span></td>
    <td className="wr-period">{draft?calendarLabel(v):activeMonths.length===12?'Cả năm '+year:activeMonths.map((m:number)=>'T'+m).join(', ')+' · '+year}</td>
    <td className="wr-date"><div><Badge state={v.state}/></div>
     {stamp?<time dateTime={new Date(stamp).toISOString()} title={draft?'Ngày tạo bản nháp':'Ngày công bố'}>{workDate.format(stamp)} <em>{workTime.format(stamp)}</em></time>:'—'}
    </td>
    <td className="wr-action"><Btn variant="secondary" onClick={()=>sd(c)}><Eye size={15}/> Chi tiết</Btn></td>
   </tr>
  })}</tbody>
 </table>):<Empty title="Không có nhiệm vụ phù hợp" text="Chọn năm/tháng khác hoặc thêm nhiệm vụ mới."/>}</Card>
 {detail&&<Modal title={'Lịch sử phiên bản · '+(detail.versions[0]?.name||'Nhiệm vụ')} desc="Phiên bản mới cùng năm thay thế lịch của năm đó. Phiếu đã chọn nhiệm vụ giữ nguyên dữ liệu." wide onClose={()=>sd(null)}><div className="modal-body version-list">{detail.versions.map((v:Row)=><div className="version-row" key={v.id}><div className="version-head"><strong>v{v.versionNo} · {v.name}</strong><Badge state={v.state}/></div><p>{v.description||'Không có mô tả'}</p><div className="meta-grid"><span>Điểm: <b>{fmt(v.unitPoints)}</b></span><span>Loại: {v.productLabel}</span><span className="calendar-cell"><CalendarRange size={16}/>{calendarLabel(v)}</span><span>Đối tượng: {v.subjectTypes.map(subjectLabel).join(', ')}</span></div>{detail.canEdit&&v.state==='DRAFT'&&<Btn disabled={a.busy} onClick={()=>publish(v)}><Send size={15}/> Công bố</Btn>}{a.error&&<Alert tone="error">{a.error}</Alert>}</div>)}</div><div className="modal-footer"><Btn variant="secondary" onClick={()=>sd(null)}>Đóng</Btn>{detail.canEdit&&<Btn onClick={()=>{se(detail);sd(null)}}><Pencil size={16}/> Cập nhật phiên bản</Btn>}</div></Modal>}
 {edit&&<VersionForm catalog={edit} year={year||Number(currentMonth().slice(0,4))} close={()=>se(null)} done={done}/>}
 {types&&<ProductTypes close={()=>sty(false)} done={done}/>}
 </>;
}
function VersionForm({catalog,year,close,done}:{catalog:Row;year:number;close:()=>void;done:()=>void}){
 const {refs,user,notify}=useApp(),prev=catalog.versions?.find((v:Row)=>v.applyYear===year)||catalog.versions?.[0],a=useAction(),[owner,so]=useState(catalog.ownerUnitId??user.scopeUnitId??''),[v,sv]=useState<Row>(newVersionForm(prev,year)),[publish,sp]=useState(true);
 return <Modal title={catalog.id?'Cập nhật nhiệm vụ':'Thêm nhiệm vụ công tác'} wide onClose={close}><form onSubmit={e=>{e.preventDefault();if(!v.applyMonths.length||!v.subjectTypes.length){a.setError('Chọn ít nhất một tháng và một đối tượng áp dụng');return}void a.run(async()=>{const version=versionPayload(v);const r=await api<Row>(catalog.id?'/catalog/'+catalog.id+'/versions':'/catalog','POST',catalog.id?version:{ownerUnitId:owner||null,version});
  if(publish){try{await api('/catalog-versions/'+r.id+'/publish','POST',{revision:r.revision})}catch(e:any){notify('Đã lưu bản nháp; chưa công bố: '+e.message);done();close();return}}
  done();notify(publish?'Đã công bố nhiệm vụ':'Đã lưu phiên bản nháp');close()})}}><div className="modal-body stack-form">{a.error&&<Alert tone="error">{a.error}</Alert>}{catalog.id&&<Alert>Phiên bản mới cùng năm sẽ thay thế lịch và định mức áp dụng của năm đó cho các lần chọn sau. Phiếu đã lập vẫn giữ bản sao cũ.</Alert>}{!catalog.id&&<div><Field label="Phạm vi kho"><Select value={owner} onChange={so} options={options(refs.units.filter(u=>u.active))} placeholder={user.role==='ADMIN'?'Toàn đơn vị':'Chọn phạm vi'} required={user.role!=='ADMIN'}/></Field></div>}<VersionFields v={v} change={(k,x)=>sv(old=>({...old,[k]:x}))} refs={refs}/><label className="check publish-check"><input type="checkbox" checked={publish} onChange={e=>sp(e.target.checked)}/><CheckCircle2 size={18}/> Công bố ngay sau khi lưu</label></div><FormFooter close={close} busy={a.busy} label={publish?'Lưu & công bố':'Lưu bản nháp'}/></form></Modal>
}
function ProductTypes({close,done}:{close:()=>void;done:()=>void}){const {refs,user,notify}=useApp(),[edit,se]=useState<Row|null>(null),a=useAction();return <Modal title="Danh mục loại sản phẩm" wide onClose={close}><div className="modal-body stack-form">{a.error&&<Alert tone="error">{a.error}</Alert>}{user.role==='ADMIN'&&<div className="section-heading"><h3>Loại sản phẩm công tác</h3><Btn variant="secondary" onClick={()=>se({code:'',name:'',active:true})}><Plus size={16}/> Thêm loại</Btn></div>}{edit&&<form className="task-form" onSubmit={e=>{e.preventDefault();void a.run(async()=>{const data={code:edit.code,name:edit.name,active:edit.active};await api('/product-types'+(edit.id?'/'+edit.id:''),edit.id?'PATCH':'POST',edit.id?{data,revision:edit.revision}:data);se(null);done();notify('Đã lưu loại sản phẩm')})}}><div className="form-grid"><Field label="Mã"><input required value={edit.code} onChange={e=>se({...edit,code:e.target.value})}/></Field><Field label="Tên"><input required value={edit.name} onChange={e=>se({...edit,name:e.target.value})}/></Field></div><label className="check"><input type="checkbox" checked={edit.active} onChange={e=>se({...edit,active:e.target.checked})}/> Hoạt động</label><div className="row-actions"><Btn variant="secondary" onClick={()=>se(null)}>Hủy</Btn><Btn type="submit" disabled={a.busy}>Lưu</Btn></div></form>}<Table headers={['Mã','Loại sản phẩm','Trạng thái','']}>{refs.types.map(t=><tr key={t.id}><td><span className="code">{t.code}</span></td><td><b>{t.name}</b></td><td><Badge state={t.active?'ACTIVE':'INACTIVE'}>{t.active?'Hoạt động':'Ngừng áp dụng'}</Badge></td><td>{user.role==='ADMIN'&&<Btn variant="ghost" onClick={()=>se(t)}><Pencil size={16}/> Sửa</Btn>}</td></tr>)}</Table></div><div className="modal-footer"><Btn variant="secondary" onClick={close}>Đóng</Btn></div></Modal>}
