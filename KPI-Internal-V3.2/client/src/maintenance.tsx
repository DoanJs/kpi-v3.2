import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import {AlarmClock,Archive,ArrowRight,BellRing,CalendarClock,CheckCircle2,Clock3,FileDown,LogOut,RefreshCw,Save,ShieldCheck,Wrench,X} from 'lucide-react';
import {api,User} from './api';
import {Alert,Btn,Field,Loading,useAction} from './ui';
import './maintenance.css';

type Mode='off'|'scheduled'|'active';
type State={revision:string;mode:Mode;phase:Mode;startsAt:number|null;expectedEndAt:number|null;message:string;serverNow:number;received:number};
type Model={state:State|null;error:string;refresh:()=>void;accept:(v:State)=>void};
const Context=createContext<Model>(null!);
const notice='Đề nghị các đồng chí lưu công việc đang thực hiện và sao lưu hồ sơ, tài liệu trước giờ bảo trì.';
const vn=(ms:number)=>new Date(ms+7*3600000).toISOString().slice(0,16);
const instant=(v:string)=>v?Date.parse(v+':00+07:00'):null;
function time(ms:number|null){
 if(!ms)return 'Chưa xác định';
 const [d,h]=vn(ms).split('T');return h+' · '+d.split('-').reverse().join('/');
}
const now=(s:State)=>s.serverNow+Math.max(0,performance.now()-s.received);
const active=(s:State)=>s.phase==='active'||(s.mode==='scheduled'&&now(s)>=Number(s.startsAt));
function remaining(ms:number){
 const n=Math.max(0,Math.ceil(ms/1000));
 const pad=(x:number)=>String(x).padStart(2,'0');
 return (n>=86400?Math.floor(n/86400)+' ngày ':'')+[Math.floor(n/3600)%24,Math.floor(n/60)%60,n%60].map(pad).join(':');
}
function useSchedule(){
 const [state,set]=useState<State|null>(null),[error,fail]=useState('');
 const seq=useRef(0),pending=useRef<AbortController>();
 function accept(v:State){
  ++seq.current;set({...v,received:performance.now()});fail('');
 }
 async function refresh(){
  const id=++seq.current;
  pending.current?.abort();
  const abort=new AbortController();pending.current=abort;
  const timer=window.setTimeout(()=>abort.abort(),10000);
  try{
   const res=await fetch('/api/maintenance',{cache:'no-store',credentials:'same-origin',signal:abort.signal});
   if(id!==seq.current)return;
   if(res.status===401){window.dispatchEvent(new Event('kpi-session-expired'));return}
   if(!res.ok)throw Error();
   const v=await res.json();
   if(!v.revision||!Number.isFinite(v.serverNow)||!['off','scheduled','active'].includes(v.phase))throw Error();
   if(id===seq.current)accept(v);
  }catch{
   if(id===seq.current)fail('Chưa xác minh được lịch bảo trì. Vui lòng kiểm tra kết nối và thử lại.');
  }finally{clearTimeout(timer)}
 }
 useEffect(()=>{
  const check=()=>{if(!document.hidden)void refresh()};
  void refresh();
  const timer=setInterval(check,30000);
  document.addEventListener('visibilitychange',check);
  window.addEventListener('online',check);
  window.addEventListener('kpi-maintenance',check);
  return ()=>{++seq.current;pending.current?.abort();clearInterval(timer);document.removeEventListener('visibilitychange',check);window.removeEventListener('online',check);window.removeEventListener('kpi-maintenance',check)};
 },[]);
 return {state,error,refresh,accept};
}

