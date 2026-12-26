import {z} from 'zod';
import {randomBytes,randomUUID,scrypt,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {breakdownForDraft,dimensionComplete,dimensionPoints,entryCount,MAX_SCORE_ENTRIES,MAX_SCORE_PERCENT} from './score-breakdown';
export const fail=(status:number,message:string):never=>{throw Object.assign(new Error(message),{status});};
export const id=()=>randomUUID(),rev=()=>randomUUID(),now=()=>Date.now();
export const stamp=()=>({revision:rev(),createdAt:now(),updatedAt:now()});
const str=(n:number)=>z.string().trim().max(n);
const req=(n:number)=>str(n).min(1);
const optional=(n:number)=>str(n).default('');
export const key=z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);
const maybeKey=key.nullable().default(null);
export const subject=z.enum(['LANH_DAO','CHI_HUY','CBCS']);
export const roles=z.enum(['ADMIN','MANAGER','MEMBER']);
const password=z.string().min(10).max(128);
export const username=str(100).min(3).regex(/^[\p{L}\p{N}._@-]+$/u);
export const revision=z.string().uuid();
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>{try{return new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s}catch{return false}},'Ngày không hợp lệ').nullable().default(null);
const ym=z.number().int().min(200001).max(210012).refine(n=>n%100>=1&&n%100<=12,'Kỳ không hợp lệ');
const points=z.number().finite().min(0.0001).max(100000).refine(n=>Math.abs(n*10000-Math.round(n*10000))<0.000001,'Điểm tối đa 4 chữ số thập phân');
export const unitDto=z.object({code:req(60),name:req(200),parentId:maybeKey,active:z.boolean().default(true)}).strict();
export const staffDto=z.object({code:req(60),fullName:req(200),unitId:key,subjectType:subject,rankName:optional(100),positionName:optional(150),specialty:optional(200),approvalLevels:z.union([z.literal(1),z.literal(2)]).default(1),reviewer1Id:maybeKey,reviewer2Id:maybeKey,active:z.boolean().default(true)}).strict();
export const userDto=z.object({username,displayName:req(200),role:roles,staffId:maybeKey,scopeUnitId:maybeKey,active:z.boolean().default(true),password:password.optional()}).strict();
export const typeDto=z.object({code:req(60),name:req(150),active:z.boolean().default(true)}).strict();
// V1 ranges remain accepted. V2 specifies exactly one year and one or more selected months.
const year=z.number().int().min(2000).max(2100);
const months=z.array(z.number().int().min(1).max(12)).min(1).max(12).refine(x=>new Set(x).size===x.length,'Trùng tháng áp dụng');
const versionFields={name:req(300),description:optional(4000),productTypeId:key,unitPoints:points,ruleReference:optional(500),keyGroup:optional(100),subjectTypes:z.array(subject).min(1).max(3).refine(x=>new Set(x).size===x.length,'Trùng đối tượng')};
const explicitVersion=z.object({...versionFields,applyYear:year,applyMonths:months}).strict().transform(({applyMonths,...v})=>({...v,validFrom:v.applyYear*100+Math.min(...applyMonths),validTo:v.applyYear*100+Math.max(...applyMonths),monthMask:applyMonths.reduce((m,n)=>m|(1<<(n-1)),0)}));
const legacyVersion=z.object({...versionFields,validFrom:ym,validTo:ym.nullable().default(null)}).strict().refine(x=>x.validTo===null||x.validTo>=x.validFrom,'Hiệu lực không hợp lệ').transform(v=>({...v,applyYear:null,monthMask:null}));
export const versionDto=z.union([explicitVersion,legacyVersion]);
export const catalogDto=z.object({code:optional(60),ownerUnitId:maybeKey,version:versionDto}).strict();
export const periodDto=z.object({year,month:z.number().int().min(1).max(12),kind:z.enum(['MONTH','QUARTER','YEAR']).default('MONTH'),label:optional(100),dueDate:date}).strict().refine(x=>x.kind==='MONTH'||(x.kind==='QUARTER'&&[1,4,7,10].includes(x.month))||(x.kind==='YEAR'&&x.month===1),'Kỳ không hợp lệ');
const recipientIds=z.array(key).min(1).max(500).refine(x=>new Set(x).size===x.length,'Trùng người nhận');
const batchItem=z.object({catalogVersionId:key,quantity:z.number().int().min(1).max(100000),dueDate:date,note:optional(1000),staffIds:recipientIds.optional()}).strict();
export const batchDto=z.object({periodId:key,name:req(200),ownerUnitId:maybeKey,staffIds:recipientIds.optional(),items:z.array(batchItem).min(1).max(100)}).strict()
 .refine(v=>new Set(v.items.map(i=>i.catalogVersionId)).size===v.items.length,'Trùng nhiệm vụ')
 .refine(v=>v.items.every(i=>i.staffIds||v.staffIds),'Mỗi đầu việc cần người nhận')
 .transform(v=>{const items=v.items.map(i=>({...i,dueDate:null,staffIds:i.staffIds||v.staffIds!}));return {...v,items,staffIds:[...new Set(items.flatMap(i=>i.staffIds))]};});
