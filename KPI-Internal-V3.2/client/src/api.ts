export type Row=Record<string,any>;
export type User={id:string;username:string;displayName:string;role:'ADMIN'|'MANAGER'|'MEMBER';staffId:string|null;scopeUnitId:string|null};
export type References={units:Row[];staff:Row[];types:Row[];periods:Row[];scorePolicyReady:boolean};
export const subjects=[{value:'LANH_DAO',label:'Lãnh đạo'},{value:'CHI_HUY',label:'Chỉ huy'},{value:'CBCS',label:'Cán bộ, chiến sĩ'}];
export const subjectLabel=(v:string)=>subjects.find(s=>s.value===v)?.label||v||'—';
export const roleLabel=(v:string)=>({ADMIN:'Quản trị viên',MANAGER:'Quản lý',MEMBER:'Cán bộ'}[v]||v);
export const fmt=(n:any)=>Number(n||0).toLocaleString('vi-VN',{maximumFractionDigits:4});
export const time=(n:any)=>n?new Date(Number(n)).toLocaleString('vi-VN'):'—';
export const monthNumber=(v:string)=>Number(v.replace('-',''));
export const monthString=(v:number)=>v?String(v).slice(0,4)+'-'+String(v).slice(4,6):'';
export const currentMonth=()=>new Date().getFullYear()+'-'+String(new Date().getMonth()+1).padStart(2,'0');
export const statusLabels:Record<string,string>={DRAFT:'Bản nháp',PUBLISHED:'Đã công bố',PLANNING:'Đang lập kế hoạch',OPEN:'Đang mở',CLOSED:'Đã khóa kỳ',SUBMITTED:'Chờ duyệt',UNIT_REVIEWED:'Chờ cấp cuối',LOCKED:'Đã duyệt nội bộ',RETURNED:'Yêu cầu sửa'};
export class ApiError extends Error{status:number;constructor(message:string,status:number){super(message);this.status=status;}}
export async function api<T=any>(path:string,method='GET',body?:unknown):Promise<T>{
 const r=await fetch('/api'+path,{method,credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json',...(method!=='GET'?{'Content-Type':'application/json'}:{})},...(method!=='GET'?{body:JSON.stringify(body??{})}:{})});
 const data=await r.json().catch(()=>({}));
 if(r.status===503&&path!=='/auth/login')window.dispatchEvent(new Event('kpi-maintenance'));
 if(!r.ok){if(r.status===401&&path!=='/auth/login'&&path!=='/auth/me')window.dispatchEvent(new Event('kpi-session-expired'));throw new ApiError(data.message||('Lỗi máy chủ '+r.status),r.status);}
 return data;
}

export async function fetchWord(path:string){
 const mime='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
 const request=(url:string)=>fetch('/api'+url,{credentials:'same-origin',cache:'no-store',headers:{Accept:mime}});
 const isHtml=(r:Response)=>r.headers.get('content-type')?.includes('text/html');
 let r=await request(path);
 // Static-file handlers may intercept requests ending in .docx.
 if(r.status===404||(r.ok&&isHtml(r)))r=await request(path.replace(/export\.docx$/,'export-word'));
 if(r.status===404||(r.ok&&isHtml(r)))throw new ApiError('Không tìm thấy API xuất Word. Kiểm tra /api/health và khởi động lại đúng Backend KPI 3.4.0. Nếu đã đúng phiên bản, kiểm tra chuyển tiếp /api và tải lại phiếu.',404);
 if(!r.ok){
  const data=await r.json().catch(()=>({}));
  if(r.status===401)window.dispatchEvent(new Event('kpi-session-expired'));
  throw new ApiError(data.message||('Không thể tải phiếu: '+r.status),r.status);
 }
 const file=await r.blob();
 if(file.size<22||new DataView(await file.slice(0,4).arrayBuffer()).getUint32(0,true)!==0x04034b50)
  throw new ApiError('Máy chủ trả về dữ liệu không đúng định dạng Word.',502);
 return file;
}
export async function downloadWord(path:string,filename:string){
 saveDownload(await fetchWord(path),filename);
}
export function saveDownload(file:Blob,filename:string){
 const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=filename.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_');document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),10000);
}
export const wordFileName=(e:Row,period:Row)=>'KPI - '+e.staffNameSnapshot+' - '+(period?.label||'Đánh giá')+'.docx';