export function MaintenanceGate({user,logout,children}:React.PropsWithChildren<{user:User;logout:()=>void}>){
 const model=useSchedule(),s=model.state,admin=user.role==='ADMIN';
 const [,tick]=useState(0);
 const opened=useRef(false);

 useEffect(()=>{
  if(!s||s.mode!=='scheduled'||active(s))return;
  const timer=setInterval(()=>tick(n=>n+1),1000);
  return ()=>clearInterval(timer);
 },[s,!!s&&active(s)]);
 const locked=!admin&&(!s||active(s)||!!model.error);
 if(!locked)opened.current=true;
 const signOut=async()=>{try{await api('/auth/logout','POST',{});logout()}catch{window.alert('Chưa thể đăng xuất. Hãy kiểm tra kết nối.')}};
 return <Context.Provider value={model}>
  {opened.current&&<div className={locked?'km-hidden':'km-shell'} aria-hidden={locked}>{children}</div>}
  {locked&&<div className="km-lock">
   {!s&&!model.error?<Loading/>:<section className="km-box" role="alert">
    <div className="km-emblem"><Wrench size={30}/></div>
    <small>KPI NỘI BỘ · ĐÀ NẴNG</small>
    <h1>{s&&active(s)?'Hệ thống đang bảo trì':'Đang kiểm tra kết nối'}</h1>
    {s&&active(s)&&<><p>Chỉ quản trị viên được truy cập trong thời gian bảo trì.</p><ScheduleTimes s={s}/>
    {s.message&&<p>{s.message}</p>}<p>Hệ thống sẽ tự mở lại khi quản trị viên kết thúc bảo trì. Giữ nguyên cửa sổ này nếu có công việc chưa lưu.</p></>}
    {model.error&&<Alert tone="error">{model.error}</Alert>}
    <div className="km-actions"><Btn onClick={model.refresh}><RefreshCw size={16}/>Kiểm tra lại</Btn><Btn variant="secondary" onClick={()=>{if(window.confirm('Đăng xuất có thể làm mất nội dung chưa lưu. Tiếp tục?'))void signOut()}}><LogOut size={16}/>Đăng xuất</Btn></div>
   </section>}
  </div>}
 </Context.Provider>
}
function ScheduleTimes({s}:{s:State}){
 return <div className="km-times"><div><CalendarClock size={17}/> Bắt đầu<strong>{time(s.startsAt)}</strong></div><div><Clock3 size={17}/> Kết thúc dự kiến<strong>{time(s.expectedEndAt)}</strong></div></div>
}
function Warning({s,close}:{s:State;close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const [,redraw]=useState(0);
 useEffect(()=>{const timer=setInterval(()=>redraw(n=>n+1),1000);return ()=>clearInterval(timer)},[]);
 useEffect(()=>{const d=ref.current!;d.showModal();return ()=>d.close()},[]);
 return <dialog className="km-box km-dialog" ref={ref} aria-labelledby="km-title" onCancel={e=>{e.preventDefault();close()}}>
  <button className="km-x" type="button" aria-label="Đóng thông báo" onClick={close}><X size={20}/></button>
  <div className="km-emblem"><BellRing size={28}/></div>
  <small>THÔNG BÁO BẢO TRÌ</small>
  <h2 id="km-title">Hệ thống sắp tạm ngừng truy cập</h2>
  <p>{notice}</p>
  <div className="km-count"><AlarmClock size={20}/>Thời gian còn lại <b>{remaining(Number(s.startsAt)-now(s))}</b></div>
  <ScheduleTimes s={s}/>
  {s.message&&<p className="km-extra">{s.message}</p>}
  <div className="km-step"><Save/> <div><b>Lưu nháp phiếu đang chấm</b><p>Kiểm tra thông báo lưu thành công trước khi rời phiếu.</p></div></div>
  <div className="km-step"><FileDown/> <div><b>Sao lưu hồ sơ, tài liệu</b><p>Vào Báo cáo để tải Word hoặc ZIP các phiếu đã duyệt cuối theo quyền của đồng chí.</p></div></div>
  <Btn onClick={close}>Đã hiểu, tiếp tục làm việc <ArrowRight size={18}/></Btn>
 </dialog>
}
export function MaintenanceBanner({user}:{user:User}){
 const {state:s,error}=useContext(Context);
 const [manual,show]=useState(false),[seen,ack]=useState('');
 if(!s||s.mode==='off')return null;
 const running=active(s),ms=Number(s.startsAt)-now(s),urgent=ms<=300000;
 const key='kpi-maintenance:'+user.id+':'+s.revision+':'+(urgent?'last':'first');
 let read=seen===key;
 try{read=read||sessionStorage.getItem(key)==='1'}catch{}
 function close(){
  try{sessionStorage.setItem(key,'1')}catch{}
  ack(key);show(false);
 }
 return <div className={'km-banner '+(running||urgent?'km-urgent':'')}>
  <BellRing size={20}/><div><b>{running?'Đang bảo trì · Chế độ quản trị':'Bảo trì lúc '+time(s.startsAt)}</b>
  <span>{running?'Chỉ Admin được truy cập.': 'Lưu nháp và sao lưu hồ sơ, tài liệu.'}</span></div>
  {!running&&<><strong>{remaining(ms)}</strong><button onClick={()=>show(true)}>Chi tiết</button></>}
  {!running&&!error&&(manual||(!read&&user.role!=='ADMIN'))&&<Warning key={key} s={s} close={close}/>}
 </div>
}
export function MaintenanceSettings(){
 const {state:s,error,refresh}=useContext(Context);
 if(!s)return error?<Alert tone="error">{error}<Btn onClick={refresh}>Thử lại</Btn></Alert>:<Loading/>;
 return <Editor key={s.revision} s={s}/>;
}
function Editor({s}:{s:State}){
 const {accept,refresh,error}=useContext(Context),a=useAction();
 const [start,setStart]=useState(s.startsAt?vn(s.startsAt):''),[end,setEnd]=useState(s.expectedEndAt?vn(s.expectedEndAt):''),[msg,setMsg]=useState(s.message),[preview,show]=useState(false);
 const running=active(s),off=s.mode==='off';
 useEffect(()=>{
  if(!preview)return;
  const id=setInterval(()=>{if(instant(start)!<=now(s))show(false)},1000);
  return ()=>clearInterval(id);
 },[preview,start,s]);
 const draft={...s,startsAt:instant(start),expectedEndAt:instant(end),message:msg};
 function valid(mode:Mode){
  a.setError('');
  if(mode==='off')return true;
  if(mode==='scheduled'&&(!draft.startsAt||draft.startsAt<=now(s))){a.setError('Chọn giờ bắt đầu trong tương lai.');return false}
  if(end&&(!draft.expectedEndAt||draft.expectedEndAt<=(mode==='scheduled'?Number(draft.startsAt):now(s)))){a.setError('Kiểm tra lại giờ kết thúc dự kiến.');return false}
  return true;
 }
 function save(mode:Mode){
  if(!valid(mode))return;
  if(mode==='active'&&!running&&!window.confirm('Bảo trì ngay sẽ khóa tất cả tài khoản ngoài Admin. Nội dung chưa lưu có thể bị mất. Tiếp tục?'))return;
  if(mode==='off'&&!window.confirm(running?'Kết thúc bảo trì và mở lại hệ thống?':'Hủy lịch bảo trì này?'))return;
  void a.run(async()=>{
   const v=await api<State>('/maintenance','PATCH',{mode,revision:s.revision,startsAt:draft.startsAt,expectedEndAt:draft.expectedEndAt,message:msg});
   accept(v);
  });
 }
 return <section className="km-editor">
  <header><Wrench size={20}/>Bảo trì hệ thống <b>{running?'Đang bảo trì':off?'Chưa có lịch':'Đã lên lịch'}</b></header>
  <div className="km-body">
   <p>Giờ Việt Nam (UTC+7). Khi đến giờ, chỉ Admin được truy cập. Chọn <b>Kết thúc bảo trì</b> để mở lại hệ thống.</p>
   <div className="km-form">
    <Field label="Bắt đầu"><input type="datetime-local" disabled={running||a.busy} value={start} onChange={e=>setStart(e.target.value)}/></Field>
    <Field label="Kết thúc dự kiến"><input type="datetime-local" disabled={a.busy} value={end} onChange={e=>setEnd(e.target.value)}/></Field>
    <Field label="Lời nhắn bổ sung"><textarea maxLength={500} rows={2} disabled={a.busy} value={msg} onChange={e=>setMsg(e.target.value)} placeholder="Ví dụ: Nâng cấp phần mềm KPI nội bộ."/></Field>
   </div>
   <div className="km-default"><Archive size={17}/>{notice}</div>
   {(error||a.error)&&<Alert tone="error">{error||a.error} <Btn variant="secondary" onClick={refresh}>Tải lại lịch</Btn></Alert>}
   <div className="km-actions">
    {!running&&<Btn disabled={a.busy} onClick={()=>save('scheduled')}><CalendarClock size={17}/>{off?'Đặt lịch và thông báo':'Cập nhật lịch'}</Btn>}
    {!running&&<Btn disabled={a.busy} variant="secondary" onClick={()=>{if(valid('scheduled'))show(true)}}><BellRing size={16}/>Xem trước</Btn>}
    <Btn disabled={a.busy} variant="secondary" onClick={()=>save('active')}><Wrench size={16}/>{running?'Cập nhật thông báo':'Bảo trì ngay'}</Btn>
    {!off&&<Btn disabled={a.busy} variant={running?'primary':'secondary'} onClick={()=>save('off')}>{running?<CheckCircle2 size={16}/>:<X size={16}/>}{running?'Kết thúc bảo trì':'Hủy lịch'}</Btn>}
   </div>
   {preview&&<Warning s={draft} close={()=>show(false)}/>}
  </div>
 </section>
}