export const proposalDto=z.object({name:req(300),description:optional(4000),productTypeId:key,quantity:z.number().int().min(1).max(100000),note:optional(2000)}).strict();
export const proposalDecisionDto=z.discriminatedUnion('decision',[
 z.object({decision:z.literal('REJECT'),revision,reviewNote:req(2000)}).strict(),
 z.object({decision:z.literal('APPROVE_NEW'),revision,reviewNote:optional(2000),quantity:z.number().int().min(1).max(100000),catalog:catalogDto}).strict(),
 z.object({decision:z.literal('APPROVE_EXISTING'),revision,reviewNote:optional(2000),quantity:z.number().int().min(1).max(100000),catalogVersionId:key}).strict()
]);
const count=z.number().int().nonnegative().max(100000).nullable();
const scoreEntry=z.object({group:z.enum(['POSITIVE','NEGATIVE']),quantity:z.number().int().min(1).max(100000),percent:z.number().finite().min(0).max(MAX_SCORE_PERCENT).refine(n=>Math.abs(n*1e4-Math.round(n*1e4))<1e-5,'Tối đa 4 chữ số thập phân').nullable(),description:optional(500)}).strict();
export const breakdownDto=z.object({quality:z.array(scoreEntry).max(MAX_SCORE_ENTRIES),progress:z.array(scoreEntry).max(MAX_SCORE_ENTRIES)}).strict();
import {levels,kpiOf} from './rating';
const mark=z.number().int().min(1).max(100);
export const ratingDto=z.object({revision,excellent:mark,good:mark,passMark:mark}).strict().refine(x=>x.excellent>x.good&&x.good>x.passMark,'Mốc điểm phải giảm dần');
export const draftDto=z.object({revision,selfRating:z.enum(levels).nullable().optional(),answers:z.array(z.object({itemId:key,answer:z.enum(['PASS','FAIL']).nullable(),note:optional(2000)}).strict()).max(100),tasks:z.array(z.object({assignmentId:key,completedQty:count,qualityOk:count.default(null),qualityAbove:count.default(null),qualityRevise:count.default(null),progressOnTime:count.default(null),progressAhead:count.default(null),progressLate:count.default(null),breakdown:breakdownDto.optional(),lateFactor:z.number().min(0).max(1).refine(n=>Math.abs(n*10000-Math.round(n*10000))<0.000001,'Hệ số tối đa 4 chữ số thập phân').nullable().optional(),quantity:z.number().int().min(1).max(100000).optional(),note:optional(2000)}).strict()).max(1000),management:z.object({total:count,passed:count,note:optional(2000)}).strict().optional()}).strict();
export const changePasswordDto=z.object({oldPassword:z.string().min(1).max(128),newPassword:password}).strict();
export function parse<T>(schema:z.ZodType<T,any,any>,body:unknown):T{const r=schema.safeParse(body);if(!r.success)return fail(400,r.error.issues.map(x=>x.path.join('.')+': '+x.message).join('; '));return r.data;}
const sc=promisify(scrypt);
export async function hash(p:string){parse(password,p);const salt=randomBytes(16).toString('hex');const out=await sc(p,salt,64) as Buffer;return 'scrypt$'+salt+'$'+out.toString('hex');}
export async function check(p:string,stored:string){
 if(typeof p!=='string'||p.length>128)return false;
 const [alg,salt,encoded]=String(stored).split('$');if(alg!=='scrypt'||!/^[0-9a-f]{32}$/.test(salt||'')||!/^[0-9a-f]{128}$/.test(encoded||''))return false;
 const out=await sc(p,salt,64) as Buffer;return timingSafeEqual(out,Buffer.from(encoded,'hex'));
}
export const tokenHash=(token:string)=>createHash('sha256').update(token).digest('hex');
export function descendants(units:any[],root:string|null):Set<string>{const result=new Set<string>();if(!root)return result;result.add(root);let changed=true;while(changed){changed=false;for(const u of units)if(u.parentId&&result.has(u.parentId)&&!result.has(u.id)){result.add(u.id);changed=true;}}return result;}
export function totalPoints(unit:number,quantity:number){
 // unit points <= 100,000; qty <= 100,000; 4 decimal digits; BigInt multiplication.
 return Number(BigInt(Math.round(unit*10000))*BigInt(quantity))/10000;
}
export const monthsFromMask=(mask:number)=>Array.from({length:12},(_,i)=>i+1).filter(m=>(mask&(1<<(m-1)))!==0);
export function effectiveVersion(versions:any[],catalogId:string,period:number){
 const published=versions.filter(v=>v.catalogId===catalogId&&v.state==='PUBLISHED');
 // The latest published explicit calendar for a year replaces that year in full.
 const explicit=published.filter(v=>v.applyYear===Math.floor(period/100)&&v.monthMask!=null).sort((a,b)=>b.versionNo-a.versionNo);
 if(explicit.length)return (Number(explicit[0].monthMask)&(1<<(period%100-1)))!==0?explicit[0]:undefined;
 // Legacy ranges retain V1's effective-date semantics.
 const legacy=published.filter(v=>v.applyYear==null&&v.validFrom<=period).sort((a,b)=>b.validFrom-a.validFrom||b.versionNo-a.versionNo)[0];
 return legacy&&(legacy.validTo==null||legacy.validTo>=period)?legacy:undefined;
}
export function validateBuckets(t:any){
 if(t.breakdown!=null){
  for(const entries of [t.breakdown.quality,t.breakdown.progress]){
   if(entries.length&&t.completedQty===null)fail(422,'Cần nhập số lượng hoàn thành trước khi phân loại');
   if(entryCount(entries)>Number(t.completedQty??0))fail(422,'Tổng số sản phẩm phân loại vượt số lượng hoàn thành');
  }
  return;
 }
 const dims=[['qualityOk','qualityAbove','qualityRevise'],['progressOnTime','progressAhead','progressLate']];
 for(const ks of dims){
  const vals=ks.map(k=>t[k]);
  if(vals.some(x=>x!==null)){
   if(t.completedQty===null)fail(422,'Cần nhập số lượng hoàn thành trước khi phân loại');
   if(vals.reduce((s,x)=>s+(x??0),0)>t.completedQty)fail(422,'Số lượng phân loại vượt quá số lượng hoàn thành');
  }
 }
}
export function scoreGeneral(criteria:any[],answers:any[]){
 const by=new Map(answers.map(x=>[x.itemId,x]));
 return {answered:criteria.filter(c=>by.get(c.id)?.answer==='PASS'||by.get(c.id)?.answer==='FAIL').length,totalItems:criteria.length,score:criteria.reduce((s,c)=>s+(by.get(c.id)?.answer==='PASS'?Number(c.maxPoints):0),0),max:criteria.reduce((s,c)=>s+Number(c.maxPoints),0),official:false};
}

