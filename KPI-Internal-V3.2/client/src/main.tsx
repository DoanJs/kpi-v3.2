import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {HashRouter,NavLink,Navigate,Route,Routes,useLocation} from 'react-router-dom';
import {ShieldCheck,LayoutDashboard,Users,LibraryBig,CalendarDays,ClipboardCheck,ClipboardList,Inbox,FileText,Settings,Building2,UserRoundCog,LogOut,PanelLeftClose,PanelLeftOpen,LockKeyhole,Menu,CheckCircle2,Eye,EyeOff,ArrowRight,KeyRound,ChevronRight} from 'lucide-react';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import './style.css';
import {api,User,References,roleLabel} from './api';
import {Alert,Btn,Loading,ResourceError,Card,Header,Empty,useAction,Field} from './ui';
import {Context,useApp} from './context';
import {Dashboard,UnitsPage,StaffPage,AccountsPage,SettingsPage} from './management';
import {CatalogPage} from './catalog';
import {MyPage,EvaluationPage,ReviewsPage,ReportsPage} from './evaluation';
import {WorkLibrary} from './library';

function Login({onLogin}:{onLogin:(u:User)=>void}){
 const [username,setUser]=useState(''),[password,setPass]=useState(''),[show,setShow]=useState(false);const action=useAction();
 return <main className="login-page"><section className="login-brand"><div className="login-logo"><ShieldCheck size={34}/><span>KPI NỘI BỘ</span></div><div className="login-hero"><div className="hero-icon"><ClipboardList size={52} strokeWidth={1.5}/></div><h1>Quản lý nhiệm vụ<br/>và đánh giá công tác</h1><p>Quản lý kho công việc, tự đánh giá cá nhân theo tháng, quý, năm và xét duyệt trên hệ thống nội bộ.</p><div className="login-features"><span><CheckCircle2/> Quản lý tập trung</span><span><CheckCircle2/> Phân quyền theo phạm vi</span><span><CheckCircle2/> Hồ sơ và lịch sử rõ ràng</span></div></div><div className="login-footer"><LockKeyhole size={15}/> Hệ thống nội bộ · Dữ liệu tại máy chủ đơn vị</div></section><section className="login-right"><form className="login-form" onSubmit={e=>{e.preventDefault();void action.run(async()=>{const d=await api<{user:User}>('/auth/login','POST',{username,password});onLogin(d.user)})}}><div className="mobile-brand"><ShieldCheck/> KPI Nội bộ</div><div className="login-heading"><h2>Đăng nhập</h2><p>Sử dụng tài khoản được đơn vị cấp.</p></div>{action.error&&<Alert tone="error">{action.error}</Alert>}<Field label="Tên đăng nhập" required><input autoComplete="username" value={username} onChange={e=>setUser(e.target.value)} required placeholder="Nhập tên đăng nhập"/></Field><Field label="Mật khẩu" required><div className="password-field"><input type={show?'text':'password'} autoComplete="current-password" value={password} onChange={e=>setPass(e.target.value)} required placeholder="Nhập mật khẩu"/><button onClick={()=>setShow(x=>!x)} type="button" aria-label={show?'Ẩn mật khẩu':'Hiện mật khẩu'}>{show?<EyeOff size={19}/>:<Eye size={19}/>}</button></div></Field><Btn type="submit" disabled={action.busy} className="login-submit">{action.busy?'Đang đăng nhập...':'Đăng nhập'}<ArrowRight size={18}/></Btn><p className="login-help"><KeyRound size={14}/> Liên hệ quản trị viên nếu cần cấp lại mật khẩu.</p></form></section></main>
}
function App(){const [user,setUser]=useState<User|null>(null),[loading,setLoading]=useState(true);
 useEffect(()=>{api<{user:User}>('/auth/me').then(d=>setUser(d.user)).catch(()=>setUser(null)).finally(()=>setLoading(false));const handler=()=>setUser(null);window.addEventListener('kpi-session-expired',handler);return()=>window.removeEventListener('kpi-session-expired',handler)},[]);
 if(loading)return <div className="center-screen"><Loading/></div>;
 return user?<HashRouter><Shell user={user} logout={()=>setUser(null)}/></HashRouter>:<Login onLogin={setUser}/>;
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
 const contentClass=/^\/(my|reviews)\/[^/]+$/.test(currentPath)?'evaluation-detail-wide':currentPath==='/settings'?'compact-list settings-wide':currentPath==='/reports'?'compact-list report-score-page':currentPath==='/my'?'compact-list my-evaluations-page':currentPath==='/library'?'compact-list work-library-page':currentPath==='/catalog'?'compact-list catalog-page':'';
 const active=nav.find(n=>n.path===loc.pathname)||nav.find(n=>n.path==='/my'&&loc.pathname.startsWith('/my/'));
 const doLogout=async()=>{try{await api('/auth/logout','POST',{});logout()}catch(e:any){setToast(e.message)}};
 if(!refs)return <div className="center-screen">{error?<ResourceError error={error} onRetry={reload}/>:<Loading/>}</div>;
 return <Context.Provider value={{user,refs,reload,notify:setToast}}><div className={'app '+(collapsed?'collapsed':'')}>
  {mobile&&<div className="mobile-backdrop" onClick={()=>setMobile(false)}/>}
  <aside className={'sidebar '+(mobile?'mobile-open':'')}><div className="brand"><div className="brand-mark"><ShieldCheck size={25}/></div><div className="brand-text"><strong>KPI Nội bộ</strong><span>Quản lý công tác</span></div><button className="collapse-btn" onClick={()=>setCollapsed(x=>!x)} aria-label="Thu gọn menu">{collapsed?<PanelLeftOpen size={17}/>:<PanelLeftClose size={17}/>}</button></div><nav>{[...new Set(nav.map(n=>n.group))].map(group=><div className="nav-group" key={group}><div className="nav-label">{group}</div>{nav.filter(n=>n.group===group).map(n=><NavLink to={n.path} end={n.path==='/'} key={n.path} title={n.label} className={({isActive})=>'nav-link '+(isActive?'active':'')}><n.icon size={19} strokeWidth={1.8}/><span>{n.label}</span></NavLink>)}</div>)}</nav><div className="sidebar-foot"><div className="small-avatar">{user.displayName.slice(0,1).toUpperCase()}</div><div className="sidebar-user"><b>{user.displayName}</b><span>{roleLabel(user.role)}</span></div><button title="Đăng xuất" aria-label="Đăng xuất" className="side-logout" onClick={doLogout}><LogOut size={18}/></button></div></aside>
  <div className="workspace"><header className="topbar"><div className="top-left"><button className="icon-btn mobile-toggle" onClick={()=>setMobile(true)} aria-label="Mở menu"><Menu size={23}/></button><span className="crumb-start">Không gian làm việc</span><ChevronRight size={15}/><b>{active?.label||'Chi tiết'}</b></div><div className="top-right"><span className="server-dot"/><span className="server-label">Mạng nội bộ</span><div className="top-avatar">{user.displayName.charAt(0)}</div></div></header><main className={'content '+contentClass}>{error&&<ResourceError error={error} onRetry={reload}/>}<Routes>
   <Route path="/" element={<Dashboard/>}/><Route path="/my" element={<MyPage/>}/><Route path="/my/:id" element={<EvaluationPage/>}/><Route path="/reviews" element={<ReviewsPage/>}/><Route path="/reviews/:id" element={<EvaluationPage review/>}/><Route path="/library" element={<WorkLibrary/>}/>
   {user.role!=='MEMBER'&&<><Route path="/catalog" element={<CatalogPage/>}/><Route path="/staff" element={<StaffPage/>}/><Route path="/units" element={<UnitsPage/>}/></>}
   {user.role==='ADMIN'&&<Route path="/accounts" element={<AccountsPage/>}/>}
   <Route path="/reports" element={<ReportsPage/>}/><Route path="/settings" element={<SettingsPage/>}/><Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes></main></div>
  {toast&&<div className="toast"><CheckCircle2 size={19}/>{toast}</div>}
 </div></Context.Provider>
}
createRoot(document.getElementById('root')!).render(<App/>);
