// Shared calculation contract; keep client/src/score-breakdown.ts identical.
export type ScoreGroup='POSITIVE'|'NEGATIVE';
export type ScoreEntry={group:ScoreGroup;quantity:number;percent:number|null;description:string};
export type ScoreBreakdown={quality:ScoreEntry[];progress:ScoreEntry[]};
export const MAX_SCORE_ENTRIES=100,MAX_SCORE_PERCENT=10000;
export const normalEntries=(quantity:number):ScoreEntry[]=>quantity>0?[{group:'POSITIVE',quantity,percent:100,description:''}]:[];
export const defaultBreakdown=(quantity:number):ScoreBreakdown=>({quality:normalEntries(quantity),progress:normalEntries(quantity)});
export function breakdownForDraft(x:any):ScoreBreakdown {
 if(x.breakdown!=null)return x.breakdown;
 if(x.scoreBreakdown!=null)return typeof x.scoreBreakdown==='string'?JSON.parse(x.scoreBreakdown):x.scoreBreakdown;
 const convert=(items:[ScoreGroup,unknown,number|null,string][])=>items.filter(([,n])=>Number(n)>0).map(([group,n,percent,description])=>({group,quantity:Number(n),percent,description}));
 return {quality:convert([['POSITIVE',x.qualityOk,100,''],['POSITIVE',x.qualityAbove,110,'Vượt mức'],['NEGATIVE',x.qualityRevise,75,'Chỉnh sửa']]),progress:convert([['POSITIVE',x.progressOnTime,100,''],['POSITIVE',x.progressAhead,100,'Vượt tiến độ'],['NEGATIVE',x.progressLate,x.lateFactor==null?null:Number(x.lateFactor)*100,'Chậm tiến độ']])};
}
export const entryCount=(entries:ScoreEntry[])=>entries.reduce((n,x)=>n+x.quantity,0);
export const validEntry=(entry:ScoreEntry)=>['POSITIVE','NEGATIVE'].includes(entry.group)&&Number.isInteger(entry.quantity)&&entry.quantity>=1&&entry.quantity<=100000&&entry.percent!=null&&Number.isFinite(entry.percent)&&entry.percent>=0&&entry.percent<=MAX_SCORE_PERCENT&&Math.abs(entry.percent*1e4-Math.round(entry.percent*1e4))<1e-5;
export const dimensionComplete=(entries:ScoreEntry[],done:number|null)=>done!==null&&entries.length<=MAX_SCORE_ENTRIES&&entries.every(validEntry)&&entryCount(entries)===done;
export const dimensionPoints=(entries:ScoreEntry[],unit:number)=>entries.reduce((n,x)=>n+unit*x.quantity*(x.percent??0)/100,0);
export const isNormal=(entries:ScoreEntry[],done:number|null)=>done!=null&&entryCount(entries)===done&&entries.every(x=>x.group==='POSITIVE'&&x.percent===100&&!x.description);
export const entryText=(entry:ScoreEntry)=>entry.quantity+' SP × '+(entry.percent==null?'…':Number(entry.percent.toFixed(4)))+'%'+(entry.description?' · '+entry.description:'');
