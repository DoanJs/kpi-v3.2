import React,{useState} from 'react';
import {FileArchive,Files,LoaderCircle,RotateCcw} from 'lucide-react';
import {fetchWord,Row,saveDownload,wordFileName} from './api';
import {Alert,Btn,useAction} from './ui';
import './report-zip.css';

export function useReportZip(rows:Row[],path:string,action:ReturnType<typeof useAction>){
 const [ids,setIds]=useState<Set<string>>(new Set());
 const [failed,setFailed]=useState<Row[]>([]);
 const [progress,setProgress]=useState('');
 const selected=rows.filter(e=>ids.has(e.id));
 const all=!!rows.length&&selected.length===rows.length;
 function select(next=new Set<string>()){
  setIds(next);setFailed([]);setProgress('');action.setError('');
 }
 function batch(list:Row[]){
  if(!list.length)return;
  void action.run(async()=>{
   setFailed([]);setProgress('Đang chuẩn bị ZIP…');
   const {zipSync}=await import('fflate');
   const files:Record<string,Uint8Array>={},missed:Row[]=[];
   let bytes=0;
   for(const [i,row] of list.entries()){
    setProgress('Đang tải phiếu '+(i+1)+'/'+list.length);
    try{
     const file=await fetchWord(path+encodeURIComponent(row.id)+'/export.docx');
     const name=wordFileName(row,row.period).slice(0,-5).replace(/[^\p{L}\p{M}\p{N} ._()-]/gu,'-').slice(0,140);
     files[String(i+1).padStart(4,'0')+' - '+name+'.docx']=new Uint8Array(await file.arrayBuffer());
     bytes+=file.size;
    }catch(e:any){
     if(e.status===401)throw e;
     missed.push(row);
    }
    if(bytes>200*1024*1024||i>=65533)throw Error('Tệp quá lớn. Hãy chọn ít phiếu hơn mỗi lần tải.');
   }
   const count=list.length-missed.length;
   if(count){
    const zip=zipSync(files,{level:0});
    const prefix=path==='/reviews/'?'da-duyet':'ca-nhan';
    saveDownload(new Blob([new Uint8Array(zip)],{type:'application/zip'}),'KPI-'+prefix+'-'+count+'-phieu.zip');
   }
   setProgress(count?'Đã tạo ZIP gồm '+count+'/'+list.length+' phiếu.':'Không tạo được ZIP.');
   setFailed(missed);
  });
 }
 function checkbox(e:Row){
  return <input className="report-zip-check" type="checkbox" aria-label={'Chọn '+e.staffNameSnapshot+' · '+e.period?.label} checked={ids.has(e.id)} disabled={action.busy} onChange={ev=>{
   const next=new Set(ids);
   if(ev.target.checked)next.add(e.id);else next.delete(e.id);
   select(next);
  }}/>;
 }
 function toolbar(total:number){
  return <>
   <div className="report-zip-bar">
    <strong><Files size={17}/>Hiển thị {rows.length}/{total} phiếu</strong>
    <label><input className="report-zip-check" type="checkbox" checked={all} ref={el=>{if(el)el.indeterminate=!!selected.length&&!all}} disabled={action.busy||!rows.length} onChange={()=>select(all?new Set():new Set(rows.map(e=>e.id)))}/>Chọn tất cả</label>
    <Btn disabled={action.busy||!rows.length} onClick={()=>batch(selected.length?selected:rows)}><FileArchive size={18}/>{selected.length?'Tải ZIP đã chọn':'Tải ZIP theo bộ lọc'} ({selected.length||rows.length})</Btn>
   </div>
   {progress&&!action.error&&<p className="report-zip-progress" role="status">{action.busy&&<LoaderCircle size={16}/>}{progress}</p>}
   {!!failed.length&&<Alert tone="warning"><div>Chưa tải được {failed.length} phiếu. {failed.map(x=>x.staffNameSnapshot+' · '+x.period?.label).join(', ')} <Btn disabled={action.busy} variant="secondary" onClick={()=>batch(failed)}><RotateCcw size={15}/>Thử lại các phiếu lỗi</Btn></div></Alert>}
  </>;
 }
 return {toolbar,checkbox,clear:()=>select()};
}
