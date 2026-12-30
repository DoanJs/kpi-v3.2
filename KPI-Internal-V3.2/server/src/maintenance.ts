import {z} from 'zod';
import {fail,revision,parse} from './domain';
import type {Row} from './store';

const instant=z.number().int().positive().max(253402300799999);
const request=z.object({
 revision,mode:z.enum(['off','scheduled','active']),startsAt:instant.nullable(),
 expectedEndAt:instant.nullable(),message:z.string().trim().max(500)
}).strict();

export function maintenanceState(row:Row,serverNow=Date.now()){
 const time=(v:unknown)=>v==null?null:Number(v);
 const {mode,message,revision}=row;
 const startsAt=time(row.startsAt),expectedEndAt=time(row.expectedEndAt);
 const phase=mode==='scheduled'&&startsAt!=null&&serverNow>=startsAt?'active':mode;
 return {mode,message,revision,startsAt,expectedEndAt,phase,serverNow};
}
export function maintenanceUpdate(body:unknown,current:Row,now=Date.now()){
 const v=parse(request,body);
 if(v.revision!==current.revision)fail(409,'Lịch đã thay đổi. Hãy tải lại lịch trước khi lưu.');
 if(v.mode==='off')return {mode:'off',message:'',startsAt:null,expectedEndAt:null};
 const active=maintenanceState(current,now).phase==='active';
 if(active&&v.mode==='scheduled')fail(400,'Hãy kết thúc bảo trì hiện tại trước khi đặt lịch mới.');
 const startsAt=v.mode==='active'?(active?Number(current.startsAt):now):v.startsAt;
 if(!startsAt||(v.mode==='scheduled'&&startsAt<=now))fail(400,'Giờ bắt đầu phải sau thời điểm hiện tại.');
 if(v.expectedEndAt!=null&&v.expectedEndAt<=Math.max(now,startsAt!))fail(400,'Giờ kết thúc dự kiến phải sau giờ bắt đầu và thời điểm hiện tại.');
 return {mode:v.mode,startsAt,expectedEndAt:v.expectedEndAt,message:v.message};
}