export const personalDto=z.object({name:req(300),description:optional(4000),productTypeId:key,unitPoints:points,applyYear:year,applyMonths:months,active:z.boolean().default(true)}).strict().transform(({applyMonths,...v})=>({...v,monthMask:applyMonths.reduce((m,n)=>m|(1<<(n-1)),0)}));
export const selectionDto=z.object({revision,items:z.array(z.object({source:z.enum(['SHARED','PERSONAL']),id:key,revision,quantity:z.number().int().min(1).max(100000).default(1)}).strict()).min(1).max(100)}).strict();
export const reviewDto=z.object({revision,approvedScore:z.number().finite().nonnegative().optional(),proposedRating:z.enum(levels).optional(),objectives:optional(2000),decision:z.enum(['APPROVE','RETURN']),note:optional(2000),draft:draftDto.optional()}).strict().refine(x=>x.decision!=='RETURN'||!!x.note.trim(),'Cần ghi rõ nội dung yêu cầu sửa');
export const periodMonths=(p:any):number[]=>Array.from({length:p.kind==='YEAR'?12:p.kind==='QUARTER'?3:1},(_,i)=>Number(p.month)+i);
export const standardDraft=(qty:number)=>({completedQty:qty,qualityOk:qty,qualityAbove:0,qualityRevise:0,progressOnTime:qty,progressAhead:0,progressLate:0,lateFactor:null,note:''});
export function scoreProfessional(tasks:any[],drafts:any[],management:any,lead:boolean){
 const by=new Map(drafts.map(x=>[x.assignmentId,x]));let base=0,q=0,c=0,t=0;const lines:any[]=[];let complete=tasks.length>0;
 for(const task of tasks){
  const x=by.get(task.id)||standardDraft(Number(task.quantity)),unit=Number(task.unitPoints),qty=Number(task.quantity),done=x.completedQty;
  const breakdown=breakdownForDraft(x);
  const ok=done!=null&&Number.isInteger(done)&&done>=0&&done<=qty&&dimensionComplete(breakdown.quality,done)&&dimensionComplete(breakdown.progress,done);
  complete&&=ok; const planned=totalPoints(unit,qty);
  const quantity=unit*Number(done??0),qualityPoints=dimensionPoints(breakdown.quality,unit),progressPoints=dimensionPoints(breakdown.progress,unit);
  base+=planned;q+=quantity;c+=qualityPoints;t+=progressPoints;lines.push({id:task.id,planned,quantity,quality:qualityPoints,progress:progressPoints,complete:ok});
 }
 const ratio=(n:number)=>base?n/base:0;
 const managementRatio=lead&&management?.total>0&&management?.passed!=null&&management.passed<=management.total&&management.passed>=0?management.passed/management.total:null;
 if(lead&&managementRatio===null)complete=false;
 const ratios=[ratio(q),ratio(c),ratio(t),...(lead?[managementRatio]:[])];
 return {complete,base,quantity:q,quality:c,progress:t,ratios,managementRatio,lines,kpi:complete?kpiOf(ratios):null};
}
