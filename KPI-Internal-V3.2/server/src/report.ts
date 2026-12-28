// Word export uses editable OOXML tables and a small ZIP writer (no new packages).
import {officialTemplates} from './official-templates';
import {deflateRawSync} from 'node:zlib';
import {scoreProfessional,standardDraft} from './domain';
import {breakdownForDraft,ScoreEntry} from './score-breakdown';
import type {Row} from './store';

const xml=(value:unknown)=>String(value??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const number=(x:any)=>x==null?'—':Number(x).toLocaleString('vi-VN',{maximumFractionDigits:4});
const entry=(entries:ScoreEntry[],group:string,dimension:'quality'|'progress')=>entries.filter(x=>x.group===group).map(x=>{
 const name=x.description||(group==='NEGATIVE'?(dimension==='quality'?'Chỉnh sửa':'Chậm tiến độ'):(Number(x.percent)>100?(dimension==='quality'?'Vượt mức':'Vượt tiến độ'):'Đảm bảo'));
 return name+' '+number(x.quantity)+(x.percent===100?'':' (tính '+number(x.percent)+'% số điểm)');
}).join('\n');
const crcTable=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function crc32(buf:Buffer){let crc=0xffffffff;for(const b of buf)crc=crcTable[(crc^b)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;}
function zip(files:Record<string,string|Buffer>){
 const chunks:Buffer[]=[],directory:Buffer[]=[];let offset=0;
 for(const [path,contents] of Object.entries(files)){
  const name=Buffer.from(path),raw=typeof contents==='string'?Buffer.from(contents):contents,packed=deflateRawSync(raw),crc=crc32(raw);
  const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt16LE(8,8);local.writeUInt32LE(crc,14);local.writeUInt32LE(packed.length,18);local.writeUInt32LE(raw.length,22);local.writeUInt16LE(name.length,26);
  const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(8,10);central.writeUInt32LE(crc,16);central.writeUInt32LE(packed.length,20);central.writeUInt32LE(raw.length,24);central.writeUInt16LE(name.length,28);central.writeUInt32LE(offset,42);
  chunks.push(local,name,packed);directory.push(central,name);offset+=30+name.length+packed.length;
 }
 const dir=Buffer.concat(directory),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(dir.length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...chunks,dir,end]);
}
function reportPeriod(period:{kind?:string;month?:number;year:number}){
 if(period.kind==='YEAR')return {title:'năm '+period.year,unit:'năm'};
 const month=Number(period.month);
 if(!Number.isInteger(month)||month<1||month>12)throw new Error('Kỳ đánh giá thiếu tháng hợp lệ');
 if(period.kind==='QUARTER')return {title:'quý '+Math.ceil(month/3)+' - năm '+period.year,unit:'quý'};
 return {title:'tháng '+String(month).padStart(2,'0')+' năm '+period.year,unit:'tháng'};
}

export function buildKpiDocx(d:any,snapshot:any,history:Row[]){
 const e=d.evaluation,lead=e.subjectType!=='CBCS',sections=snapshot.sections||d.sections,criteria=snapshot.criteria||d.criteria,answers=snapshot.answers,tasks=snapshot.tasks,drafts=snapshot.drafts,management=snapshot.management,result=snapshot.result;
 const professional=snapshot.professional||scoreProfessional(tasks,drafts,management,lead);
 if(!snapshot.professional&&!snapshot.thresholds)professional.ratios=professional.ratios.map((n:number)=>Math.min(1,n));
 const template=officialTemplates[lead?1:0], fields:Record<string,unknown>={};
 const blank='........................................................';
 const put=(key:string,value:unknown)=>{fields[key]=value??'';};
 const start=history.map(h=>h.action).lastIndexOf('SUBMIT');
 const cycle=history.slice(Math.max(0,start)),submission=cycle.find(h=>h.action==='SUBMIT');
 const self=submission?JSON.parse(submission.snapshot).result:null;
 const final=cycle.filter(h=>h.action==='APPROVE').slice(-1)[0];
 const date=new Date(Number(final?.createdAt||Date.now()));
 const dateParts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric'}).format(date).split('/');
 const period=reportPeriod(d.period);
 Object.assign(fields,{YEAR_TITLE:'Tiêu chí chung và tiêu chí thực hiện nhiệm vụ công tác chuyên môn đối với cá nhân '+period.title,NAME:'Họ và tên: '+e.staffNameSnapshot,RANK_POSITION:'Cấp bậc: '+(e.rankSnapshot||'')+'; Chức vụ: '+(e.positionSnapshot||''),UNIT:'Đơn vị công tác: '+e.unitNameSnapshot,SPECIALTY:'Chức danh chuyên môn, nghiệp vụ: '+(e.specialtySnapshot||''),UNIT_NAME:e.unitNameSnapshot,DATE:'Đà Nẵng, ngày '+dateParts[0]+' tháng '+dateParts[1]+' năm '+dateParts[2],GENERAL:number(result.general),BASE:number(professional.base),QTY:number(professional.quantity),QUALITY:number(professional.quality),PROGRESS:number(professional.progress),R0:number(professional.ratios[0]),R1:number(professional.ratios[1]),R2:number(professional.ratios[2]),KPI:'KPI = ('+professional.ratios.map((x:number)=>number(x)).join('+')+')/'+professional.ratios.length+'*100 = '+number(result.kpi)+'.',TOTAL:'Điểm dùng trong đánh giá, xếp loại cá nhân = '+number(result.general)+'+'+number(result.kpi)+'*0,7 = '+number(result.calculatedTotal??result.total)+'.',SELF:'Tự đề xuất mức xếp loại chất lượng: '+(self?.rating||blank),SIGN1:e.staffNameSnapshot});
 const expected=lead?['1.1','1.2','1.3','1.4','1.5','1.6','1.7','1.8','1.9','2.1','2.2','2.3','2.4','3.1','3.2','3.3','3.4']:['1.1','1.2','1.3','1.4','1.5','1.6','1.7','1.8','1.9','1.10','2.1','2.2','2.3','2.4','3.1'];
 for(const [si,section] of sections.entries()){
  const items=criteria.filter((c:Row)=>c.sectionId===section.id);
  for(const [i,c] of items.entries()){
   const key=String(c.printedLabel||`${si+1}.${i+1}`);const a=answers.find((x:Row)=>x.itemId===c.id);
   if(!expected.includes(key))throw new Error('Tiêu chí không khớp mẫu chính thức: '+key);
   put('C_'+key+'_PASS',a?.answer==='PASS'?'X':'');put('C_'+key+'_FAIL',a?.answer==='FAIL'?'X':'');put('C_'+key+'_POINT',a?.answer==='PASS'?number(c.maxPoints):a?.answer==='FAIL'?'0':'');put('C_'+key+'_NOTE',a?.note||'');
  }
 }
 for(const key of expected)if(!Object.prototype.hasOwnProperty.call(fields,'C_'+key+'_POINT'))throw new Error('Thiếu tiêu chí theo mẫu chính thức: '+key);
 const two=Number(e.approvalLevels)===2;
 for(const part of [2,3]){
  const level=part===2?(two?1:0):two?2:1;
  const h=cycle.find(x=>x.action==='APPROVE'&&Number(x.level)===level),mark=h?JSON.parse(h.snapshot).result:null;
  put('P'+part+'_SCORE','- Chấm điểm: '+(mark?number(mark.total):blank));put('P'+part+'_RATING','- Đề xuất mức xếp loại: '+(mark?.rating||blank));put('P'+part+'_OBJECTIVES','- Mức độ đáp ứng đối với các mục tiêu, nhiệm vụ then chốt (nhóm 1, 2, 3): '+(mark?.objectives||blank));put('SIGN'+part,h?.actorName||'');
 }
 const replace=(source:string,values:Record<string,unknown>)=>source.replace(/@@([A-Z0-9_.]+)@@/g,(_,key)=>{if(!Object.prototype.hasOwnProperty.call(values,key))throw new Error('Thiếu trường mẫu: '+key);return xml(values[key]).replace(/\r?\n/g,'</w:t><w:br/><w:t xml:space="preserve">');});
 const rows=tasks.map((t:Row,i:number)=>{
  const draft=drafts.find((x:Row)=>x.assignmentId===t.id)||standardDraft(Number(t.quantity)),b=breakdownForDraft(draft),line=professional.lines.find((x:Row)=>x.id===t.id);
  const vals=[i+1,t.taskName,t.productLabel,number(t.unitPoints),number(t.quantity),number(line.planned),number(draft.completedQty),number(line.quantity),entry(b.quality,'POSITIVE','quality'),entry(b.quality,'NEGATIVE','quality'),number(line.quality),entry(b.progress,'POSITIVE','progress'),entry(b.progress,'NEGATIVE','progress'),number(line.progress),draft.note||''];
  return replace(template.row,Object.fromEntries(vals.map((v,j)=>['TASK_'+j,v])));
 }).join('');
 const marker='@@TASK_ROWS@@';
 // In both official templates the period unit in the introduction is a standalone run.
 // Change the template before merging any names, notes or task descriptions.
 const document=template.document.replace('<w:t>năm</w:t>','<w:t>'+period.unit+'</w:t>');
 const finalDocument=document.split(marker).map(part=>replace(part,fields)).join(rows);
 const files:Record<string,string|Buffer>=Object.fromEntries(Object.entries(template.parts).map(([k,v])=>[k,Buffer.from(v,'base64')]));
 files['word/document.xml']=finalDocument;return zip(files);
}
