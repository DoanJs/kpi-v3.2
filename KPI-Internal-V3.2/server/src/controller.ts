import { Body,Controller,Get,Post,Patch,Param,Req,Res,HttpException,StreamableFile } from '@nestjs/common';
import {Request,Response} from 'express';
import {KpiService,Actor} from './service';
const COOKIE='kpi_internal_session';
const token=(r:Request)=>r.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
const cookieOptions=()=>({httpOnly:true,secure:process.env.COOKIE_SECURE==='true',sameSite:'strict' as const,path:'/api'});
async function handle<T>(fn:()=>Promise<T>|T):Promise<T>{try{return await fn()}catch(e:any){if(e?.status===503)throw new HttpException('Hệ thống đang bảo trì. Chỉ quản trị viên được truy cập.',503);if(e instanceof HttpException)throw e;if(e?.status&&Number.isInteger(e.status)&&e.status>=400&&e.status<500)throw new HttpException(e.message,e.status);console.error('API failure:',e?.code||e?.name||'unknown');throw new HttpException('Máy chủ không thể xử lý yêu cầu.',500);}}
function origin(req:Request){if(req.get('origin')!==process.env.APP_ORIGIN)throw new HttpException('Nguồn yêu cầu không hợp lệ',403);if(!req.is('application/json'))throw new HttpException('Yêu cầu JSON',415);}
const attempts=new Map<string,{n:number;expires:number}>();
@Controller('api')
export class ApiController{
 constructor(private readonly service:KpiService){}
 private access<T>(req:Request,fn:(a:Actor)=>Promise<T>|T,write=false){if(write)origin(req);return handle(async()=>fn(await this.service.auth(token(req))));}
 @Get('maintenance') maintenance(@Req()q:Request){return handle(async()=>{await this.service.auth(token(q),true);return this.service.maintenance()});}
 @Patch('maintenance') setMaintenance(@Req()q:Request,@Body()b:unknown){return this.access(q,a=>this.service.setMaintenance(a,b),true);}
 @Get('rating-settings') thresholds(@Req()q:Request){return this.access(q,a=>this.service.thresholds(a));}
 @Patch('rating-settings') updateThresholds(@Req()q:Request,@Body()b:any){return this.access(q,a=>this.service.updateThresholds(a,b),true);}
 @Get('health') health(){return {status:'ok',service:'kpi-internal',version:'3.4.0',wordExport:true,phase:'self-evaluation-dynamic-percentages'};}
 @Post('auth/login') async login(@Req()req:Request,@Res({passthrough:true})res:Response,@Body()b:any){origin(req);
  const key=req.ip||req.socket.remoteAddress||'unknown',now=Date.now();
  for(const [k,v] of attempts)if(v.expires<now)attempts.delete(k);const entry=attempts.get(key)||{n:0,expires:now+15*60*1000};if(entry.n>=12)throw new HttpException('Quá nhiều lần đăng nhập. Vui lòng thử lại sau.',429);entry.n++;attempts.set(key,entry);
  const result=await handle(()=>this.service.login(b?.username,b?.password));attempts.delete(key);res.cookie(COOKIE,result.token,{...cookieOptions(),maxAge:8*60*60*1000});return {user:result.user};
 }
 @Get('auth/profile') profile(@Req()q:Request){return this.access(q,a=>this.service.ownProfile(a));}
 @Patch('auth/profile') updateProfile(@Req()q:Request,@Body()b:unknown){return this.access(q,a=>this.service.updateOwnProfile(a,b),true);}
 @Get('auth/me') me(@Req()req:Request){return handle(async()=>({user:await this.service.auth(token(req),true)}));}
 @Post('auth/logout') async logout(@Req()req:Request,@Res({passthrough:true})res:Response){origin(req);await handle(()=>this.service.logout(token(req)));res.clearCookie(COOKIE,cookieOptions());return {ok:true};}
 @Post('auth/change-password') changePassword(@Req()q:Request,@Body()b:any){return this.access(q,a=>this.service.changePassword(a,b,token(q)),true);}
 @Get('references') references(@Req()q:Request){return this.access(q,a=>this.service.references(a));}
 @Get('overview') overview(@Req()q:Request){return this.access(q,a=>this.service.overview(a));}
 @Post('units') createUnit(@Req()q:Request,@Body()b:any){return this.access(q,a=>this.service.saveUnit(a,b),true);}
 @Patch('units/:id') editUnit(@Req()q:Request,@Param('id')id:string,@Body()b:any){return this.access(q,a=>this.service.saveUnit(a,b.data,id,b.revision),true);}
 @Post('staff') createStaff(@Req()q:Request,@Body()b:any){return this.access(q,a=>this.service.saveStaff(a,b),true);}
 @Patch('staff/:id') editStaff(@Req()q:Request,@Param('id')id:string,@Body()b:any){return this.access(q,a=>this.service.saveStaff(a,b.data,id,b.revision),true);}
 @Get('accounts') users(@Req()q:Request){return this.access(q,a=>this.service.users(a));}
 @Post('accounts') createUser(@Req()q:Request,@Body()b:any){return this.access(q,a=>this.service.saveUser(a,b),true);}
 @Patch('accounts/:id') editUser(@Req()q:Request,@Param('id')id:string,@Body()b:any){return this.access(q,a=>this.service.saveUser(a,b.data,id,b.revision),true);}
 @Post('product-types') type(@Req()q:Request,@Body()b:any){return this.access(q,a=>this.service.saveType(a,b),true);}
 @Patch('product-types/:id') editType(@Req()q:Request,@Param('id')id:string,@Body()b:any){return this.access(q,a=>this.service.saveType(a,b.data,id,b.revision),true);}
 @Get('catalog') catalog(@Req()q:Request){return this.access(q,a=>this.service.catalog(a));}
 @Post('catalog') createCatalog(@Req()q:Request,@Body()b:any){return this.access(q,a=>this.service.createCatalog(a,b),true);}
 @Post('catalog/:id/versions') addVersion(@Req()q:Request,@Param('id')id:string,@Body()b:any){return this.access(q,a=>this.service.addVersion(a,id,b),true);}
 @Post('catalog-versions/:id/publish') publish(@Req()q:Request,@Param('id')id:string,@Body()b:any){return this.access(q,a=>this.service.publishVersion(a,id,b.revision),true);}
 @Post('my-evaluations/start') start(@Req()q:Request,@Body()b:any){return this.access(q,a=>this.service.startEvaluation(a,b),true);}
 @Get('my-evaluations') my(@Req()q:Request){return this.access(q,a=>this.service.myEvaluations(a));}
 @Get(['my-evaluations/:id/export.docx','my-evaluations/:id/export-word']) exportMine(@Req()q:Request,@Param('id')id:string,@Res({passthrough:true})res:Response){return this.word(q,id,res,false);}
 @Get(['reviews/:id/export.docx','reviews/:id/export-word']) exportReviewed(@Req()q:Request,@Param('id')id:string,@Res({passthrough:true})res:Response){return this.word(q,id,res,true);}
 private word(q:Request,id:string,res:Response,review:boolean){return this.access(q,async a=>{
  const bytes=await this.service.exportEvaluation(a,id,review);
  res.setHeader('Cache-Control','no-store');
  return new StreamableFile(bytes,{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',disposition:'attachment; filename="KPI-'+id+'.docx"'});
 });}
 @Get('review-history') reviewHistory(@Req()q:Request){return this.access(q,a=>this.service.reviewHistory(a));}
 @Get('my-evaluations/:id') evaluation(@Req()q:Request,@Param('id')id:string){return this.access(q,a=>this.service.getEvaluation(a,id));}
 @Patch('my-evaluations/:id/draft') draft(@Req()q:Request,@Param('id')id:string,@Body()b:any){return this.access(q,a=>this.service.saveDraft(a,id,b),true);}
 @Post('my-evaluations/:id/submit') submit(@Req()q:Request,@Param('id')id:string,@Body()b:any){return this.access(q,a=>this.service.submit(a,id,b),true);}
 @Get('work-library') workLibrary(@Req()q:Request){return this.access(q,a=>this.service.workLibrary(a));}
 @Post('personal-catalog') personal(@Req()q:Request,@Body()b:any){return this.access(q,a=>this.service.savePersonal(a,b),true);}
 @Patch('personal-catalog/:id') editPersonal(@Req()q:Request,@Param('id')id:string,@Body()b:any){return this.access(q,a=>this.service.savePersonal(a,b.data,id,b.revision),true);}
 @Get('my-evaluations/:id/selection') selection(@Req()q:Request,@Param('id')id:string){return this.access(q,a=>this.service.selectionOptions(a,id));}
 @Post('my-evaluations/:id/selection') selectTasks(@Req()q:Request,@Param('id')id:string,@Body()b:any){return this.access(q,a=>this.service.selectTasks(a,id,b),true);}
 @Post('my-evaluations/:id/tasks/:taskId/remove') removeTask(@Req()q:Request,@Param('id')id:string,@Param('taskId')taskId:string,@Body()b:any){return this.access(q,a=>this.service.removeSelfTask(a,id,taskId,b.revision),true);}
 @Get('reviews/:id') reviewDetail(@Req()q:Request,@Param('id')id:string){return this.access(q,a=>this.service.getReview(a,id));}
 @Post('reviews/:id/decision') reviewDecision(@Req()q:Request,@Param('id')id:string,@Body()b:any){return this.access(q,a=>this.service.decideReview(a,id,b),true);}
 @Get('reviews') reviews(@Req()q:Request){return this.access(q,a=>this.service.reviews(a));}
}
