import React,{useState} from 'react';
import {ClipboardCheck,Building2,ShieldCheck,Target,ChartNoAxesCombined,Award,Lightbulb,UserRoundCheck,ListChecks,MessageSquareText,RotateCcw} from 'lucide-react';
import {Row,api,fmt} from './api';
import {Card,Field,Btn,Select,Alert,useResource,useAction} from './ui';
import {useApp} from './context';
import {defaults,levels,rating} from './rating';
export function RatingSettings(){
 const [refresh,reload]=useState(0),d=useResource<Row>('/rating-settings',refresh);
 if(d.error)return <Alert tone="error">{d.error}</Alert>;
 return d.data?<RatingEditor key={d.data.revision} value={d.data} reload={()=>reload(n=>n+1)}/>:null;
}
function RatingEditor({value,reload}:{value:Row;reload:()=>void}){
 const [marks,set]=useState<Row>(value),a=useAction(),{notify}=useApp();
 const {excellent:x,good:g,passMark:p}=marks;
 const valid=[x,g,p].every(Number.isInteger)&&100>=x&&x>g&&g>p&&p>0;
 return <Card title="Mốc điểm xếp loại KPI" action={<Btn variant="secondary" onClick={()=>set(defaults)}>Mặc định 90 / 70 / 50</Btn>}>
 <p>Áp dụng theo điểm đánh giá. Điểm vượt 100 vẫn thuộc mức cao nhất. Phiếu đã khóa giữ nguyên kết quả.</p>
 <div className="rating-grid">{['excellent','good','passMark',''].map((key,i)=><div className={'rank rank'+i} key={i}>
 <b>{levels[i]}</b>
 {key?<Field label="Đạt từ"><input type="number" min={1} max={100} value={marks[key]??''} onChange={e=>set({...marks,[key]:e.target.value===''?null:Number(e.target.value)})}/></Field>:null}
 <span>{i===0?'Không giới hạn trên':'Dưới '+([x,g,p][i-1]??'…')+' điểm'}</span></div>)}</div>
 {valid?<div className="rank-scale">{[p,g-p,x-g,100-x].map((n,i)=>n>0?<span key={i} style={{width:n+'%'}} className={'rank'+(3-i)} title={levels[3-i]}/>:null)}</div>:<Alert tone="error">Nhập ba số nguyên giảm dần trong khoảng 1 đến 100.</Alert>}
 {a.error&&<Alert tone="error">{a.error}</Alert>}
 <div className="row-actions"><Btn disabled={!valid||a.busy} onClick={()=>void a.run(async()=>{
 await api('/rating-settings','PATCH',{revision:value.revision,excellent:x,good:g,passMark:p});notify('Đã lưu mốc điểm');reload();
 })}>Lưu mốc điểm</Btn><Btn variant="secondary" onClick={()=>{set(value);reload()}}>Tải lại</Btn></div>
 </Card>
}
const options=levels.map(label=>({value:label,label}));
export function Classification({data,calc,own,review,choice,change,print=false}:{
 data:Row;calc:Row;own:boolean;review:boolean;choice:Row;change:(v:Row)=>void;print?:boolean;
}){
 const e=data.evaluation,h=data.history as Row[],start=h.map(x=>x.action).lastIndexOf('SUBMIT');
 const cycle=start<0||own?[]:h.slice(start),self=cycle[0]?.result;
 const total=calc.total,reviewTotal=choice.approvedScore===undefined?total:choice.approvedScore===''?null:Number(choice.approvedScore),auto=rating(review?reviewTotal:total,data.thresholds||defaults),two=e.approvalLevels===2;
 const select=(key:string,label:string)=><Field label={label}><Select value={choice[key]||''} placeholder={auto?'Theo điểm · '+auto:'Theo điểm khi đủ dữ liệu'} options={options} onChange={v=>change({...choice,[key]:v})}/></Field>;
 const blank=print?'................................................':'Chưa có thông tin';
 const mark=(Icon:typeof Target)=>print?null:<Icon size={17} aria-hidden="true" className="summary-icon"/>;
 return <div className={print?"classification":"classification kpi341-summary"}>
 <section className="card"><h2>{mark(ClipboardCheck)}I. Kết quả đánh giá cá nhân</h2>
 {data.legacyLocked?<p>Phiếu đã khóa theo công thức cũ. Giữ nguyên kết quả đã duyệt.</p>:null}
 {total==null?<p>Chưa đủ dữ liệu để tính KPI và xếp loại.</p>:<>
 <div className="summary-metrics"><p>{mark(ChartNoAxesCombined)}<b>KPI</b> = ({calc.ratios.map((n:number)=>fmt(n)).join(' + ')}) / {calc.ratios.length} × 100 = <strong>{fmt(calc.kpi)}%</strong></p>
 <p>{mark(Target)}<b>Điểm dùng trong đánh giá, xếp loại cá nhân</b> = {fmt(calc.general)} + {fmt(calc.kpi)} × 0,7 = <strong>{fmt(data.evaluation.state==='LOCKED'?(data.history?.filter((x:Row)=>x.action==='APPROVE').slice(-1)[0]?.result?.calculatedTotal??total):total)}</strong></p></div>
 </>}
 {own?<div className="self-rating-row">{select('selfRating','Tự đề xuất mức xếp loại chất lượng')}</div>:<p className="summary-detail">{mark(Award)}Tự đề xuất mức xếp loại chất lượng · <b>{self?.rating||blank}</b>{self&&self.total!==total?' (điểm khi gửi: '+fmt(self.total)+')':''}</p>}
 {total!=null&&!data.legacyLocked&&<p className="rating-hint">{mark(Lightbulb)}Gợi ý theo điểm{review?' đang chấm':''} · <b>{auto}</b></p>}
 {print&&<p className="sign34">Cá nhân tự đánh giá<br/>Ký, ghi rõ họ tên</p>}</section>
 {[2,3].map(part=>{
 const level=part===2?(two?1:0):two?2:1;
 const active=review&&level===(e.state==='SUBMITTED'?1:2);
 const rec=cycle.find(x=>x.action==='APPROVE'&&x.level===level);
 return <section className="card" key={part}>
 <h2>{mark(part===2?Building2:ShieldCheck)}{part===2?'II. Đề nghị của đơn vị nơi cán bộ công tác':'III. Phê duyệt của cấp có thẩm quyền'}</h2>
 {rec&&<small>{mark(UserRoundCheck)}{rec.actorName}</small>}
 {!level&&!print&&<p className="single-review-note"><em>Tuyến một cấp duyệt trực tiếp tại phần III.</em></p>}
 {active?<><Field label="Chấm điểm"><input className="approval-score-input" type="number" min={0} step="any" value={choice.approvedScore??total??''} onChange={ev=>change({...choice,approvedScore:ev.target.value})}/></Field><p className="approval-score-help">Điểm theo công thức: {total==null?'—':fmt(total)} <button type="button" className="approval-score-reset" onClick={()=>change({...choice,approvedScore:undefined})}><RotateCcw size={14} aria-hidden="true"/>Dùng điểm tính tự động</button></p></>:<p className="summary-score">{mark(Target)}Chấm điểm · <b>{rec?fmt(rec.result.total):blank}</b></p>}
 {active?<>{select('proposedRating','Đề xuất mức xếp loại')}<Field label="Mức độ đáp ứng mục tiêu, nhiệm vụ then chốt (nhóm 1, 2, 3)"><textarea rows={3} maxLength={2000} value={choice.objectives||''} onChange={ev=>change({...choice,objectives:ev.target.value})}/></Field></>:<>
 <p className="summary-detail">{mark(Award)}Đề xuất mức xếp loại · <b>{rec?.result.rating||blank}</b></p>
 <p className="summary-detail">{mark(ListChecks)}Mức độ đáp ứng mục tiêu, nhiệm vụ then chốt (nhóm 1, 2, 3) · {rec?.result.objectives||blank}</p>
 {rec?.note&&<p className="summary-comment">{mark(MessageSquareText)}Nhận xét · {rec.note}</p>}</>}
 {print&&<p className="sign34">{part===2?'Lãnh đạo đơn vị':'Thủ trưởng đơn vị hoặc Thủ trưởng Cơ quan tham mưu Tổ chức cán bộ (nếu có) cấp có thẩm quyền phê duyệt'}<br/>Ký, ghi rõ họ tên và đóng dấu (nếu có)</p>}
 </section>})}</div>
}
