import type {Row} from './store';
import {breakdownForDraft,dimensionPoints} from './score-breakdown';
import {standardDraft} from './domain';

type Cell={group:string;title:string;field:string;text:string;points?:number};
const fmt=(v:number)=>v.toLocaleString('vi-VN',{maximumFractionDigits:4});
const num=(v:unknown)=>v==null||!Number.isFinite(Number(v))?undefined:Number(v);

// Keep snapshots on the server. Only expose differences in displayed fields.
function cells(s:Row){
 const map=new Map<string,Cell>();
 function group(id:string,group:string,title:string){
  return (field:string,value:unknown,points?:number)=>{
   const text=String(value??'');
   if(text||points!=null)map.set(JSON.stringify([group,id,field]),{group,title,field,text,points});
  };
 }
 const drafts=new Map<string,Row>((s.drafts||[]).map((x:Row)=>[x.assignmentId,x]));
 const lines=new Map<string,Row>((s.professional?.lines||[]).map((x:Row)=>[x.id,x]));
 for(const task of s.tasks||[]){
  const add=group(task.id,'Nhiệm vụ',task.taskName);
  const draft=drafts.get(task.id)??standardDraft(Number(task.quantity));
  const b=breakdownForDraft(draft),unit=Number(task.unitPoints),line=lines.get(task.id);
  add('Tên nhiệm vụ',task.taskName);
  add('Sản phẩm',task.productLabel);
  add('Điểm mỗi sản phẩm',unit);
  add('Số lượng đăng ký',task.quantity);
  add('Hoàn thành',draft.completedQty+' / '+task.quantity+' SP',num(line?.quantity)??num(draft.completedQty*unit));
  for(const k of ['quality','progress'] as const){
   const quality=k==='quality';
   const description=b[k].map(x=>{
    const label=x.group==='NEGATIVE'?(quality?'Thiếu sót / chỉnh sửa':'Chậm tiến độ'):(quality?'Đảm bảo / vượt mức':'Đảm bảo / vượt tiến độ');
    return label+' · '+x.quantity+' × '+(x.percent==null?'—':fmt(x.percent)+'%')+(x.description?' · '+x.description:'');
   }).sort().join('\n');
   add(quality?'Chất lượng':'Tiến độ',description,num(line?.[k])??num(dimensionPoints(b[k],unit)));
  }
  add('Ghi chú',draft.note);
 }
 const answers=new Map<string,Row>((s.answers||[]).map((x:Row)=>[x.itemId,x]));
 for(const c of s.criteria||[]){
  const a=answers.get(c.id);
  const add=group(c.id,'Tiêu chí chung',(c.printedLabel?c.printedLabel+' · ':'')+c.description);
  add('Đánh giá',a?.answer==='PASS'?'Đạt':a?.answer==='FAIL'?'Không đạt':'Chưa chấm',a?.answer==='PASS'?num(c.maxPoints):a?.answer==='FAIL'?0:undefined);
  add('Ghi chú',a?.note);
 }
 const m=s.management;
 const management=group('management','Quản lý','Kết quả quản lý');
 management('Số hoàn thành',m?.passed);management('Tổng số',m?.total);management('Ghi chú',m?.note);
 const result=s.result;
 const add=group('result','Tổng hợp','Kết quả đánh giá');
 add('Điểm tiêu chí chung','',num(result.general));
 add('KPI',result.kpi==null?'':fmt(result.kpi)+'%');
 add('Điểm theo công thức','',num(result.calculatedTotal??result.total));
 add('Điểm ghi nhận','',num(result.total));
 add('Xếp loại',result.rating);
 return map;
}

export function scoreHistory(logs:Row[]){
 let submitted:ReturnType<typeof cells>|undefined;
 let prev:ReturnType<typeof cells>|undefined;
 return logs.map(({snapshot,...event})=>{
  if(event.action==='SUBMIT')submitted=undefined;
  const s=JSON.parse(snapshot);
  const base={...event,result:s.result};
  if(event.action==='RETURN')return {...base,comparison:'return'};
  if(!s.result||![s.criteria,s.answers,s.tasks,s.drafts].every(Array.isArray)){
   prev=undefined;
   return {...base,comparison:'missing'};
  }
  let next:ReturnType<typeof cells>;
  try{next=cells(s)}catch{prev=undefined;return {...base,comparison:'missing'}}
  if(event.action==='SUBMIT')submitted=next;
  const before=prev;prev=next;
  if(!before)return {...base,comparison:'base'};
  const changes=compare(before,next);
  const fromSelf=event.action==='APPROVE'&&submitted&&submitted!==before?compare(submitted,next):undefined;
  return {...base,comparison:'diff',changes,fromSelf};
 });
}

function compare(before:Map<string,Cell>,next:Map<string,Cell>){
  const changes=[];
  const usesFormula=(m:Map<string,Cell>)=>{
   const get=(field:string)=>m.get(JSON.stringify(['Tổng hợp','result',field]))?.points;
   return get('Điểm theo công thức')===get('Điểm ghi nhận');
  };
  const hideFormula=usesFormula(before)&&usesFormula(next);
  for(const key of new Set([...before.keys(),...next.keys()])){
   const a=before.get(key),b=next.get(key);
   if(a?.text===b?.text&&a?.points===b?.points)continue;
   const {title,field,group}=(b??a)!;
   if(hideFormula&&field==='Điểm theo công thức')continue;
   const display=(x?:Cell)=>x?{text:x.text,points:x.points}:null;
   changes.push({title,field,group,before:display(a),after:display(b)});
  }
  return changes;
}
