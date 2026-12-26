import React from 'react';
import {CalendarRange,CalendarDays,Check,Calendar} from 'lucide-react';
import {Row,monthString,currentMonth} from './api';
import {Field,Badge} from './ui';
export const ALL_MONTHS=Array.from({length:12},(_,i)=>i+1);
export function monthMaskToMonths(mask:number):number[]{return ALL_MONTHS.filter(m=>(Number(mask)&(1<<(m-1)))!==0)}
export function effectiveVersion(c:Row,period:number){
 const published=c.versions.filter((v:Row)=>v.state==='PUBLISHED');
 const explicit=published.filter((v:Row)=>v.applyYear===Math.floor(period/100)&&v.monthMask!=null).sort((a:Row,b:Row)=>b.versionNo-a.versionNo)[0];
 if(explicit)return monthMaskToMonths(explicit.monthMask).includes(period%100)?explicit:null;
 const v=published.filter((v:Row)=>v.validFrom<=period&&v.applyYear==null).sort((a:Row,b:Row)=>b.validFrom-a.validFrom||b.versionNo-a.versionNo)[0];
 return v&&(v.validTo==null||v.validTo>=period)?v:null;
}
export function calendarLabel(v:Row){
 if(v.applyYear!=null&&v.monthMask!=null){const months=monthMaskToMonths(v.monthMask);return months.length===12?'Cả năm '+v.applyYear:'Tháng '+months.join(', ')+' / '+v.applyYear}
 return monthString(v.validFrom)+' → '+(monthString(v.validTo)||'Không giới hạn')+' (V1)';
}
export function calendarInitial(v?:Row,year=Number(currentMonth().slice(0,4))){
 if(v?.applyYear!=null)return {applyYear:v.applyYear,applyMonths:monthMaskToMonths(v.monthMask)};
 if(v){const y=Math.floor(Number(v.validFrom)/100);const m=ALL_MONTHS.filter(x=>y*100+x>=v.validFrom&&(v.validTo==null||y*100+x<=v.validTo));return {applyYear:y,applyMonths:m.length?m:ALL_MONTHS};}
 return {applyYear:year,applyMonths:[Number(currentMonth().slice(5))]};
}
export function CalendarPicker({year,months,onYear,onMonths}:{year:number;months:number[];onYear:(n:number)=>void;onMonths:(n:number[])=>void}){
 return <div className="calendar-picker full"><div className="section-heading"><div className="inline-name"><div className="mini-icon blue"><CalendarRange size={17}/></div><h3>Thời gian áp dụng</h3></div><label className="year-inline">Năm <input aria-label="Năm áp dụng" type="number" min="2000" max="2100" required value={year||''} onChange={e=>onYear(Number(e.target.value))}/></label></div><div className="month-grid"><button type="button" className={'month-choice all-year '+(months.length===12?'chosen':'')} onClick={()=>onMonths(months.length===12?[]:ALL_MONTHS)}><Calendar size={17}/> Cả năm {months.length===12&&<Check size={15}/>}</button>{ALL_MONTHS.map(m=><button type="button" key={m} className={'month-choice '+(months.includes(m)?'chosen':'')} aria-pressed={months.includes(m)} onClick={()=>onMonths(months.includes(m)?months.filter(x=>x!==m):[...months,m].sort((a,b)=>a-b))}>{months.includes(m)?<Check size={15}/>:<CalendarDays size={15}/>} Tháng {m}</button>)}</div><small>{months.length?months.length===12?'Áp dụng tất cả 12 tháng.':'Đã chọn '+months.length+' tháng.':'Cần chọn ít nhất một tháng.'}</small></div>
}
