import React,{useState} from 'react';
import {Link} from 'react-router-dom';
import {LibraryBig,FolderLock,Building2,Plus,Pencil,CalendarRange,FileText,Layers,CheckCircle2,ClipboardPlus,Search,Archive,Tags,Star,Check,ArrowRight,ArrowDown} from 'lucide-react';
import {api,Row,fmt,currentMonth} from './api';
import {useApp} from './context';
import {Header,Card,Btn,Alert,Loading,Empty,Field,Select,SearchBox,Modal,FormFooter,useAction,useResource,Badge} from './ui';
import {ALL_MONTHS,CalendarPicker,calendarInitial,monthMaskToMonths,effectiveVersion} from './calendar';
export const sourceLabel=(s:string)=>s==='PERSONAL'?'Kho cá nhân':s==='SHARED'?'Kho đơn vị':'Được giao';
export function SourceTag({source}:{source:string}){return <span className={'v3-source '+source.toLowerCase()}>{source==='PERSONAL'?<FolderLock size={14}/>:source==='SHARED'?<Building2 size={14}/>:<ClipboardPlus size={14}/>} {sourceLabel(source)}</span>}
export const taskTone=(name:string)=>{const s=name.toLowerCase();return s.includes('tờ trình')?'violet':s.includes('kế hoạch')?'blue':s.includes('báo cáo')?'teal':s.includes('công văn')?'amber':'rose'};
export const workDate=new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Ho_Chi_Minh'});
export const workTime=new Intl.DateTimeFormat('vi-VN',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Ho_Chi_Minh'});
export function workStamp(row:Row){
 const raw=(row.source==='SHARED'||row.state==='PUBLISHED')?row.publishedAt??row.createdAt:row.createdAt;
 const value=Number(raw)||Date.parse(String(raw));
 return Number.isFinite(value)&&value>0&&value<=8.64e15?value:0;
}
function newestWorkFirst(a:Row,b:Row){
 return workStamp(b)-workStamp(a)||String(a.id).localeCompare(String(b.id));
}
function WorkRows({rows,year,personal,edit}:{rows:Row[];year:number;personal:boolean;edit:(r:Row)=>void}){
 const dateLabel=personal?'Ngày tạo':'Ngày công bố';
 return <table className="work-rows" aria-label={personal?'Kho KPI cá nhân':'Kho KPI đơn vị'}>
  <thead><tr>
   <th scope="col" className="wr-index">STT</th><th scope="col">Tên công việc</th>
   <th scope="col" className="wr-type">Loại sản phẩm</th>
   <th scope="col" className="wr-points">Điểm/SP</th>
   <th scope="col" className="wr-period">Áp dụng</th>
   <th scope="col" className="wr-date" aria-sort="descending" title="Mới nhất trước">{dateLabel} <ArrowDown size={14}/></th>
   <th scope="col" className="wr-action">{personal?'Thao tác':'Trạng thái'}</th>
  </tr></thead>
  <tbody>{rows.map((p,i)=>{
   const stamp=workStamp(p);
   return <tr key={p.id}>
    <td className="wr-index">{i+1}</td>
    <td className="wr-name"><b>{p.name}</b>{p.description&&<small>{p.description}</small>}</td>
    <td className="wr-type"><span className={'v3-type '+taskTone(p.productLabel)}><FileText size={14}/>{p.productLabel}</span></td>
    <td className="wr-points">{fmt(p.unitPoints)}<span> điểm/SP</span></td>
    <td className="wr-period">{p.months.length===12?'Cả năm':p.months.map((m:number)=>'T'+m).join(', ')} · {year}</td>
    <td className="wr-date"><span>{dateLabel} </span>{stamp?<time dateTime={new Date(stamp).toISOString()}>{workDate.format(stamp)} <em>{workTime.format(stamp)}</em></time>:'—'}</td>
    <td className="wr-action">{personal?<Btn variant="secondary" onClick={()=>edit(p)}><Pencil size={14}/> Chỉnh sửa</Btn>:<span className="v3-muted"><CheckCircle2 size={14}/> Đã công bố · v{p.versionNo}</span>}{!p.eligible&&<Badge state="INACTIVE">Ngừng áp dụng</Badge>}</td>
   </tr>;
  })}</tbody>
 </table>;
}
export function WorkLibrary(){const {user,refs,notify}=useApp(),[tab,st]=useState('SHARED'),[year,sy]=useState(Number(currentMonth().slice(0,4))),[month,sm]=useState(''),[q,sq]=useState(''),[type,sty]=useState(''),[refresh,sr]=useState(0),[edit,se]=useState<Row|null>(null),[archived,sa]=useState(false);
 const d=useResource<Row>('/work-library',refresh);
 if(!user.staffId)return <><Header title="Kho KPI"/><Alert>Tài khoản chưa liên kết hồ sơ cán bộ.</Alert>{user.role!=='MEMBER'&&<Link to="/catalog">Quản lý kho đơn vị</Link>}</>;
 const shared:Row[]=(d.data?.shared||[]).flatMap((c:Row)=>{const vs=(month?[Number(month)]:ALL_MONTHS).map(m=>effectiveVersion(c,year*100+m)).filter(v=>v?.eligible);return [...new Map(vs.map(v=>[v.id,v])).values()].map(v=>({...v,source:'SHARED',months:ALL_MONTHS.filter(m=>effectiveVersion(c,year*100+m)?.id===v.id)}))});
 const personal:Row[]=(d.data?.personal||[]).filter((p:Row)=>p.applyYear===year&&(!month||monthMaskToMonths(p.monthMask).includes(Number(month)))&&(archived?!p.active:p.active)).map((p:Row)=>({...p,source:'PERSONAL',months:monthMaskToMonths(p.monthMask)}));
 const rows=(tab==='SHARED'?shared:personal).filter(x=>(!type||x.productTypeId===type)&&(x.name+' '+x.productLabel+' '+x.description).toLowerCase().includes(q.toLowerCase())).sort(newestWorkFirst);
 return <><Header title="Kho KPI của tôi" desc="Tra cứu công việc chuẩn của đơn vị và lưu nhiệm vụ riêng để sử dụng lại." actions={<>{user.role!=='MEMBER'&&<Link className="btn secondary" to="/catalog"><LibraryBig size={16}/> Quản lý kho đơn vị</Link>}<Btn onClick={()=>{st('PERSONAL');se({applyYear:year})}}><Plus size={18}/> Thêm công việc cá nhân</Btn></>}/>
 <div className="v3-library-tabs"><button className={'v3-library-tab shared '+(tab==='SHARED'?'active':'')} onClick={()=>st('SHARED')}><span className="v3-icon blue"><Building2 size={24}/></span><span><strong>Kho KPI đơn vị</strong><small>Danh mục do quản trị công bố</small></span><b>{shared.length}</b></button><button className={'v3-library-tab personal '+(tab==='PERSONAL'?'active':'')} onClick={()=>st('PERSONAL')}><span className="v3-icon violet"><FolderLock size={24}/></span><span><strong>Kho KPI cá nhân</strong><small>Chỉ mình bạn quản lý và sử dụng</small></span><b>{personal.length}</b></button></div>
 <Card className="work-library-results"><div className="toolbar v3-filter"><SearchBox value={q} onChange={sq} placeholder="Tìm tên công việc hoặc loại sản phẩm"/><Field label="Năm"><input type="number" min="2000" max="2100" value={year||''} onChange={e=>sy(Number(e.target.value))}/></Field><Field label="Tháng"><Select value={month} onChange={sm} options={ALL_MONTHS.map(m=>({value:String(m),label:'Tháng '+m}))} placeholder="Cả năm"/></Field><Field label="Loại"><Select value={type} onChange={sty} options={refs.types.map(t=>({value:t.id,label:t.name}))} placeholder="Tất cả loại"/></Field>{tab==='PERSONAL'&&<label className="check"><input type="checkbox" checked={archived} onChange={e=>sa(e.target.checked)}/> Đã lưu trữ</label>}</div>
 {d.loading?<Loading/>:d.error?<Alert tone="error">{d.error}</Alert>:rows.length?<WorkRows rows={rows} year={year} personal={tab==='PERSONAL'} edit={se}/>:<Empty title="Không có công việc phù hợp" text={tab==='PERSONAL'?'Thêm công việc cá nhân để chọn lại ở những kỳ phù hợp.':'Thử chọn năm, tháng khác hoặc liên hệ quản trị viên.'}/>}
 </Card><div className="v3-tip"><ClipboardPlus size={19}/><span>Để đưa công việc vào phiếu, mở kỳ cần chấm ở mục <b>Phiếu chấm điểm</b> rồi tích chọn từ cả hai kho.</span><Link to="/my">Mở phiếu <ArrowRight size={15}/></Link></div>
 {edit&&<PersonalForm row={edit} close={()=>se(null)} done={()=>{sr(x=>x+1);notify('Đã lưu kho cá nhân')}}/>}</>;
}
function PersonalForm({row,close,done}:{row:Row;close:()=>void;done:()=>void}){
 const {refs}=useApp(),[v,sv]=useState<Row>({name:row.name||'',description:row.description||'',productTypeId:row.productTypeId||'',unitPoints:row.unitPoints??'',active:row.active??true,...(row.id?calendarInitial(row):calendarInitial(undefined,row.applyYear))}),a=useAction();
 const set=(k:string,x:any)=>sv(old=>({...old,[k]:x}));
 return <Modal title={row.id?'Chỉnh sửa công việc cá nhân':'Thêm công việc cá nhân'} desc="Thay đổi chỉ áp dụng cho các lần chọn sau; không sửa các phiếu đã tạo." wide onClose={close}><form onSubmit={e=>{e.preventDefault();void a.run(async()=>{const data={...v,unitPoints:Number(v.unitPoints)};await api('/personal-catalog'+(row.id?'/'+row.id:''),row.id?'PATCH':'POST',row.id?{data,revision:row.revision}:data);done();close()})}}><div className="modal-body stack-form">{a.error&&<Alert tone="error">{a.error}</Alert>}<Field label="Tên công việc" required><input value={v.name} onChange={e=>set('name',e.target.value)} required maxLength={300}/></Field><div className="form-grid"><Field label="Loại sản phẩm" required><Select value={v.productTypeId} onChange={x=>set('productTypeId',x)} options={refs.types.filter(t=>t.active||t.id===v.productTypeId).map(t=>({value:t.id,label:t.name}))} required/></Field><Field label="Điểm trên một sản phẩm" required><input type="number" min="0.0001" max="100000" step="0.0001" value={v.unitPoints} onChange={e=>set('unitPoints',e.target.value)} required/></Field></div><Field label="Mô tả (không bắt buộc)"><textarea rows={3} value={v.description} onChange={e=>set('description',e.target.value)}/></Field><CalendarPicker year={v.applyYear} months={v.applyMonths} onYear={x=>set('applyYear',x)} onMonths={x=>set('applyMonths',x)}/><label className="check"><input type="checkbox" checked={v.active} onChange={e=>set('active',e.target.checked)}/> Đang sử dụng (bỏ chọn để lưu trữ)</label></div><FormFooter close={close} busy={a.busy} label="Lưu công việc"/></form></Modal>
}
export function TaskPicker({evalId,revision,close,onAdded}:{evalId:string;revision:string;close:()=>void;onAdded:(r:Row)=>void}){
 const d=useResource<Row[]>('/my-evaluations/'+evalId+'/selection'),[tab,st]=useState('SHARED'),[q,sq]=useState(''),[selected,ss]=useState<Record<string,number>>({}),a=useAction();
 const all=d.data||[],key=(p:Row)=>p.source+':'+p.id,rows=all.filter(p=>p.source===tab&&(p.name+' '+p.productLabel).toLowerCase().includes(q.toLowerCase())),chosen=all.filter(p=>selected[key(p)]!=null);
 return <Modal wide title="Chọn công việc từ kho KPI" desc="Tích công việc từ một hoặc cả hai kho. Phiếu sẽ lưu bản sao riêng và mặc định đạt tối đa." onClose={close}><div className="modal-body stack-form"><div className="v3-picker-tabs"><button className={tab==='SHARED'?'active':''} onClick={()=>st('SHARED')}><Building2 size={18}/> Kho đơn vị <b>{all.filter(p=>p.source==='SHARED').length}</b></button><button className={tab==='PERSONAL'?'active':''} onClick={()=>st('PERSONAL')}><FolderLock size={18}/> Kho cá nhân <b>{all.filter(p=>p.source==='PERSONAL').length}</b></button></div><SearchBox value={q} onChange={sq} placeholder="Tìm công việc"/>{a.error&&<Alert tone="error">{a.error}</Alert>}{d.loading?<Loading/>:d.error?<Alert tone="error">{d.error}</Alert>:!rows.length?<Empty title="Không còn công việc phù hợp" text="Chỉ hiển thị mục còn hiệu lực trong kỳ và chưa có trong phiếu."/>:<div className="v3-picker-list">{rows.map(p=><div key={key(p)} className={'v3-picker-row '+(selected[key(p)]!=null?'selected':'')}><label><input type="checkbox" checked={selected[key(p)]!=null} onChange={e=>ss(old=>{const next={...old};if(e.target.checked)next[key(p)]=1;else delete next[key(p)];return next})}/><div><b>{p.name}</b><small><span className={'v3-type '+taskTone(p.productLabel)}>{p.productLabel}</span> · {p.appliedMonths.map((m:number)=>'T'+m).join(', ')}</small></div></label><strong>{fmt(p.unitPoints)} đ</strong>{selected[key(p)]!=null&&<Field label="SL"><input type="number" min="1" max="100000" value={selected[key(p)]||''} onChange={e=>ss(old=>({...old,[key(p)]:Number(e.target.value)}))}/></Field>}</div>)}</div>}</div><div className="modal-footer v3-picker-footer"><div><b>{chosen.length} công việc</b><small>{fmt(chosen.reduce((n,p)=>n+Number(p.unitPoints)*selected[key(p)],0))} điểm tối đa</small></div><Btn variant="secondary" onClick={close}>Hủy</Btn><Btn disabled={a.busy||!chosen.length||chosen.some(p=>!Number.isInteger(selected[key(p)])||selected[key(p)]<1||selected[key(p)]>100000)} onClick={()=>void a.run(async()=>{const response=await api<Row>('/my-evaluations/'+evalId+'/selection','POST',{revision,items:chosen.map(p=>({source:p.source,id:p.id,revision:p.revision,quantity:selected[key(p)]}))});onAdded(response);close()})}><ClipboardPlus size={17}/> Đưa vào phiếu</Btn></div></Modal>
}
