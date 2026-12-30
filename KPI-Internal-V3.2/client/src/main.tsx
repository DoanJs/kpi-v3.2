import {MaintenanceGate,MaintenanceBanner,MaintenanceSettings} from './maintenance';
import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {HashRouter,NavLink,Navigate,Route,Routes,useLocation} from 'react-router-dom';
import {ShieldCheck,LayoutDashboard,Users,LibraryBig,CalendarDays,ClipboardCheck,ClipboardList,Inbox,FileText,Settings,Building2,UserRoundCog,LogOut,PanelLeftClose,PanelLeftOpen,LockKeyhole,Menu,CheckCircle2,Eye,EyeOff,ArrowRight,KeyRound,ChevronRight} from 'lucide-react';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import './style.css';
import './login.css';
import {MapPin,UserRound,Server} from 'lucide-react';
import {api,User,References,roleLabel} from './api';
import {Alert,Btn,Loading,ResourceError,Card,Header,Empty,useAction,Field} from './ui';
import {Context,useApp} from './context';
import {Dashboard,UnitsPage,StaffPage,AccountsPage,SettingsPage} from './management';
import {CatalogPage} from './catalog';
import {MyPage,EvaluationPage,ReviewsPage,ReportsPage} from './evaluation';
import {WorkLibrary} from './library';

