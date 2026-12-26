export const levels=['Hoàn thành xuất sắc nhiệm vụ','Hoàn thành tốt nhiệm vụ','Hoàn thành nhiệm vụ','Không hoàn thành nhiệm vụ'] as const;
export const defaults={excellent:90,good:70,passMark:50};
export function rating(score:number|null,t:typeof defaults){
 return score==null?'':levels[score>=t.excellent?0:score>=t.good?1:score>=t.passMark?2:3];
}
export function kpiOf(ratios:(number|null)[]){
 const raw=ratios.reduce<number>((n,r)=>n+Number(r),0)*100/ratios.length;
 return Math.round((raw+Number.EPSILON*raw)*100)/100;
}
export const pointsOf=(general:number,kpi:number)=>Math.round(general*10000+Math.round(kpi*100)*70)/10000;
