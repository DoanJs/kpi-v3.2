import React,{useState} from 'react';
import {Medal,BriefcaseBusiness,Save,RotateCcw} from 'lucide-react';
import {api} from './api';
import {useApp} from './context';
import {Alert,Btn,Loading,ResourceError,useAction,useResource} from './ui';
import './staff-profile.css';

type Profile={revision:string;rankName:string;positionName:string};
export function StaffProfile(){
 const [version,refresh]=useState(0);
 const profile=useResource<Profile>('/auth/profile',version);
 const retry=()=>refresh(v=>v+1);
 if(profile.loading)return <Loading/>;
 if(profile.error||!profile.data?.revision)return <ResourceError error={profile.error||'Không tải được hồ sơ cán bộ.'} onRetry={retry}/>;
 return <ProfileFields initial={profile.data} retry={retry}/>;
}
function ProfileFields({initial,retry}:{initial:Profile;retry:()=>void}){
 const {notify,reload}=useApp(),action=useAction();
 const [saved,setSaved]=useState(initial),[rank,setRank]=useState(initial.rankName),[position,setPosition]=useState(initial.positionName);
 const dirty=rank.trim()!==saved.rankName||position.trim()!==saved.positionName;
 function restore(p:Profile){
  setRank(p.rankName);setPosition(p.positionName);action.setError('');
 }
 return <form className="sp-form" onSubmit={e=>{
  e.preventDefault();
  if(!dirty)return;
  void action.run(async()=>{
   const p=await api<Profile>('/auth/profile','PATCH',{revision:saved.revision,rankName:rank.trim(),positionName:position.trim()});
   if(!p.revision)throw Error('Chưa xác nhận được thay đổi. Hãy tải lại hồ sơ.');
   setSaved(p);restore(p);reload();notify('Đã lưu cấp bậc và chức vụ');
  });
 }}>
  <div className="sp-fields">
   <label><span><Medal size={17}/>Cấp bậc</span><input placeholder="Ví dụ: Đại úy" maxLength={100} value={rank} disabled={action.busy} onChange={e=>setRank(e.target.value)}/></label>
   <label><span><BriefcaseBusiness size={17}/>Chức vụ</span><input placeholder="Ví dụ: Đội trưởng" maxLength={150} value={position} disabled={action.busy} onChange={e=>setPosition(e.target.value)}/></label>
  </div>
  <p>Cả hai trường đều không bắt buộc. Thông tin đã lưu sẽ áp dụng cho phiếu tạo mới.</p>
  {action.error&&<Alert tone="error">{action.error} <Btn variant="secondary" onClick={retry}>Tải lại hồ sơ</Btn></Alert>}
  <div className="sp-actions">{dirty&&<Btn variant="secondary" disabled={action.busy} onClick={()=>restore(saved)}><RotateCcw size={15}/>Hoàn tác</Btn>}
   <Btn type="submit" disabled={!dirty||action.busy}><Save size={16}/>{action.busy?'Đang lưu…':'Lưu thông tin'}</Btn>
  </div>
 </form>
}