function KpiMark(){
 return <svg viewBox="0 0 88 88" aria-hidden="true" className="dn-crest">
  <defs>
   <linearGradient id="dn-gold" x2="0.4" y2="1"><stop stopColor="#fff3b3"/><stop offset=".55" stopColor="#f2b944"/><stop offset="1" stopColor="#ffe493"/></linearGradient>
   <g id="dn-sprig">
    <path d="M42 78 Q3 66 13 25" stroke="currentColor" strokeWidth="2" fill="none"/>
    <path d="M13 35Q7 24 17 14Q19 27 13 35M11 45Q0 40 4 28Q11 34 11 45M14 56Q2 52 3 41Q12 46 14 56M20 66Q8 64 6 54Q17 57 20 66M30 74Q16 75 13 66Q24 67 30 74M41 78Q30 85 22 77Q31 74 41 78"/>
   </g>
  </defs>
  <g fill="url(#dn-gold)" color="#ffcf68"><use href="#dn-sprig"/><use href="#dn-sprig" transform="translate(88 0) scale(-1 1)"/></g>
  <path d="M44 6L70 17V39Q70 60 44 73Q18 60 18 39V17Z" fill="url(#dn-gold)"/>
  <path d="M44 10L66 20V39Q66 57 44 68Q22 57 22 39V20Z" fill="#a41928" stroke="#722023"/>
  <path d="M44 21L48 33H61L50.5 41L54.5 53L44 45.5L33.5 53L37.5 41L27 33H40Z" fill="url(#dn-gold)"/>
  <path d="M34 55L44 61L54 55" stroke="#ffda72" strokeWidth="2" fill="none"/>
 </svg>
}
function Login({onLogin}:{onLogin:(u:User)=>void}){
 const [username,setUser]=useState(''),[password,setPass]=useState(''),[show,setShow]=useState(false);const action=useAction();
 return <main className="dn-login">
  <section className="dn-city">
   <div className="dn-brand"><KpiMark/><div><strong>Công an thành phố Đà Nẵng</strong><span>Hệ thống KPI nội bộ</span></div></div>
   <h1>Quản lý nhiệm vụ<br/><span>và đánh giá công tác</span></h1>
   <div className="dn-location"><MapPin size={16}/>Cầu Rồng <i/> Đà Nẵng</div>
  </section>
  <section className="dn-access">
   <form onSubmit={e=>{e.preventDefault();void action.run(async()=>{const d=await api<{user:User}>('/auth/login','POST',{username,password});onLogin(d.user)})}}>
    <div className="dn-symbol"><ShieldCheck size={33} strokeWidth={1.8}/></div>
    <h2>Đăng nhập</h2>
    <p>Sử dụng tài khoản được đơn vị cấp.</p>
    {action.error&&<div role="alert"><Alert tone="error">{action.error}</Alert></div>}
    <label htmlFor="dn-user">Tên đăng nhập</label>
    <div className="dn-field"><UserRound size={20}/><input id="dn-user" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={e=>setUser(e.target.value)} required placeholder="Nhập tên đăng nhập"/></div>
    <label htmlFor="dn-pass">Mật khẩu</label>
    <div className="dn-field"><LockKeyhole size={19}/><input id="dn-pass" name="password" type={show?'text':'password'} autoComplete="current-password" value={password} onChange={e=>setPass(e.target.value)} required placeholder="Nhập mật khẩu"/><button onClick={()=>setShow(x=>!x)} type="button" aria-label={show?'Ẩn mật khẩu':'Hiện mật khẩu'} aria-pressed={show}>{show?<EyeOff size={20}/>:<Eye size={20}/>}</button></div>
    <button type="submit" disabled={action.busy} className="dn-submit">{action.busy?'Đang đăng nhập…':'Đăng nhập'}<ArrowRight size={20}/></button>
    <p className="dn-support"><KeyRound size={16}/>Liên hệ quản trị viên nếu cần cấp lại mật khẩu.</p>
   </form>
   <footer><Server size={15}/> Hệ thống nội bộ <i/> Máy chủ đơn vị</footer>
  </section>
 </main>
}
function App(){const [user,setUser]=useState<User|null>(null),[loading,setLoading]=useState(true);
 useEffect(()=>{api<{user:User}>('/auth/me').then(d=>setUser(d.user)).catch(()=>setUser(null)).finally(()=>setLoading(false));const handler=()=>setUser(null);window.addEventListener('kpi-session-expired',handler);return()=>window.removeEventListener('kpi-session-expired',handler)},[]);
 if(loading)return <div className="center-screen"><Loading/></div>;
 return user?<HashRouter><MaintenanceGate key={user.id} user={user} logout={()=>setUser(null)}><Shell user={user} logout={()=>setUser(null)}/></MaintenanceGate></HashRouter>:<Login onLogin={setUser}/>;
}
const navigation=[
 {path:'/',label:'Tổng quan',icon:LayoutDashboard,group:'Làm việc',manage:false},
 {path:'/my',label:'Phiếu chấm điểm',icon:ClipboardCheck,group:'Làm việc',manage:false},
 {path:'/library',label:'Kho KPI của tôi',icon:LibraryBig,group:'Làm việc',manage:false,staff:true},
 {path:'/reviews',label:'Xét duyệt',icon:Inbox,group:'Làm việc',manage:false},
 {path:'/catalog',label:'Quản lý kho đơn vị',icon:LibraryBig,group:'Quản lý',manage:true},
 {path:'/staff',label:'Cán bộ',icon:Users,group:'Tổ chức',manage:true},
 {path:'/units',label:'Đơn vị, tổ công tác',icon:Building2,group:'Tổ chức',manage:true},
 {path:'/accounts',label:'Tài khoản',icon:UserRoundCog,group:'Tổ chức',admin:true},
 {path:'/reports',label:'Báo cáo',icon:FileText,group:'Hệ thống',manage:false},
 {path:'/settings',label:'Cài đặt',icon:Settings,group:'Hệ thống',manage:false},
];
function Shell({user,logout}:{user:User;logout:()=>void}){
 const [refs,setRefs]=useState<References|null>(null),[error,setError]=useState(''),[collapsed,setCollapsed]=useState(false),[mobile,setMobile]=useState(false),[toast,setToast]=useState('');const loc=useLocation();
 const reload=()=>{setError('');api<References>('/references').then(setRefs).catch(e=>setError(e.message))};useEffect(reload,[]);
 useEffect(()=>{setMobile(false);window.scrollTo(0,0)},[loc.pathname]);useEffect(()=>{if(toast){const t=setTimeout(()=>setToast(''),3500);return()=>clearTimeout(t)}},[toast]);
 const nav=navigation.filter(n=>(!n.manage||user.role!=='MEMBER')&&(!n.admin||user.role==='ADMIN')&&(!n.staff||user.staffId));
 const currentPath=loc.pathname.replace(/\/+$/,'');
 const contentClass=(currentPath===''||currentPath==='/reviews')?'compact-list':/^\/(my|reviews)\/[^/]+$/.test(currentPath)?'evaluation-detail-wide':currentPath==='/settings'?'compact-list settings-wide':currentPath==='/reports'?'compact-list report-score-page':currentPath==='/my'?'compact-list my-evaluations-page':currentPath==='/library'?'compact-list work-library-page':currentPath==='/catalog'?'compact-list catalog-page':'';
 const active=nav.find(n=>n.path===loc.pathname)||nav.find(n=>n.path==='/my'&&loc.pathname.startsWith('/my/'));
 const doLogout=async()=>{try{await api('/auth/logout','POST',{});logout()}catch(e:any){setToast(e.message)}};
 if(!refs)return <div className="center-screen">{error?<ResourceError error={error} onRetry={reload}/>:<Loading/>}</div>;
 return <Context.Provider value={{user,refs,reload,notify:setToast}}><div className={'app '+(collapsed?'collapsed':'')}>
  {mobile&&<div className="mobile-backdrop" onClick={()=>setMobile(false)}/>}
  <aside className={'sidebar '+(mobile?'mobile-open':'')}><div className="brand"><div className="brand-mark"><ShieldCheck size={25}/></div><div className="brand-text"><strong>KPI Nội bộ</strong><span>Quản lý công tác</span></div><button className="collapse-btn" onClick={()=>setCollapsed(x=>!x)} aria-label="Thu gọn menu">{collapsed?<PanelLeftOpen size={17}/>:<PanelLeftClose size={17}/>}</button></div><nav>{[...new Set(nav.map(n=>n.group))].map(group=><div className="nav-group" key={group}><div className="nav-label">{group}</div>{nav.filter(n=>n.group===group).map(n=><NavLink to={n.path} end={n.path==='/'} key={n.path} title={n.label} className={({isActive})=>'nav-link '+(isActive?'active':'')}><n.icon size={19} strokeWidth={1.8}/><span>{n.label}</span></NavLink>)}</div>)}</nav><div className="sidebar-foot"><div className="small-avatar">{user.displayName.slice(0,1).toUpperCase()}</div><div className="sidebar-user"><b>{user.displayName}</b><span>{roleLabel(user.role)}</span></div><button title="Đăng xuất" aria-label="Đăng xuất" className="side-logout" onClick={doLogout}><LogOut size={18}/></button></div></aside>
  <div className="workspace"><header className="topbar"><div className="top-left"><button className="icon-btn mobile-toggle" onClick={()=>setMobile(true)} aria-label="Mở menu"><Menu size={23}/></button><span className="crumb-start">Không gian làm việc</span><ChevronRight size={15}/><b>{active?.label||'Chi tiết'}</b></div><div className="top-right"><span className="server-dot"/><span className="server-label">Mạng nội bộ</span><div className="top-avatar">{user.displayName.charAt(0)}</div></div></header><MaintenanceBanner user={user}/><main className={'content '+contentClass}>{error&&<ResourceError error={error} onRetry={reload}/>}<Routes>
   <Route path="/" element={<Dashboard/>}/><Route path="/my" element={<MyPage/>}/><Route path="/my/:id" element={<EvaluationPage/>}/><Route path="/reviews" element={<ReviewsPage/>}/><Route path="/reviews/:id" element={<EvaluationPage review/>}/><Route path="/library" element={<WorkLibrary/>}/>
   {user.role!=='MEMBER'&&<><Route path="/catalog" element={<CatalogPage/>}/><Route path="/staff" element={<StaffPage/>}/><Route path="/units" element={<UnitsPage/>}/></>}
   {user.role==='ADMIN'&&<Route path="/accounts" element={<AccountsPage/>}/>}
   <Route path="/reports" element={<ReportsPage/>}/><Route path="/settings" element={<><SettingsPage/>{user.role==='ADMIN'&&<MaintenanceSettings/>}</>}/><Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes></main></div>
  {toast&&<div className="toast"><CheckCircle2 size={19}/>{toast}</div>}
 </div></Context.Provider>
}
createRoot(document.getElementById('root')!).render(<App/>);
