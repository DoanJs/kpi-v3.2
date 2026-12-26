// Word export uses editable OOXML tables and a small ZIP writer (no new packages).
import {deflateRawSync} from 'node:zlib';
import {scoreProfessional,standardDraft} from './domain';
import {breakdownForDraft,ScoreEntry} from './score-breakdown';
import type {Row} from './store';

const xml=(value:unknown)=>String(value??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const number=(x:any)=>x==null?'—':Number(x).toLocaleString('vi-VN',{maximumFractionDigits:4});
const fmtDate=(x:any)=>new Date(Number(x)).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
const p=(value:unknown,opts:{bold?:boolean;size?:number;align?:string;italic?:boolean}={})=>
 '<w:p><w:pPr>'+(opts.bold&&(opts.size||22)>=24?'<w:keepNext/>':'')+'<w:spacing w:before="40" w:after="40" w:line="240" w:lineRule="auto"/><w:jc w:val="'+(opts.align||'left')+'"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/>'+ (opts.bold?'<w:b/>':'')+(opts.italic?'<w:i/>':'')+'<w:sz w:val="'+(opts.size||22)+'"/></w:rPr>'+String(value??'').split(/\r?\n/).map((v,i)=>(i?'<w:br/>':'')+'<w:t xml:space="preserve">'+xml(v)+'</w:t>').join('')+'</w:r></w:p>';
type Cell={value:unknown;span?:number;bold?:boolean;align?:string};
function table(widths:number[],rows:Cell[][],headers=1,size=20){
 const total=widths.reduce((a,b)=>a+b,0);
 return '<w:tbl><w:tblPr><w:tblW w:w="'+total+'" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(x=>'<w:'+x+' w:val="single" w:sz="6" w:color="000000"/>').join('')+'</w:tblBorders><w:tblCellMar><w:top w:w="45" w:type="dxa"/><w:left w:w="60" w:type="dxa"/><w:bottom w:w="45" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'+widths.map(w=>'<w:gridCol w:w="'+w+'"/>').join('')+'</w:tblGrid>'+rows.map((row,i)=>{
  let col=0;return '<w:tr><w:trPr><w:cantSplit/>'+(i<headers?'<w:tblHeader/>':'')+'</w:trPr>'+row.map(c=>{const span=c.span||1,w=widths.slice(col,col+span).reduce((a,b)=>a+b,0);col+=span;return '<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/>'+(span>1?'<w:gridSpan w:val="'+span+'"/>':'')+'<w:vAlign w:val="center"/></w:tcPr>'+p(c.value,{size,bold:i<headers||c.bold,align:c.align||(i<headers?'center':'left')})+'</w:tc>';}).join('')+'</w:tr>';
 }).join('')+'</w:tbl>';
}
const cells=(...values:unknown[]):Cell[]=>values.map((value,i)=>({value,align:i===1?'left':'center'}));
const head=(value:unknown,span=1):Cell=>({value,span,bold:true,align:'center'});
const entry=(entries:ScoreEntry[],group:string,dimension:'quality'|'progress')=>entries.filter(x=>x.group===group).map(x=>{
 const name=x.description||(group==='NEGATIVE'?(dimension==='quality'?'Chỉnh sửa':'Chậm tiến độ'):(Number(x.percent)>100?(dimension==='quality'?'Vượt mức':'Vượt tiến độ'):'Đảm bảo'));
 return name+' '+number(x.quantity)+(x.percent===100?'':' (tính '+number(x.percent)+'% số điểm)');
}).join('\n');
const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const crcTable=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function crc32(buf:Buffer){let crc=0xffffffff;for(const b of buf)crc=crcTable[(crc^b)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;}
function zip(files:Record<string,string>){
 const chunks:Buffer[]=[],directory:Buffer[]=[];let offset=0;
 for(const [path,contents] of Object.entries(files)){
  const name=Buffer.from(path),raw=Buffer.from(contents),packed=deflateRawSync(raw),crc=crc32(raw);
  const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt16LE(8,8);local.writeUInt32LE(crc,14);local.writeUInt32LE(packed.length,18);local.writeUInt32LE(raw.length,22);local.writeUInt16LE(name.length,26);
  const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(8,10);central.writeUInt32LE(crc,16);central.writeUInt32LE(packed.length,20);central.writeUInt32LE(raw.length,24);central.writeUInt16LE(name.length,28);central.writeUInt32LE(offset,42);
  chunks.push(local,name,packed);directory.push(central,name);offset+=30+name.length+packed.length;
 }
 const dir=Buffer.concat(directory),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(dir.length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...chunks,dir,end]);
}
export function buildKpiDocx(d:any,snapshot:any,history:Row[]){
 const e=d.evaluation,lead=e.subjectType!=='CBCS',sections=snapshot.sections||d.sections,criteria=snapshot.criteria||d.criteria,answers=snapshot.answers,tasks=snapshot.tasks,drafts=snapshot.drafts,management=snapshot.management,result=snapshot.result;
 const professional=snapshot.professional||scoreProfessional(tasks,drafts,management,lead);
 if(!snapshot.professional&&!snapshot.thresholds)professional.ratios=professional.ratios.map((n:number)=>Math.min(1,n));
 const contents:string[]=[
  p('PHIẾU CHẤM ĐIỂM KPI',{bold:true,size:32,align:'center'}),
  p(lead?'Đối với lãnh đạo, chỉ huy':'Đối với cán bộ không giữ chức vụ',{bold:true,align:'center',size:24}),
  p(d.period.label,{bold:true,align:'center'}),
  p('Họ và tên: '+e.staffNameSnapshot+'     Cấp bậc: '+(e.rankSnapshot||'')+'     Chức vụ: '+(e.positionSnapshot||'')),
  p('Đơn vị: '+e.unitNameSnapshot+'     Chuyên môn: '+(e.specialtySnapshot||'')),
  p('I. KẾT QUẢ ĐÁNH GIÁ',{bold:true,size:26}),
  p('A. TIÊU CHÍ CHUNG (30 ĐIỂM)',{bold:true,size:24})
 ];
 const common:Cell[][]=[cells('STT','Tiêu chí','Điểm tối đa','Đảm bảo','Không đảm bảo','Điểm đạt','Ghi chú')];
 for(const section of sections){
  const items=criteria.filter((c:Row)=>c.sectionId===section.id);
  common.push([{value:section.code||section.printedLabel||'',bold:true,align:'center'},{value:section.title,bold:true},{value:number(section.maxPoints),bold:true,align:'center'},{value:'',span:4}]);
  for(const c of items){const a=answers.find((x:Row)=>x.itemId===c.id);common.push(cells(c.printedLabel,c.description,number(c.maxPoints),a?.answer==='PASS'?'X':'',a?.answer==='FAIL'?'X':'',number(a?.answer==='PASS'?c.maxPoints:0),a?.note||''));}
 }
 common.push([head('Tổng điểm tiêu chí chung',2),head(30),head('',2),head(number(result.general)),head('')]);
 contents.push(table([550,7500,1000,1100,1200,950,1500],common,1,21),p('B. KẾT QUẢ THỰC HIỆN NHIỆM VỤ CÔNG TÁC CHUYÊN MÔN',{bold:true,size:24}));
 const report:Cell[][]=[
  [head('Nhiệm vụ công tác',6),head('Đánh giá',8),head('Ghi chú')],
  [head('',6),head('Điểm về số lượng công việc hoàn thành',2),head('Điểm về chất lượng công việc hoàn thành',3),head('Điểm về tiến độ công việc hoàn thành',3),head('')],
  cells('STT','Nội dung nhiệm vụ','Sản phẩm công việc','Điểm 01 sản phẩm','Số lượng đăng ký','Điểm đăng ký','Số lượng hoàn thành','Điểm về số lượng','Đảm bảo/chất lượng vượt mức','Còn thiếu sót, phải hoàn thiện, chỉnh sửa','Điểm về chất lượng','Đảm bảo/vượt tiến độ','Chậm tiến độ, phải nhắc nhở','Điểm về tiến độ','Ghi chú')
 ];
 for(const [i,t] of tasks.entries()){
  const draft=drafts.find((x:Row)=>x.assignmentId===t.id)||standardDraft(Number(t.quantity)),b=breakdownForDraft(draft),line=professional.lines.find((x:Row)=>x.id===t.id);
  report.push(cells(i+1,t.taskName,t.productLabel,number(t.unitPoints),number(t.quantity),number(line.planned),number(draft.completedQty),number(line.quantity),entry(b.quality,'POSITIVE','quality'),entry(b.quality,'NEGATIVE','quality'),number(line.quality),entry(b.progress,'POSITIVE','progress'),entry(b.progress,'NEGATIVE','progress'),number(line.progress),draft.note||''));
 }
 report.push([head('Tổng điểm',5),head(number(professional.base)),head(''),head(number(professional.quantity)),head('',2),head(number(professional.quality)),head('',2),head(number(professional.progress)),head('')]);
 report.push([head('Tỷ lệ (%)',7),head(number(100*professional.ratios[0])+'%'),head('',2),head(number(100*professional.ratios[1])+'%'),head('',2),head(number(100*professional.ratios[2])+'%'),head('')]);
 contents.push(table([440,2100,900,680,700,750,690,750,1450,1450,750,1400,1400,750,910],report,3,18));
 if(lead)contents.push(p('Tỷ lệ tập thể, cá nhân thuộc thẩm quyền quản lý được đánh giá hoàn thành nhiệm vụ trở lên: '+number(management.passed)+'/'+number(management.total)+' = '+number(professional.managementRatio)+(management.note?' · '+management.note:'')));
 const start=history.map(h=>h.action).lastIndexOf('SUBMIT');
 const cycle=history.slice(Math.max(0,start)),submission=cycle.find(h=>h.action==='SUBMIT');
 const self=submission?JSON.parse(submission.snapshot).result:null;
 const blank='........................................................';
 const signature=(title:string,person:string,seal=false)=>{
  const line=(text:string,italic=false)=>p(text,{align:'center',bold:!italic,italic,size:21}).replace('<w:pPr>','<w:pPr><w:keepNext/><w:ind w:left="7200"/>');
  contents.push(line(title),line('('+ (seal?'Ký, ghi rõ họ tên và đóng dấu (nếu có)':'Ký, ghi rõ họ tên') +')',true),
   p('\n\n'+person,{align:'center',size:21}).replace('<w:pPr>','<w:pPr><w:ind w:left="7200"/>'));
 };
 contents.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
 const ratios=professional.ratios as number[];
 contents.push(p('KPI = ('+ratios.map(x=>Number(x).toLocaleString('vi-VN',{maximumFractionDigits:7})).join(' + ')+') / '+ratios.length+' × 100 = '+number(result.kpi)+'%',{bold:true,size:24}),
  p('Điểm dùng trong đánh giá, xếp loại cá nhân = '+number(result.general)+' + '+number(result.kpi)+' × 0,7 = '+number(result.total),{bold:true,size:24}),
  p('Tự đề xuất mức xếp loại chất lượng: '+(self?.rating||blank)));
 if(!snapshot.thresholds)contents.push(p('Phiếu giữ nguyên kết quả đã duyệt theo công thức cũ.',{italic:true,size:18}));
 if(self&&self.total!==result.total)contents.push(p('Điểm cá nhân khi gửi: '+number(self.total)+' · Điểm trên bảng đã được điều chỉnh khi xét duyệt.'));
 signature('Cá nhân tự đánh giá',e.staffNameSnapshot);
 const two=Number(e.approvalLevels)===2;
 for(const part of [2,3]){
  const level=part===2?(two?1:0):two?2:1;
  const h=cycle.find(x=>x.action==='APPROVE'&&Number(x.level)===level);
  const mark=h?JSON.parse(h.snapshot).result:null;
  contents.push(p(part===2?'II. ĐỀ NGHỊ CỦA ĐƠN VỊ NƠI CÁN BỘ CÔNG TÁC':'III. PHÊ DUYỆT CỦA CẤP CÓ THẨM QUYỀN',{bold:true,size:24}),
   p('- Chấm điểm: '+(mark?number(mark.total):blank)),
   p('- Đề xuất mức xếp loại: '+(mark?.rating||blank)),
   p('- Mức độ đáp ứng đối với các mục tiêu, nhiệm vụ then chốt (nhóm 1, 2, 3): '+(mark?.objectives||blank)));
  if(h?.note)contents.push(p('- Nhận xét: '+h.note));
  signature(part===2?'Lãnh đạo đơn vị':'Thủ trưởng đơn vị hoặc Thủ trưởng Cơ quan tham mưu\nTổ chức cán bộ (nếu có) cấp có thẩm quyền phê duyệt',h?.actorName||'',true);
 }
 const document='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="'+ns+'"><w:body>'+contents.join('')+'<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr></w:body></w:document>';
 return zip({'[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>','_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>','word/document.xml':document});
}
