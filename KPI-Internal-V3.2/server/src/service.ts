import {maintenanceState,maintenanceUpdate} from './maintenance';
import {scoreHistory} from './score-history';
import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { recordedTotal, SqlStore, Repository, Store, Row } from './store';
import * as D from './domain';
import {defaults,pointsOf,rating} from './rating';
import seed from './criteria-seed.json';
import {breakdownForDraft} from './score-breakdown';
import {buildKpiDocx} from './report';
export type Actor={id:string;username:string;displayName:string;role:'ADMIN'|'MANAGER'|'MEMBER';staffId:string|null;scopeUnitId:string|null;active:boolean};
const publicUser=(a:Row)=>({id:a.id,username:a.username,displayName:a.displayName,role:a.role,staffId:a.staffId??null,scopeUnitId:a.scopeUnitId??null,active:!!a.active,revision:a.revision,createdAt:a.createdAt});
const actorView=(a:Row)=>publicUser(a) as Actor;
const sorted=(rows:Row[],key:string)=>rows.sort((a,b)=>String(a[key]??'').localeCompare(String(b[key]??''),'vi'));
const must=(r:Row|undefined,msg='Không tìm thấy dữ liệu'):Row=>r??D.fail(404,msg);
const trimCode=(c:string)=>c.trim().toUpperCase();
@Injectable()
export class KpiService {
 private readonly store:Store;
 constructor(db:SqlStore){this.store=db;}
 private checkMaintenance(config:Row|undefined,role:string){
  if(role==='ADMIN')return;
  if(!config||maintenanceState(config).phase==='active')throw Object.assign(new Error('Hệ thống đang bảo trì. Chỉ quản trị viên được truy cập.'),{status:503});
 }
 async maintenance(){
  return maintenanceState(must(await this.store.get('appConfig','maintenance'),'Chưa khởi tạo lịch bảo trì'));
 }
 async setMaintenance(a:Actor,body:unknown){
  this.admin(a);
  return this.store.tx(async r=>{
   this.admin(await this.actor(r,a));
   const current=must(await r.get('appConfig','maintenance'));
   const data=maintenanceUpdate(body,current);
   await this.modify(r,'appConfig','maintenance',data,current.revision);
   await this.audit(r,a,'MAINTENANCE_'+data.mode.toUpperCase(),'appConfig','maintenance');
   return maintenanceState(must(await r.get('appConfig','maintenance')));
  });
 }
 async thresholds(a:Actor){this.admin(a);return must(await this.store.get('ratingSettings','default'));}
 async updateThresholds(a:Actor,body:unknown){
  this.admin(a);const {revision,...marks}=D.parse(D.ratingDto,body);
  return this.store.tx(async r=>{
   this.admin(await this.actor(r,a));await this.modify(r,'ratingSettings','default',marks,revision);
   await this.audit(r,a,'UPDATE','ratingSettings','default');
   return must(await r.get('ratingSettings','default'));
  });
 }
 async initialize(){
  await this.store.tx(async r=>{
   if(!await r.get('appConfig','maintenance'))await r.insert('appConfig',{id:'maintenance',mode:'off',message:'',startsAt:null,expectedEndAt:null,...D.stamp()});
   if(!await r.get('ratingSettings','default'))await r.insert('ratingSettings',{id:'default',...defaults,...D.stamp()});
   if(!(await r.list('units')).length)await r.insert('units',{id:D.id(),code:'DONVI',name:process.env.UNIT_NAME||'Đơn vị',parentId:null,active:true,...D.stamp()});
   if(!(await r.list('users')).length){
    const username=D.parse(D.username,process.env.BOOTSTRAP_ADMIN_USERNAME||'admin');
    const passwordHash=await D.hash(process.env.BOOTSTRAP_ADMIN_PASSWORD||'');
    await r.insert('users',{id:D.id(),username,usernameNorm:username.toLowerCase(),passwordHash,displayName:'Quản trị viên',role:'ADMIN',staffId:null,scopeUnitId:null,active:true,...D.stamp()});
   }
   for(const t of seed.templates){
    const existing=(await r.list('templates',{code:t.code,versionName:t.templateVersion}))[0];
    if(existing){if(existing.sourceHash!==t.sourceSha256)D.fail(409,'Bộ tiêu chí nguồn đã thay đổi');continue;}
    const tid=D.id();
    await r.insert('templates',{id:tid,code:t.code,sourceLabel:t.sourceLabel,sourceFile:t.sourceFile,sourceHash:t.sourceSha256,versionName:t.templateVersion,scale:t.scale});
    for(const [i,s] of t.sections.entries()){
     const sid=D.id();await r.insert('sections',{id:sid,templateId:tid,code:s.code,title:s.title,maxPoints:s.maxPoints,sortOrder:i+1});
     for(const [j,c] of s.items.entries())await r.insert('criteria',{id:D.id(),sectionId:sid,code:c.key,printedLabel:c.labelAsPrinted,description:c.description,maxPoints:c.maxPoints,sortOrder:j+1});
    }
   }
   // Product types only: no official point values are seeded.
   if(!(await r.list('types')).length)for(const [code,name] of [['CV','Công văn'],['TT','Tờ trình'],['BC','Báo cáo'],['THONGTU','Thông tư'],['QD','Quy định'],['KH','Kế hoạch'],['TS','Trinh sát']])await r.insert('types',{id:D.id(),code,name,active:true,...D.stamp()});
   if(!(await r.list('types',{code:'KH'})).length)await r.insert('types',{id:D.id(),code:'KH',name:'Kế hoạch',active:true,...D.stamp()});
  });
 }
 private admin(a:Actor){if(a.role!=='ADMIN')D.fail(403,'Chỉ quản trị viên có quyền');}
 private manager(a:Actor){if(a.role==='MEMBER')D.fail(403,'Không có quyền quản lý');}
 private async scope(a:Actor,r:Repository){const units=await r.list('units');return a.role==='ADMIN'?new Set(units.map(x=>x.id)):D.descendants(units,a.scopeUnitId);}
 private async hasUnit(a:Actor,r:Repository,unitId:string|null){
  if(a.role==='ADMIN')return true;if(!unitId||a.role!=='MANAGER')return false;return (await this.scope(a,r)).has(unitId);
 }
 private async actor(r:Repository,a:Actor):Promise<Actor>{
  const user=await r.get('users',a.id);if(!user?.active)D.fail(401,'Tài khoản không còn hoạt động');
  return actorView(user!);
 }
 private async audit(r:Repository,a:Actor,action:string,entityType:string,entityId:string){await r.insert('audit',{id:D.id(),actorId:a.id,action,entityType,entityId,createdAt:D.now()});}
 private async unique(r:Repository,t:any,field:string,value:string,except?:string){if((await r.list(t)).some(x=>x.id!==except&&String(x[field]).toLowerCase()===value.toLowerCase()))D.fail(409,'Mã hoặc tên đăng nhập đã tồn tại');}
 private async modify(r:Repository,t:any,id:string,changes:any,revision:string){if(!await r.update(t,id,{...changes,revision:D.rev(),updatedAt:D.now()},revision))D.fail(409,'Dữ liệu đã thay đổi, vui lòng tải lại');}
 async login(username:string,password:string){
  if(typeof username!=='string'||username.length>100||typeof password!=='string'||password.length>128)D.fail(401,'Sai thông tin đăng nhập');
  const user=(await this.store.list('users',{usernameNorm:username.trim().toLowerCase()}))[0];
  const ok=await D.check(password,user?.passwordHash||'scrypt$'+'0'.repeat(32)+'$'+'0'.repeat(128));
  if(!user?.active||!ok)D.fail(401,'Sai tài khoản, mật khẩu hoặc tài khoản bị khóa');
  return this.store.tx(async r=>{
   const actual=await r.get('users',user.id);
   if(!actual?.active||actual.passwordHash!==user.passwordHash||actual.usernameNorm!==user.usernameNorm)D.fail(401,'Tài khoản vừa thay đổi');
   this.checkMaintenance(await r.get('appConfig','maintenance'),actual!.role);
   const token=randomBytes(32).toString('hex');await r.insert('sessions',{id:D.tokenHash(token),userId:user.id,expiresAt:D.now()+8*60*60*1000,createdAt:D.now()});
   // Clean expired sessions for this account.
   for(const s of await r.list('sessions',{userId:user.id}))if(s.expiresAt<D.now())await r.remove('sessions',{id:s.id});
   return {token,user:publicUser(actual!)};
  });
 }
 async auth(token?:string,statusOnly=false):Promise<Actor>{
  if(!token||!/^[0-9a-f]{64}$/.test(token))D.fail(401,'Vui lòng đăng nhập');
  const s=await this.store.get('sessions',D.tokenHash(token!));
  if(!s||Number(s.expiresAt)<=D.now())D.fail(401,'Phiên đăng nhập hết hạn');
  const {user:a,config}=!statusOnly&&this.store.userWithMaintenance
   ?await this.store.userWithMaintenance(s!.userId)
   :{user:await this.store.get('users',s!.userId),config:statusOnly?undefined:await this.store.get('appConfig','maintenance')};
  if(!a?.active)D.fail(401,'Tài khoản không hoạt động');
  if(!statusOnly)this.checkMaintenance(config,a!.role);
  return actorView(a!);
 }
 async logout(token?:string){if(token&&/^[0-9a-f]{64}$/.test(token))await this.store.remove('sessions',{id:D.tokenHash(token)});}
 async changePassword(a:Actor,body:unknown,sessionToken?:string){
  const v=D.parse(D.changePasswordDto,body);
  return this.store.tx(async r=>{a=await this.actor(r,a);const u=must(await r.get('users',a.id));if(!await D.check(v.oldPassword,u.passwordHash))D.fail(403,'Mật khẩu hiện tại không đúng');
   await this.modify(r,'users',u.id,{passwordHash:await D.hash(v.newPassword)},u.revision);
   for(const s of await r.list('sessions',{userId:a.id}))if(s.id!==D.tokenHash(sessionToken||''))await r.remove('sessions',{id:s.id});
   await this.audit(r,a,'CHANGE_PASSWORD','users',a.id);return {ok:true};
  });
 }
 async ownProfile(a:Actor,r:Repository=this.store){
  const st=await this.activeStaff(r,a);
  return {rankName:st.rankName??'',positionName:st.positionName??'',revision:st.revision};
 }
 async updateOwnProfile(a:Actor,body:unknown){
  const schema=D.staffDto.pick({rankName:true,positionName:true}).required().extend({revision:D.revision}).strict();
  const {revision,rankName,positionName}=D.parse(schema,body);
  return this.store.tx(async r=>{
   const user=await this.actor(r,a);
   const staff=await this.activeStaff(r,user);
   await this.modify(r,'staff',staff.id,{rankName,positionName},revision);
   await this.audit(r,user,'UPDATE_PROFILE','staff',staff.id);
   return this.ownProfile(user,r);
  });
 }
 async references(a:Actor){
  const r=this.store,units=await r.list('units'),sc=await this.scope(a,r);
  const visibleUnits=a.role==='ADMIN'?units:a.role==='MANAGER'?units.filter(u=>sc.has(u.id)):units.filter(u=>u.id===a.scopeUnitId);
  const staff=a.role==='ADMIN'?await r.list('staff'):a.role==='MANAGER'?(await r.list('staff')).filter(s=>sc.has(s.unitId)):a.staffId?(await r.list('staff',{id:a.staffId})):[];
  return {units:sorted(visibleUnits,'name'),staff:sorted(staff,'fullName'),types:sorted(await r.list('types'),'name'),periods:(await r.list('periods')).sort((x,y)=>y.year-x.year||y.month-x.month),scorePolicyReady:true};
 }
 async saveUnit(a:Actor,body:unknown,unitId?:string,revision?:string){
  this.admin(a);const v=D.parse(D.unitDto,body);return this.store.tx(async r=>{a=await this.actor(r,a);this.admin(a);
   const key=unitId||D.id(),old=unitId?must(await r.get('units',unitId)):null;
   await this.unique(r,'units','code',v.code,unitId);
   const units=await r.list('units');
   if(v.parentId){if(!units.some(u=>u.id===v.parentId&&u.active))D.fail(422,'Đơn vị cấp trên không hợp lệ');if(D.descendants(units,key).has(v.parentId))D.fail(422,'Không thể tạo vòng lặp đơn vị');}
   if(!v.active&&((await r.list('staff',{unitId:key})).some(s=>s.active)||units.some(u=>u.parentId===key&&u.active)))D.fail(422,'Còn cán bộ hoặc đơn vị con hoạt động');
   const data={...v,code:trimCode(v.code)};
   if(old)await this.modify(r,'units',key,data,D.parse(D.revision,revision));else await r.insert('units',{id:key,...data,...D.stamp()});
   await this.audit(r,a,old?'UPDATE':'CREATE','units',key);return must(await r.get('units',key));
  });
 }
 async saveStaff(a:Actor,body:unknown,staffId?:string,revision?:string){
  this.admin(a);const v=D.parse(D.staffDto,body);return this.store.tx(async r=>{a=await this.actor(r,a);this.admin(a);
   const key=staffId||D.id(),old=staffId?must(await r.get('staff',staffId)):null;
   await this.unique(r,'staff','code',v.code,staffId);
   if(!(await r.get('units',v.unitId))?.active)D.fail(422,'Đơn vị không hoạt động');
   if(v.approvalLevels===1&&v.reviewer2Id)D.fail(422,'Tuyến 1 cấp không có người duyệt cấp 2');
   if(v.reviewer1Id===key||v.reviewer2Id===key||(v.reviewer1Id&&v.reviewer1Id===v.reviewer2Id))D.fail(422,'Tuyến duyệt không hợp lệ');
   for(const reviewer of [v.reviewer1Id,v.reviewer2Id])if(reviewer&&!(await r.get('staff',reviewer))?.active)D.fail(422,'Người duyệt không hoạt động');
   // Prevent cycles in direct reporting/approval chains (reviewer must be another person).
   const all=await r.list('staff');const by=new Map(all.map(s=>[s.id,s]));by.set(key,{id:key,...v});
   const visit=(target:string,seen:Set<string>):boolean=>{if(target===key)return true;if(seen.has(target))return false;seen.add(target);const s=by.get(target);return [s?.reviewer1Id,s?.reviewer2Id].some(x=>x&&visit(x,seen));};
   for(const reviewer of [v.reviewer1Id,v.reviewer2Id])if(reviewer&&visit(reviewer,new Set()))D.fail(422,'Tuyến duyệt tạo vòng lặp');
   if(!v.active&&(await r.list('users',{staffId:key})).some(u=>u.active))D.fail(422,'Cần khóa tài khoản liên kết trước');
   const data={...v,code:trimCode(v.code)};
   if(old)await this.modify(r,'staff',key,data,D.parse(D.revision,revision));else await r.insert('staff',{id:key,...data,...D.stamp()});
   await this.audit(r,a,old?'UPDATE':'CREATE','staff',key);return must(await r.get('staff',key));
  });
 }
 async users(a:Actor){this.admin(a);return (await this.store.list('users')).map(publicUser);}
 async saveUser(a:Actor,body:unknown,userId?:string,revision?:string){
  this.admin(a);const v=D.parse(D.userDto,body);return this.store.tx(async r=>{a=await this.actor(r,a);this.admin(a);
   const key=userId||D.id(),old=userId?must(await r.get('users',userId)):null;
   if(userId===a.id&&(!v.active||v.role!=='ADMIN'))D.fail(403,'Không thể tự hạ quyền hoặc khóa tài khoản');
   await this.unique(r,'users','usernameNorm',v.username.toLowerCase(),userId);
   if(v.role==='MEMBER'&&!v.staffId)D.fail(422,'Tài khoản cán bộ phải liên kết hồ sơ');
   if(v.role==='MANAGER'&&!v.scopeUnitId)D.fail(422,'Quản lý phải có phạm vi đơn vị');
   if(v.staffId){
    const st=await r.get('staff',v.staffId);if(!st?.active&&v.active)D.fail(422,'Hồ sơ không hoạt động');
    if((await r.list('users',{staffId:v.staffId})).some(x=>x.id!==key))D.fail(409,'Hồ sơ đã có tài khoản');
   }
   if(v.scopeUnitId&&!(await r.get('units',v.scopeUnitId))?.active)D.fail(422,'Phạm vi không hoạt động');
   if(!old&&!v.password)D.fail(400,'Tài khoản mới cần mật khẩu');
   const {password,...rest}=v;
   const changes={...rest,usernameNorm:v.username.toLowerCase(),passwordHash:password?await D.hash(password):old!.passwordHash};
   if(old){await this.modify(r,'users',key,changes,D.parse(D.revision,revision));if(password||!v.active||old.role!==v.role||old.staffId!==v.staffId||old.scopeUnitId!==v.scopeUnitId)await r.remove('sessions',{userId:key});}
   else await r.insert('users',{id:key,...changes,...D.stamp()});
   await this.audit(r,a,old?'UPDATE':'CREATE','users',key);return publicUser(must(await r.get('users',key)));
  });
 }
 async saveType(a:Actor,body:unknown,typeId?:string,revision?:string){
  this.admin(a);const v=D.parse(D.typeDto,body);return this.store.tx(async r=>{a=await this.actor(r,a);this.admin(a);
   const key=typeId||D.id();await this.unique(r,'types','code',v.code,typeId);
   if(typeId){must(await r.get('types',typeId));await this.modify(r,'types',key,{...v,code:trimCode(v.code)},D.parse(D.revision,revision));}
   else await r.insert('types',{id:key,...v,code:trimCode(v.code),...D.stamp()});
   await this.audit(r,a,typeId?'UPDATE':'CREATE','types',key);return must(await r.get('types',key));
  });
 }
 private async catalogVisible(a:Actor,r:Repository,c:Row){
  if(a.role==='ADMIN'||c.ownerUnitId===null)return true;
  const units=await r.list('units');
  return (await this.scope(a,r)).has(c.ownerUnitId)||D.descendants(units,c.ownerUnitId).has(a.scopeUnitId||'');
 }
 async catalog(a:Actor){
  this.manager(a);const r=this.store,cs=await r.list('catalog'),versions=await r.list('versions'),targets=await r.list('targets');
  const visible:any[]=[];for(const c of cs)if(await this.catalogVisible(a,r,c))visible.push({...c,canEdit:await this.hasUnit(a,r,c.ownerUnitId),versions:versions.filter(v=>v.catalogId===c.id).map(v=>({...v,subjectTypes:targets.filter(t=>t.versionId===v.id).map(t=>t.subjectType)})).sort((x:any,y:any)=>y.versionNo-x.versionNo)});
  return visible.sort((x,y)=>String(x.versions[0]?.name||'').localeCompare(String(y.versions[0]?.name||''),'vi')||x.code.localeCompare(y.code));
 }
 private async createVersion(r:Repository,a:Actor,c:Row,v:DVersion){
  const type=must(await r.get('types',v.productTypeId),'Không tìm thấy loại sản phẩm');if(!type.active)D.fail(422,'Loại sản phẩm ngừng áp dụng');
  const previous=await r.list('versions',{catalogId:c.id});
  const key=D.id(),{subjectTypes,...fields}=v;
  await r.insert('versions',{id:key,catalogId:c.id,versionNo:Math.max(0,...previous.map(x=>x.versionNo))+1,...fields,productLabel:type.name,state:'DRAFT',createdBy:a.id,publishedAt:null,...D.stamp()});
  for(const subjectType of subjectTypes)await r.insert('targets',{id:D.id(),versionId:key,subjectType});
  await this.audit(r,a,'CREATE_VERSION','catalog',c.id);return must(await r.get('versions',key));
 }
 async createCatalog(a:Actor,body:unknown){
  this.manager(a);const v=D.parse(D.catalogDto,body);return this.store.tx(async r=>{a=await this.actor(r,a);this.manager(a);
   if(!await this.hasUnit(a,r,v.ownerUnitId))D.fail(403,'Kho nhiệm vụ ngoài phạm vi quản lý');
   if(v.ownerUnitId&&!(await r.get('units',v.ownerUnitId))?.active)D.fail(422,'Đơn vị không hoạt động');
   const catalogId=D.id(),code=v.code?trimCode(v.code):'KPI-'+catalogId.toUpperCase();await this.unique(r,'catalog','code',code);
   const c={id:catalogId,code,ownerUnitId:v.ownerUnitId,createdBy:a.id,createdAt:D.now()};
   await r.insert('catalog',c);return this.createVersion(r,a,c,v.version);
  });
 }
 async addVersion(a:Actor,catalogId:string,body:unknown){
  this.manager(a);const v=D.parse(D.versionDto,body);return this.store.tx(async r=>{a=await this.actor(r,a);this.manager(a);const c=must(await r.get('catalog',catalogId));if(!await this.hasUnit(a,r,c.ownerUnitId))D.fail(403,'Ngoài phạm vi');return this.createVersion(r,a,c,v);});
 }
 async publishVersion(a:Actor,versionId:string,revision:string){
  this.manager(a);return this.store.tx(async r=>{a=await this.actor(r,a);this.manager(a);const v=must(await r.get('versions',versionId));const c=must(await r.get('catalog',v.catalogId));
   if(!await this.hasUnit(a,r,c.ownerUnitId))D.fail(403,'Ngoài phạm vi');if(v.state!=='DRAFT')D.fail(409,'Phiên bản đã công bố');
   if(!(await r.get('types',v.productTypeId))?.active)D.fail(422,'Loại sản phẩm ngừng áp dụng');
   if(v.applyYear!=null&&(await r.list('versions',{catalogId:c.id})).some(x=>x.state==='PUBLISHED'&&x.applyYear===v.applyYear&&x.versionNo>v.versionNo))D.fail(409,'Đã có phiên bản mới hơn được công bố cho năm này');
   if(v.applyYear==null&&(await r.list('versions',{catalogId:c.id})).some(x=>x.state==='PUBLISHED'&&x.applyYear==null&&x.validFrom===v.validFrom))D.fail(409,'Đã có phiên bản công bố cùng thời điểm hiệu lực');
   await this.modify(r,'versions',versionId,{state:'PUBLISHED',publishedAt:D.now()},D.parse(D.revision,revision));await this.audit(r,a,'PUBLISH_VERSION','catalog',c.id);return must(await r.get('versions',versionId));
  });
 }
 async createPeriod(a:Actor,body:unknown){
  this.admin(a);const v=D.parse(D.periodDto,body);return this.store.tx(async r=>{a=await this.actor(r,a);this.admin(a);
   if((await r.list('periods',{year:v.year,month:v.month})).some(p=>(p.kind||'MONTH')===v.kind))D.fail(409,'Kỳ đã tồn tại');
   const row={id:D.id(),...v,label:v.label||(v.kind==='YEAR'?'Năm '+v.year:v.kind==='QUARTER'?'Quý '+Math.ceil(v.month/3)+'/'+v.year:'Tháng '+String(v.month).padStart(2,'0')+'/'+v.year),state:'PLANNING',...D.stamp()};
   await r.insert('periods',row);await this.audit(r,a,'CREATE','periods',row.id);return row;
  });
 }
 async openPeriod(a:Actor,id:string,revision:string){
  this.admin(a);return this.store.tx(async r=>{a=await this.actor(r,a);this.admin(a);const p=must(await r.get('periods',id));
   if(p.state!=='PLANNING')D.fail(409,'Kỳ không ở trạng thái lập kế hoạch');
   await this.modify(r,'periods',id,{state:'OPEN'},D.parse(D.revision,revision));await this.audit(r,a,'OPEN','periods',id);return must(await r.get('periods',id));
  });
 }
 private async validatePlan(r:Repository,a:Actor,v:DBatch){
  this.manager(a);if(!await this.hasUnit(a,r,v.ownerUnitId))D.fail(403,'Phạm vi kế hoạch không hợp lệ');
  const period=must(await r.get('periods',v.periodId),'Kỳ không tồn tại');if(period.state==='CLOSED')D.fail(422,'Kỳ đã khóa');if(period.kind&&period.kind!=='MONTH')D.fail(422,'Giao nhiệm vụ V2 chỉ dùng kỳ tháng; kỳ quý/năm tự chọn từ kho KPI');
  const units=await r.list('units'),allStaff=await r.list('staff'),catalog=await r.list('catalog'),versions=await r.list('versions'),targets=await r.list('targets'),availableTypes=await r.list('types');
  const scope=await this.scope(a,r),batchScope=v.ownerUnitId?D.descendants(units,v.ownerUnitId):scope;
  if(v.ownerUnitId&&!units.some(u=>u.id===v.ownerUnitId&&u.active))D.fail(422,'Đơn vị kế hoạch không hoạt động');
  const selected=v.staffIds.map(x=>{const st=allStaff.find(s=>s.id===x);if(!st?.active||!scope.has(st.unitId)||!batchScope.has(st.unitId))D.fail(422,'Có cán bộ không hoạt động hoặc ngoài phạm vi');return st!;});
  if(v.items.reduce((n,i)=>n+i.staffIds.length,0)>5000)D.fail(422,'Giới hạn 5.000 nhiệm vụ cá nhân mỗi đợt');
  const periodKey=period.year*100+period.month,existing=await r.list('assignments',{periodId:v.periodId});
  const selfSelected=await r.list('selfTasks'), evaluations=await r.list('evaluations',{periodId:v.periodId});
  const selectedCatalogs=new Set<string>(),data:any[]=[];const errors:string[]=[];
  for(const item of v.items){
   const version=versions.find(x=>x.id===item.catalogVersionId);
   if(!version||version.state!=='PUBLISHED')D.fail(422,'Nhiệm vụ chưa công bố');
   const c=must(catalog.find(x=>x.id===version!.catalogId));
   if(D.effectiveVersion(versions,c.id,periodKey)?.id!==version!.id)D.fail(422,'Phiên bản nhiệm vụ không còn hiệu lực trong kỳ: '+c.code);
   if(!availableTypes.some(x=>x.id===version!.productTypeId&&x.active))D.fail(422,'Loại sản phẩm ngừng áp dụng: '+c.code);
   if(selectedCatalogs.has(c.id))D.fail(422,'Trùng mã nhiệm vụ trong kế hoạch');selectedCatalogs.add(c.id);
   const eligible=targets.filter(t=>t.versionId===version!.id).map(t=>t.subjectType);
   const catalogScope=c.ownerUnitId?D.descendants(units,c.ownerUnitId):new Set(units.map(x=>x.id));
   for(const staff of selected.filter(s=>item.staffIds.includes(s.id))){
    if(!eligible.includes(staff.subjectType)||!catalogScope.has(staff.unitId)){errors.push(staff.fullName+' không thuộc đối tượng/phạm vi của '+c.code);continue;}
    if(existing.some(x=>x.staffId===staff.id&&x.catalogId===c.id)||selfSelected.some(x=>x.catalogId===c.id&&evaluations.some(e=>e.id===x.evaluationId&&e.staffId===staff.id))){errors.push(staff.fullName+' đã được giao '+c.code+' trong kỳ');continue;}
    const unit=must(units.find(x=>x.id===staff.unitId));
    data.push({staff,unit,catalog:c,version:version!,item,assignedPoints:D.totalPoints(Number(version!.unitPoints),item.quantity)});
   }
  }
  if(errors.length)D.fail(422,errors.slice(0,6).join('; ')+(errors.length>6?' (và '+(errors.length-6)+' lỗi khác)':''));
  const warnings=selected.filter(s=>!s.reviewer1Id||(s.approvalLevels===2&&!s.reviewer2Id)).map(s=>s.fullName+' chưa đủ tuyến duyệt (cần cấu hình trước giai đoạn gửi duyệt).');
  return {period,data,warnings,staffCount:selected.length,itemCount:v.items.length,totalAssignments:data.length,totalPoints:data.reduce((s,x)=>s+Math.round(x.assignedPoints*10000),0)/10000};
 }
 async previewBatch(a:Actor,body:unknown){const v=D.parse(D.batchDto,body);const p=await this.validatePlan(this.store,a,v);return {staffCount:p.staffCount,itemCount:p.itemCount,totalAssignments:p.totalAssignments,totalPoints:p.totalPoints,warnings:p.warnings,rows:p.data.slice(0,100).map(x=>({staffId:x.staff.id,staffName:x.staff.fullName,taskName:x.version.name,code:x.catalog.code,quantity:x.item.quantity,unitPoints:Number(x.version.unitPoints),assignedPoints:x.assignedPoints}))};}
 private async writeBatchItems(r:Repository,batchId:string,v:DBatch){
  for(const item of v.items){const {staffIds,...fields}=item,batchItemId=D.id();await r.insert('batchItems',{id:batchItemId,batchId,...fields,dueDate:null});
   for(const staffId of staffIds)await r.insert('batchItemRecipients',{id:D.id(),batchItemId,staffId});
  }
  // Batch-wide recipients are a distinct union for historical compatibility and summary.
  for(const staffId of v.staffIds)await r.insert('batchRecipients',{id:D.id(),batchId,staffId});
 }
 async createBatch(a:Actor,body:unknown){
  const v=D.parse(D.batchDto,body);return this.store.tx(async r=>{a=await this.actor(r,a);await this.validatePlan(r,a,v);const key=D.id();
   await r.insert('batches',{id:key,periodId:v.periodId,name:v.name,ownerUnitId:v.ownerUnitId,state:'DRAFT',createdBy:a.id,publishedAt:null,...D.stamp()});
   await this.writeBatchItems(r,key,v);
   await this.audit(r,a,'CREATE','batches',key);return must(await r.get('batches',key));
  });
 }
 async editBatch(a:Actor,batchId:string,body:unknown,revision:string){
  const v=D.parse(D.batchDto,body);return this.store.tx(async r=>{a=await this.actor(r,a);this.manager(a);const old=must(await r.get('batches',batchId));
   if(!await this.hasUnit(a,r,old.ownerUnitId))D.fail(403,'Ngoài phạm vi');
   if(old.state!=='DRAFT'||old.revision!==D.parse(D.revision,revision))D.fail(409,'Bản nháp đã thay đổi hoặc đã công bố');
   await this.validatePlan(r,a,v);
   for(const bi of await r.list('batchItems',{batchId}))await r.remove('batchItemRecipients',{batchItemId:bi.id});
   await r.remove('batchItems',{batchId});await r.remove('batchRecipients',{batchId});
   await this.writeBatchItems(r,batchId,v);
   await this.modify(r,'batches',batchId,{periodId:v.periodId,name:v.name,ownerUnitId:v.ownerUnitId},revision);
   await this.audit(r,a,'EDIT_DRAFT','batches',batchId);return must(await r.get('batches',batchId));
  });
 }
 async batches(a:Actor){
  this.manager(a);const r=this.store;const scope=await this.scope(a,r),rows=await r.list('batches'),items=await r.list('batchItems'),receivers=await r.list('batchRecipients'),itemReceivers=await r.list('batchItemRecipients'),periods=await r.list('periods'),staff=await r.list('staff'),versions=await r.list('versions'),assignments=await r.list('assignments');
  return rows.filter(b=>a.role==='ADMIN'||(b.ownerUnitId&&scope.has(b.ownerUnitId))).map(b=>({...b,period:periods.find(p=>p.id===b.periodId),items:items.filter(i=>i.batchId===b.id).map(i=>({...i,taskName:versions.find(v=>v.id===i.catalogVersionId)?.name,staffIds:itemReceivers.filter(x=>x.batchItemId===i.id).map(x=>x.staffId),recipients:itemReceivers.filter(x=>x.batchItemId===i.id).map(x=>({staffId:x.staffId,fullName:staff.find(t=>t.id===x.staffId)?.fullName}))})),recipients:receivers.filter(t=>t.batchId===b.id).map(t=>({staffId:t.staffId,fullName:staff.find(s=>s.id===t.staffId)?.fullName})),assignmentCount:assignments.filter(x=>x.batchId===b.id).length})).sort((x:any,y:any)=>y.createdAt-x.createdAt);
 }
 async publishBatch(a:Actor,batchId:string,revision:string){
  this.manager(a);return this.store.tx(async r=>{a=await this.actor(r,a);this.manager(a);const b=must(await r.get('batches',batchId));
   if(!await this.hasUnit(a,r,b.ownerUnitId))D.fail(403,'Ngoài phạm vi');if(b.state!=='DRAFT')D.fail(409,'Đợt đã công bố');
   if(b.revision!==D.parse(D.revision,revision))D.fail(409,'Kế hoạch đã thay đổi');
   const items=[];for(const i of await r.list('batchItems',{batchId})){const staffIds=(await r.list('batchItemRecipients',{batchItemId:i.id})).map(x=>x.staffId);items.push({catalogVersionId:i.catalogVersionId,quantity:i.quantity,dueDate:i.dueDate,note:i.note,staffIds});}
   const v=D.parse(D.batchDto,{periodId:b.periodId,name:b.name,ownerUnitId:b.ownerUnitId,items});
   return this.publishPlan(r,a,b,v,revision);
  });
 }
 private async publishPlan(r:Repository,a:Actor,b:Row,v:DBatch,revision:string){
  const p=await this.validatePlan(r,a,v);
  if(p.period.state!=='OPEN')D.fail(422,'Cần mở kỳ đánh giá trước khi công bố nhiệm vụ');
  for(const entry of p.data){
   const {staff,unit,catalog,version,item,assignedPoints}=entry;
   await r.insert('assignments',{id:D.id(),batchId:b.id,periodId:b.periodId,staffId:staff.id,catalogId:catalog.id,catalogVersionId:version.id,
    subjectType:staff.subjectType,unitIdSnapshot:staff.unitId,staffNameSnapshot:staff.fullName,unitNameSnapshot:unit.name,catalogCode:catalog.code,
    taskName:version.name,productLabel:version.productLabel,description:version.description,unitPoints:version.unitPoints,quantity:item.quantity,assignedPoints,
    keyGroup:version.keyGroup,ruleReference:version.ruleReference,dueDate:null,note:item.note,createdAt:D.now()});
  }
  for(const staffId of v.staffIds){
   const st=must(await r.get('staff',staffId));const existing=(await r.list('evaluations',{periodId:b.periodId,staffId}))[0];
   if(existing){if(existing.state!=='DRAFT'||existing.subjectType!==st.subjectType)D.fail(409,'Phiếu kỳ đã thay đổi trạng thái hoặc đối tượng, không thể giao bổ sung');
    await this.modify(r,'evaluations',existing.id,{},existing.revision);continue;}
   await this.createEvaluation(r,st,p.period);
  }
  await this.modify(r,'batches',b.id,{state:'PUBLISHED',publishedAt:D.now()},revision);await this.audit(r,a,'PUBLISH','batches',b.id);return {id:b.id,created:p.data.length,warnings:p.warnings};
 }
 private async createEvaluation(r:Repository,st:Row,period:Row){
  const t=must((await r.list('templates',{code:st.subjectType==='CBCS'?'KPI-CB':'KPI-LDCH'}))[0],'Thiếu mẫu tiêu chí');
  const unit=must(await r.get('units',st.unitId));
  const e={id:D.id(),periodId:period.id,staffId:st.id,templateId:t.id,subjectType:st.subjectType,staffNameSnapshot:st.fullName,unitNameSnapshot:unit.name,rankSnapshot:st.rankName,positionSnapshot:st.positionName,specialtySnapshot:st.specialty,
   reviewer1Id:st.reviewer1Id,reviewer2Id:st.reviewer2Id,approvalLevels:st.approvalLevels,state:'DRAFT',...D.stamp()};
  await r.insert('evaluations',e);return e;
 }
 async startEvaluation(a:Actor,body:unknown){
  // The period is an internal key, created automatically when a staff member first selects it.
  const raw=body as any,legacy=raw?.periodId?D.parse(D.key,raw.periodId):null;
  const choice=legacy?null:D.parse(D.periodDto,{year:raw?.year,month:raw?.month,kind:raw?.kind});
  return this.store.tx(async r=>{a=await this.actor(r,a);const st=await this.activeStaff(r,a);
   let period=legacy?must(await r.get('periods',legacy)): (await r.list('periods',{year:choice!.year,month:choice!.month})).find(p=>(p.kind||'MONTH')===choice!.kind);
   if(!period){
    const v=choice!;
    period={id:D.id(),...v,label:v.kind==='YEAR'?'Năm '+v.year:v.kind==='QUARTER'?'Quý '+Math.ceil(v.month/3)+'/'+v.year:'Tháng '+String(v.month).padStart(2,'0')+'/'+v.year,state:'OPEN',...D.stamp()};
    await r.insert('periods',period);await this.audit(r,a,'AUTO_CREATE','periods',period.id);
   }
   const existing=(await r.list('evaluations',{periodId:period.id,staffId:st.id}))[0];
   if(period.state==='CLOSED'){if(existing)return {id:existing.id};D.fail(422,'Kỳ đã khóa theo dữ liệu cũ');}
   if(period.state==='PLANNING'&&!legacy){
    await this.modify(r,'periods',period.id,{state:'OPEN'},period.revision);await this.audit(r,a,'AUTO_OPEN','periods',period.id);
    period=must(await r.get('periods',period.id));
   }
   if(period.state!=='OPEN')D.fail(422,'Kỳ chưa mở');
   if(existing)return {id:existing.id};
   const e=await this.createEvaluation(r,st,period);await this.audit(r,a,'START','evaluations',e.id);return {id:e.id};
  });
 }
 async listProposals(a:Actor){
  this.admin(a);const r=this.store,rows=await r.list('proposals'),evaluations=await r.list('evaluations'),periods=await r.list('periods');
  return rows.map(p=>{const e=evaluations.find(x=>x.id===p.evaluationId);return {...p,staffName:e?.staffNameSnapshot,unitName:e?.unitNameSnapshot,subjectType:e?.subjectType,period:periods.find(x=>x.id===p.periodId)};}).sort((x:any,y:any)=>Number(y.createdAt)-Number(x.createdAt));
 }
 async submitProposal(a:Actor,evalId:string,body:unknown){
  const v=D.parse(D.proposalDto,body);
  return this.store.tx(async r=>{a=await this.actor(r,a);const e=must(await r.get('evaluations',evalId));if(!a.staffId||e.staffId!==a.staffId)D.fail(403,'Chỉ đề xuất cho phiếu của mình');
   const st=must(await r.get('staff',e.staffId)),period=must(await r.get('periods',e.periodId));
   if((period.kind&&period.kind!=='MONTH')||!st.active||st.subjectType!==e.subjectType||e.state!=='DRAFT'||period.state!=='OPEN')D.fail(409,'Phiếu hoặc kỳ không cho đề xuất');
   const type=must(await r.get('types',v.productTypeId));if(!type.active)D.fail(422,'Loại sản phẩm ngừng áp dụng');
   if((await r.list('proposals',{evaluationId:evalId})).some(p=>p.status!=='REJECTED'&&String(p.name).trim().toLowerCase()===v.name.toLowerCase()))D.fail(409,'Nhiệm vụ đã được đề xuất trong phiếu này');
   const row={id:D.id(),evaluationId:evalId,staffId:e.staffId,periodId:e.periodId,...v,productLabel:type.name,status:'PENDING',reviewNote:'',reviewedBy:null,reviewedAt:null,catalogVersionId:null,assignmentId:null,approvedQuantity:null,...D.stamp()};
   await r.insert('proposals',row);await this.audit(r,a,'PROPOSE','proposals',row.id);return row;
  });
 }
 async decideProposal(a:Actor,proposalId:string,body:unknown){
  this.admin(a);const v=D.parse(D.proposalDecisionDto,body);
  return this.store.tx(async r=>{a=await this.actor(r,a);this.admin(a);const p=must(await r.get('proposals',proposalId));
   if(p.status!=='PENDING'||p.revision!==v.revision)D.fail(409,'Đề xuất đã được xử lý hoặc đã thay đổi');
   const reviewed={reviewedBy:a.id,reviewedAt:D.now(),reviewNote:v.reviewNote};
   if(v.decision==='REJECT'){
    await this.modify(r,'proposals',p.id,{...reviewed,status:'REJECTED'},v.revision);await this.audit(r,a,'REJECT','proposals',p.id);return must(await r.get('proposals',p.id));
   }
   const e=must(await r.get('evaluations',p.evaluationId)),period=must(await r.get('periods',p.periodId)),staff=must(await r.get('staff',p.staffId));
   if(e.staffId!==p.staffId||e.periodId!==p.periodId||!staff.active||staff.subjectType!==e.subjectType||e.state!=='DRAFT'||period.state!=='OPEN')D.fail(409,'Phiếu đã thay đổi hoặc kỳ không còn mở');
   let version:Row;
   if(v.decision==='APPROVE_NEW'){
    const c=v.catalog,cv=c.version;
    if(cv.applyYear!==period.year||cv.monthMask==null||!(cv.monthMask&(1<<(period.month-1))))D.fail(422,'Thời gian áp dụng phải bao gồm tháng đề xuất');
    if(!cv.subjectTypes.includes(e.subjectType))D.fail(422,'Đối tượng áp dụng phải bao gồm người đề xuất');
    if(c.ownerUnitId&&(!(await r.get('units',c.ownerUnitId))?.active||!D.descendants(await r.list('units'),c.ownerUnitId).has(staff.unitId)))D.fail(422,'Phạm vi kho phải bao gồm người đề xuất');
    const catalogId=D.id(),code=c.code?trimCode(c.code):'KPI-'+catalogId.toUpperCase();await this.unique(r,'catalog','code',code);
    const row={id:catalogId,code,ownerUnitId:c.ownerUnitId,createdBy:a.id,createdAt:D.now()};
    await r.insert('catalog',row);version=await this.createVersion(r,a,row,cv);
    await this.modify(r,'versions',version.id,{state:'PUBLISHED',publishedAt:D.now()},version.revision);await this.audit(r,a,'PUBLISH_VERSION','catalog',row.id);
   }else version=must(await r.get('versions',v.catalogVersionId),'Không tìm thấy nhiệm vụ');
   // The regular assignment pipeline checks effective version, scope, duplicate and subject rules.
   const batchId=D.id(),plan=D.parse(D.batchDto,{name:('Bổ sung từ đề xuất: '+p.name).slice(0,200),periodId:period.id,ownerUnitId:staff.unitId,items:[{catalogVersionId:version.id,quantity:v.quantity,staffIds:[staff.id],note:'Bổ sung từ đề xuất đã duyệt'}]});
   const b={id:batchId,periodId:period.id,name:plan.name,ownerUnitId:staff.unitId,state:'DRAFT',createdBy:a.id,publishedAt:null,...D.stamp()};
   await r.insert('batches',b);await this.writeBatchItems(r,batchId,plan);await this.publishPlan(r,a,b,plan,b.revision);
   const assignment=must((await r.list('assignments',{batchId,staffId:staff.id}))[0]);
   await this.modify(r,'proposals',p.id,{...reviewed,status:'APPROVED',catalogVersionId:version.id,assignmentId:assignment.id,approvedQuantity:v.quantity},v.revision);
   await this.audit(r,a,'APPROVE','proposals',p.id);return must(await r.get('proposals',p.id));
  });
 }
 // Only load already authorized evaluations. The last submission starts a fresh approval cycle.
 private async listScores(ids:string[]){
  const scores=new Map<string,{self:number|null;level1:number|null;level2:number|null}>();
  if(!ids.length)return scores;
  const events:Row[]=this.store.scoreEvents?await this.store.scoreEvents(ids):
   (await Promise.all(ids.map(evaluationId=>this.store.list('reviewHistory',{evaluationId})))).flat()
    .map(e=>({...e,total:recordedTotal(e.snapshot)}));
  for(const h of events.sort((a,b)=>a.createdAt-b.createdAt||a.level-b.level)){
   if(h.action==='SUBMIT')scores.set(h.evaluationId,{self:h.total,level1:null,level2:null});
   if(h.action!=='APPROVE')continue;
   const row=scores.get(h.evaluationId)??{self:null,level1:null,level2:null};
   if(Number(h.level)===1)row.level1=h.total;
   if(Number(h.level)===2)row.level2=h.total;
   scores.set(h.evaluationId,row);
  }
  return scores;
 }
 async myEvaluations(a:Actor){
  if(!a.staffId)return [];
  const es=await this.store.list('evaluations',{staffId:a.staffId}),assignments=await this.store.list('assignments',{staffId:a.staffId}),periods=await this.store.list('periods');
  const scores=await this.listScores(es.filter(e=>['LOCKED','UNIT_REVIEWED'].includes(e.state)).map(e=>e.id));
  return (await Promise.all(es.map(async e=>{const tasks=[...assignments.filter(x=>x.periodId===e.periodId),...await this.store.list('selfTasks',{evaluationId:e.id})];return {...e,scores:scores.get(e.id),period:periods.find(p=>p.id===e.periodId),taskCount:tasks.length,assignedPoints:tasks.reduce((s,x)=>s+Math.round(Number(x.assignedPoints)*10000),0)/10000}}))).sort((x,y)=>(y.period?.year||0)-(x.period?.year||0)||(y.period?.month||0)-(x.period?.month||0));
 }
 private async activeStaff(r:Repository,a:Actor){
  if(!a.staffId)D.fail(403,'Tài khoản chưa liên kết hồ sơ cán bộ');
  const st=must(await r.get('staff',a.staffId!));if(!st.active)D.fail(403,'Hồ sơ không hoạt động');return st;
 }
 private async library(r:Repository,a:Actor){
  const st=await this.activeStaff(r,a),units=await r.list('units'),targets=await r.list('targets'),versions=await r.list('versions'),types=await r.list('types');
  const shared:Row[]=(await r.list('catalog')).filter(c=>!c.ownerUnitId||D.descendants(units,c.ownerUnitId).has(st.unitId)).map(c=>({...c,versions:versions.filter(v=>v.catalogId===c.id&&v.state==='PUBLISHED').map(v=>({...v,eligible:targets.some(t=>t.versionId===v.id&&t.subjectType===st.subjectType)&&types.some(t=>t.id===v.productTypeId&&t.active)}))}));
  const personal:Row[]=(await r.list('personal',{staffId:st.id})).map(p=>({...p,eligible:p.active&&types.some(t=>t.id===p.productTypeId&&t.active)}));
  return {shared,personal};
 }
 async workLibrary(a:Actor){const l=await this.library(this.store,a);return {...l,shared:l.shared.filter(c=>c.versions.some((v:Row)=>v.eligible)).map(c=>({...c,versions:c.versions.map((v:Row)=>v.eligible?v:{id:v.id,catalogId:v.catalogId,versionNo:v.versionNo,state:v.state,applyYear:v.applyYear,monthMask:v.monthMask,validFrom:v.validFrom,validTo:v.validTo,eligible:false})}))};}
 async savePersonal(a:Actor,body:unknown,personalId?:string,revision?:string){
  const v=D.parse(D.personalDto,body);return this.store.tx(async r=>{a=await this.actor(r,a);const st=await this.activeStaff(r,a),type=must(await r.get('types',v.productTypeId));
   if(!type.active&&v.active)D.fail(422,'Loại sản phẩm ngừng áp dụng');
   const key=personalId||D.id(),fields={...v,productLabel:type.name};
   if(personalId){const old=must(await r.get('personal',personalId));if(old.staffId!==st.id)D.fail(403,'Không có quyền sửa kho cá nhân');await this.modify(r,'personal',key,fields,D.parse(D.revision,revision));}
   else await r.insert('personal',{id:key,staffId:st.id,...fields,...D.stamp()});
   await this.audit(r,a,personalId?'UPDATE':'CREATE','personal',key);return must(await r.get('personal',key));
  });
 }
 private async availableTasks(r:Repository,a:Actor,e:Row,period:Row):Promise<Row[]>{
  const lib=await this.library(r,a),months=D.periodMonths(period),existing=[...await r.list('selfTasks',{evaluationId:e.id}),...await r.list('assignments',{staffId:e.staffId,periodId:e.periodId})];
  const shared=lib.shared.flatMap(c=>{
   if(existing.some(t=>t.catalogId===c.id))return [];
   const vs:Row[]=months.map(m=>D.effectiveVersion(c.versions,c.id,period.year*100+m)).filter(v=>v?.eligible);
   return [...new Map(vs.map(v=>[v.id,v])).values()].map(v=>({...v,source:'SHARED',catalogCode:c.code,appliedMonths:months.filter(m=>D.effectiveVersion(c.versions,c.id,period.year*100+m)?.id===v.id)}));
  });
  const personal=lib.personal.filter(p=>p.eligible&&p.applyYear===period.year&&months.some(m=>p.monthMask&(1<<(m-1)))&&!existing.some(t=>t.source==='PERSONAL'&&t.sourceId===p.id)).map(p=>({...p,source:'PERSONAL',catalogCode:'',appliedMonths:months.filter(m=>p.monthMask&(1<<(m-1)))}));
  return [...shared,...personal];
 }
 async selectionOptions(a:Actor,evalId:string){
  const d=await this.loadEvaluation(this.store,a,evalId);return this.availableTasks(this.store,a,d.evaluation,d.period);
 }
 private writable(d:any){if(!['DRAFT','RETURNED'].includes(d.evaluation.state)||d.period.state!=='OPEN')D.fail(409,'Phiếu hoặc kỳ không cho chỉnh sửa');}
 async selectTasks(a:Actor,evalId:string,body:unknown){
  const v=D.parse(D.selectionDto,body);
  return this.store.tx(async r=>{a=await this.actor(r,a);const d=await this.loadEvaluation(r,a,evalId);this.writable(d);
   if(d.evaluation.revision!==v.revision)D.fail(409,'Phiếu đã thay đổi, vui lòng tải lại');if((await this.activeStaff(r,a)).subjectType!==d.evaluation.subjectType)D.fail(409,'Đối tượng đánh giá đã thay đổi');
   const options=await this.availableTasks(r,a,d.evaluation,d.period),seen=new Set<string>();
   if(d.tasks.length+v.items.length>1000)D.fail(422,'Giới hạn 1.000 đầu việc mỗi phiếu');
   for(const item of v.items){
    const source=options.find(x=>x.source===item.source&&x.id===item.id&&x.revision===item.revision);
    if(!source)D.fail(409,'Mục kho không còn phù hợp, đã được chọn hoặc đã thay đổi');
    const x=source!,unique=item.source+':'+(x.catalogId||x.id);if(seen.has(unique))D.fail(422,'Trùng công việc');seen.add(unique);
    await r.insert('selfTasks',{id:D.id(),evaluationId:evalId,source:item.source,sourceId:x.id,sourceRevision:x.revision,catalogId:x.catalogId||null,catalogCode:x.catalogCode||'',
     taskName:x.name,productLabel:x.productLabel,description:x.description,unitPoints:x.unitPoints,quantity:item.quantity,assignedPoints:D.totalPoints(Number(x.unitPoints),item.quantity),keyGroup:x.keyGroup||'',ruleReference:x.ruleReference||'',...D.standardDraft(item.quantity),createdAt:D.now()});
   }
   await this.modify(r,'evaluations',evalId,{},v.revision);await this.audit(r,a,'SELECT_TASKS','evaluations',evalId);return this.loadEvaluation(r,a,evalId);
  });
 }
 async removeSelfTask(a:Actor,evalId:string,taskId:string,revision:string){
  return this.store.tx(async r=>{a=await this.actor(r,a);const d=await this.loadEvaluation(r,a,evalId);this.writable(d);
   if(d.evaluation.revision!==D.parse(D.revision,revision))D.fail(409,'Phiếu đã thay đổi');
   const t=must(await r.get('selfTasks',taskId));if(t.evaluationId!==evalId)D.fail(403,'Nhiệm vụ ngoài phiếu');
   await r.remove('selfTasks',{id:taskId,evaluationId:evalId});await this.modify(r,'evaluations',evalId,{},revision);await this.audit(r,a,'REMOVE_SELF_TASK','evaluations',evalId);return this.loadEvaluation(r,a,evalId);
  });
 }
 private reviewLevel(e:Row,a:Actor){return a.staffId&&e.staffId!==a.staffId?(e.state==='SUBMITTED'&&e.reviewer1Id===a.staffId?1:e.state==='UNIT_REVIEWED'&&e.reviewer2Id===a.staffId?2:0):0;}
 private async loadEvaluation(r:Repository,a:Actor,evalId:string,review=false,archive=false){
  const e=must(await r.get('evaluations',evalId));
  if(review){await this.activeStaff(r,a);if(!this.reviewLevel(e,a)&&!(archive&&await this.canReadApproved(r,e,a)))D.fail(403,'Phiếu không thuộc cấp xét duyệt hiện tại');}
  else{await this.activeStaff(r,a);if(e.staffId!==a.staffId)D.fail(403,'Chỉ xem phiếu của chính mình tại đây');}
  const period=must(await r.get('periods',e.periodId)),template=must(await r.get('templates',e.templateId));
  const sections=(await r.list('sections',{templateId:template.id})).sort((x,y)=>x.sortOrder-y.sortOrder);
  const allCriteria=await r.list('criteria'),criteria=sections.flatMap(s=>allCriteria.filter(c=>c.sectionId===s.id).sort((x,y)=>x.sortOrder-y.sortOrder));
  const storedAnswers=await r.list('answers',{evaluationId:evalId}),assigned=await r.list('assignments',{staffId:e.staffId,periodId:e.periodId}),self=await r.list('selfTasks',{evaluationId:evalId});
  // Default only unscored criteria of owner-editable forms; historical/review states stay unchanged.
  const byItem=new Map(storedAnswers.map(x=>[x.itemId,x]));
  const answers=!review&&period.state==='OPEN'&&['DRAFT','RETURNED'].includes(e.state)?criteria.map(c=>{
   const saved=byItem.get(c.id);return saved?{...saved,answer:saved.answer??'PASS'}:{evaluationId:evalId,itemId:c.id,answer:'PASS',note:''};
  }):storedAnswers;
  const tasks:Row[]=[...assigned.map(t=>({...t,source:'ASSIGNED'})),...self],legacyDrafts=await r.list('taskDrafts',{evaluationId:evalId}),drafts=[...legacyDrafts,...self.map(t=>({assignmentId:t.id,completedQty:t.completedQty,qualityOk:t.qualityOk,qualityAbove:t.qualityAbove,qualityRevise:t.qualityRevise,progressOnTime:t.progressOnTime,progressAhead:t.progressAhead,progressLate:t.progressLate,lateFactor:t.lateFactor,scoreBreakdown:t.scoreBreakdown,note:t.note}))].map(x=>({...x,breakdown:breakdownForDraft(x)})),proposals=await r.list('proposals',{evaluationId:evalId});
  const management={total:e.managementTotal??null,passed:e.managementPassed??null,note:e.managementNote||''};
  const general=D.scoreGeneral(criteria,answers),professional=D.scoreProfessional(tasks,drafts,management,e.subjectType!=='CBCS');
  const logs=(await r.list('reviewHistory',{evaluationId:evalId})).sort((x,y)=>x.createdAt-y.createdAt||x.level-y.level);
  const history=scoreHistory(logs);
  const locked=e.state==='LOCKED'&&logs.length?JSON.parse(logs[logs.length-1].snapshot):null;
  const settings=locked?.thresholds||must(await r.get('ratingSettings','default'));
  const {excellent,good,passMark}=settings;
  const thresholds={excellent,good,passMark};
  if(locked){
   professional.ratios=locked.professional?.ratios||professional.ratios.map(n=>n==null?null:Math.min(1,n));
   professional.kpi=locked.result.kpi;
  }
  const estimatedTotal=locked?locked.result.total:professional.kpi!==null&&general.answered===general.totalItems?pointsOf(general.score,professional.kpi):null;
  return {evaluation:e,period,template,sections,criteria,answers,tasks,drafts,proposals,general,management,professional,reviewEditable:review&&!!this.reviewLevel(e,a)&&period.state==='OPEN',professionalScore:professional.kpi,estimatedTotal,thresholds,legacyLocked:!!locked&&!locked.thresholds,history,officialScoreAvailable:false};
 }
 getEvaluation(a:Actor,evalId:string){return this.loadEvaluation(this.store,a,evalId);}
 getReview(a:Actor,evalId:string){return this.loadEvaluation(this.store,a,evalId,true,true);}
 private async canReadApproved(r:Repository,e:Row,a:Actor){
  if(e.state!=='LOCKED'||!a.staffId||e.staffId===a.staffId||![e.reviewer1Id,e.reviewer2Id].includes(a.staffId))return false;
  return (await r.list('reviewHistory',{evaluationId:e.id,actorId:a.id})).some(h=>h.action==='APPROVE');
 }
 async reviewHistory(a:Actor){
  if(!a.staffId)return [];
  await this.activeStaff(this.store,a);
  const hs=(await this.store.list('reviewHistory',{actorId:a.id})).filter(h=>['APPROVE','RETURN'].includes(h.action)).sort((x,y)=>y.createdAt-x.createdAt);
  const rows=await this.store.list('evaluations'),periods=await this.store.list('periods'),latest=new Map<string,Row>();
  for(const h of hs)if(!latest.has(h.evaluationId))latest.set(h.evaluationId,h);
  const allowed=rows.filter(e=>latest.has(e.id)&&[e.reviewer1Id,e.reviewer2Id].includes(a.staffId)&&e.staffId!==a.staffId);
  const scores=await this.listScores(allowed.filter(e=>e.state==='LOCKED'&&latest.get(e.id)?.action==='APPROVE').map(e=>e.id));
  return allowed.map(e=>{
   const h=latest.get(e.id)!;return {id:e.id,scores:scores.get(e.id),staffNameSnapshot:e.staffNameSnapshot,unitNameSnapshot:e.unitNameSnapshot,subjectType:e.subjectType,state:e.state,period:periods.find(p=>p.id===e.periodId),lastAction:h.action,lastAt:h.createdAt,note:h.note,canOpen:e.state==='LOCKED'&&h.action==='APPROVE'||!!this.reviewLevel(e,a)};
  }).sort((x,y)=>y.lastAt-x.lastAt);
 }
 async exportEvaluation(a:Actor,evalId:string,review=false){
  const d=await this.loadEvaluation(this.store,a,evalId,review,true);
  if(d.evaluation.state!=='LOCKED')D.fail(409,'Chỉ xuất Word sau khi phiếu đã được duyệt cuối');
  const histories=(await this.store.list('reviewHistory',{evaluationId:evalId})).sort((x,y)=>x.createdAt-y.createdAt);
  const final=histories[histories.length-1];
  if(!final||final.action!=='APPROVE'||Number(final.level)!==Number(d.evaluation.approvalLevels))D.fail(409,'Chưa có bản chụp duyệt cuối hợp lệ');
  const snapshot=JSON.parse(final.snapshot);
  if(snapshot.result?.total==null)D.fail(409,'Bản chụp chưa có kết quả chấm điểm');
  return buildKpiDocx(d,snapshot,histories);
 }
 private async persistDraft(r:Repository,d:any,v:ReturnType<typeof D.draftDto.parse>){
   if(d.evaluation.revision!==v.revision)D.fail(409,'Phiếu đã thay đổi trên máy khác');
   if(new Set(v.answers.map(x=>x.itemId)).size!==v.answers.length||new Set(v.tasks.map(x=>x.assignmentId)).size!==v.tasks.length)D.fail(422,'Có bản ghi trùng');
   for(const answer of v.answers){
    if(!d.criteria.some((c:Row)=>c.id===answer.itemId))D.fail(422,'Tiêu chí không thuộc mẫu');
    const old=d.answers.find((x:Row)=>x.itemId===answer.itemId);
    if(old?.id)await r.update('answers',old.id,{answer:answer.answer,note:answer.note});else await r.insert('answers',{id:D.id(),evaluationId:d.evaluation.id,...answer});
   }
   for(const t of v.tasks){
    const task=d.tasks.find((x:Row)=>x.id===t.assignmentId);if(!task)D.fail(422,'Nhiệm vụ không thuộc phiếu');
    const qty=t.quantity??Number(task.quantity);if(task.source==='ASSIGNED'&&qty!==Number(task.quantity))D.fail(422,'Không sửa số lượng giao');
    if(t.completedQty!==null&&t.completedQty>qty)D.fail(422,'Số hoàn thành vượt số lượng đăng ký');
    D.validateBuckets(t);const {assignmentId,quantity,lateFactor,breakdown,...fields}=t;
    const prior=d.drafts.find((x:Row)=>x.assignmentId===assignmentId);
    if(prior?.scoreBreakdown!=null&&!breakdown)D.fail(409,'Phiếu đã dùng mức phần trăm linh hoạt. Vui lòng cập nhật ứng dụng.');
    const values={...fields,lateFactor:lateFactor??null,scoreBreakdown:breakdown?JSON.stringify(breakdown):null};
    if(breakdown)Object.assign(values,{qualityOk:null,qualityAbove:null,qualityRevise:null,progressOnTime:null,progressAhead:null,progressLate:null,lateFactor:null});
    if(task.source!=='ASSIGNED')await r.update('selfTasks',task.id,{...values,quantity:qty,assignedPoints:D.totalPoints(Number(task.unitPoints),qty)});
    else{const old=d.drafts.find((x:Row)=>x.assignmentId===assignmentId);if(old)await r.update('taskDrafts',old.id,values);else await r.insert('taskDrafts',{id:D.id(),evaluationId:d.evaluation.id,assignmentId,...values});}
   }
   if(v.management&&d.evaluation.subjectType!=='CBCS'){
    const {total,passed,note}=v.management;if(passed!==null&&(total===null||passed>total))D.fail(422,'Số đạt không vượt số được đánh giá');
    await r.update('evaluations',d.evaluation.id,{managementTotal:total,managementPassed:passed,managementNote:note});
   }
 }
 private async persistGeneralDefaults(r:Repository,d:any){
  const id=d.evaluation.id,byItem=new Map((await r.list('answers',{evaluationId:id})).map(x=>[x.itemId,x]));
  for(const c of d.criteria){
   const existing=byItem.get(c.id);if(!existing)await r.insert('answers',{id:D.id(),evaluationId:id,itemId:c.id,answer:'PASS',note:''});
   else if(existing.answer==null)await r.update('answers',existing.id,{answer:'PASS'});
  }
 }
 async saveDraft(a:Actor,evalId:string,body:unknown){
  const v=D.parse(D.draftDto,body);return this.store.tx(async r=>{a=await this.actor(r,a);const d=await this.loadEvaluation(r,a,evalId);this.writable(d);
   if(v.selfRating!==undefined)await r.update('evaluations',evalId,{selfRating:v.selfRating});
   await this.persistDraft(r,d,v);await this.persistGeneralDefaults(r,d);await this.modify(r,'evaluations',evalId,{},v.revision);await this.audit(r,a,'SAVE_DRAFT','evaluations',evalId);
   return this.loadEvaluation(r,a,evalId);
  });
 }
 private checkComplete(d:any){
  if(d.general.answered!==d.general.totalItems)D.fail(422,'Cần chấm đủ tiêu chí chung');
  if(!d.professional.complete)D.fail(422,'Cần có nhiệm vụ, phân loại đủ số lượng hoàn thành và nhập phần trăm cho từng mức chất lượng/tiến độ; lãnh đạo/chỉ huy cần tỷ lệ quản lý');
  // Legacy proposals are historical only; they no longer prevent a self-selected evaluation from being submitted.
 }
 private async recordReview(r:Repository,a:Actor,d:any,action:string,level:number,note:string,proposedRating?:string,objectives='',approvedScore?:number){
  const total=action==='APPROVE'?(approvedScore??d.estimatedTotal):d.estimatedTotal;
  const suggested=rating(total,d.thresholds);
  const chosen=action==='SUBMIT'?d.evaluation.selfRating||suggested:action==='APPROVE'?proposedRating||suggested:null;
  await r.insert('reviewHistory',{id:D.id(),evaluationId:d.evaluation.id,actorId:a.id,actorName:a.displayName,action,level,note,createdAt:D.now(),
   snapshot:JSON.stringify({policy:'V3.4',thresholds:d.thresholds,sections:d.sections,criteria:d.criteria,answers:d.answers,tasks:d.tasks,drafts:d.drafts,management:d.management,professional:d.professional,result:{rating:chosen,suggested,objectives:action==='APPROVE'?objectives:'',general:d.general.score,kpi:d.professional.kpi,total,calculatedTotal:d.estimatedTotal}})});
 }
 async submit(a:Actor,evalId:string,body?:unknown){
  return this.store.tx(async r=>{a=await this.actor(r,a);let d=await this.loadEvaluation(r,a,evalId);this.writable(d);this.checkComplete(d);
   const revision=D.parse(D.revision,(body as any)?.revision);if(d.evaluation.revision!==revision)D.fail(409,'Phiếu đã thay đổi');
   // Refresh configured authority at submission; snapshot it for every subsequent approval.
   const st=await this.activeStaff(r,a);if(st.subjectType!==d.evaluation.subjectType)D.fail(409,'Đối tượng đánh giá đã thay đổi');const reviewers=[st.reviewer1Id,...(st.approvalLevels===2?[st.reviewer2Id]:[])];
   for(const rid of reviewers){if(!rid||rid===st.id||!(await r.get('staff',rid))?.active||!(await r.list('users',{staffId:rid})).some(u=>u.active))D.fail(422,'Cần cấu hình đầy đủ cấp duyệt đang hoạt động');}
   if(new Set(reviewers).size!==reviewers.length)D.fail(422,'Tuyến duyệt không hợp lệ');
   await this.persistGeneralDefaults(r,d);d=await this.loadEvaluation(r,a,evalId);
   await this.recordReview(r,a,d,'SUBMIT',0,'');await this.modify(r,'evaluations',evalId,{state:'SUBMITTED',reviewer1Id:st.reviewer1Id,reviewer2Id:st.reviewer2Id,approvalLevels:st.approvalLevels},revision);
   await this.audit(r,a,'SUBMIT','evaluations',evalId);return {ok:true};
  });
 }
 async decideReview(a:Actor,evalId:string,body:unknown){
  const v=D.parse(D.reviewDto,body);return this.store.tx(async r=>{a=await this.actor(r,a);let d=await this.loadEvaluation(r,a,evalId,true);
   const level=this.reviewLevel(d.evaluation,a);if(d.evaluation.revision!==v.revision||!level||d.period.state!=='OPEN')D.fail(409,'Phiếu đã thay đổi hoặc kỳ đã khóa');
   if(v.decision==='APPROVE'){
    if(v.draft){await this.persistDraft(r,d,v.draft);d=await this.loadEvaluation(r,a,evalId,true);}
    this.checkComplete(d);
   }
   await this.recordReview(r,a,d,v.decision,level,v.note,v.proposedRating,v.objectives,v.approvedScore);
   await this.modify(r,'evaluations',evalId,{state:v.decision==='RETURN'?'RETURNED':level===1&&d.evaluation.approvalLevels===2?'UNIT_REVIEWED':'LOCKED'},v.revision);
   await this.audit(r,a,v.decision,'evaluations',evalId);return {ok:true};
  });
 }
 async reviews(a:Actor){
  if(!a.staffId)return [];
  await this.activeStaff(this.store,a);
  const rows=await this.store.list('evaluations'),periods=await this.store.list('periods');
  return rows.filter(e=>this.reviewLevel(e,a)).map(e=>({...e,period:periods.find(p=>p.id===e.periodId)}));
 }
 async overview(a:Actor){
  const r=this.store,sc=await this.scope(a,r),staff=a.role==='MEMBER'?(a.staffId?await r.list('staff',{id:a.staffId}):[]):(await r.list('staff')).filter(x=>sc.has(x.unitId));
  const ids=new Set(staff.map(x=>x.id));const assignments=a.role==='MEMBER'?(a.staffId?await r.list('assignments',{staffId:a.staffId}):[]):(await r.list('assignments')).filter(x=>a.role==='ADMIN'||sc.has(x.unitIdSnapshot));
  const es=a.role==='MEMBER'?(a.staffId?await r.list('evaluations',{staffId:a.staffId}):[]):(await r.list('evaluations')).filter(x=>a.role==='ADMIN'||ids.has(x.staffId));
  const catalog=a.role==='MEMBER'?[]:await this.catalog(a);
  const periods=(await r.list('periods')).sort((x,y)=>y.year-x.year||y.month-x.month);
  const esIds=new Set(es.map(e=>e.id)),selfTaskCount=(await r.list('selfTasks')).filter(t=>esIds.has(t.evaluationId)).length,personalCount=a.staffId?(await r.list('personal',{staffId:a.staffId})).filter(x=>x.active).length:0;
  return {staffCount:staff.filter(x=>x.active).length,catalogCount:catalog.length,assignmentCount:assignments.length,selfTaskCount,personalCount,draftCount:es.filter(e=>['DRAFT','RETURNED'].includes(e.state)).length,lockedCount:es.filter(e=>e.state==='LOCKED').length,periods,scorePolicyReady:false,subjectCounts:['LANH_DAO','CHI_HUY','CBCS'].map(subjectType=>({subjectType,count:staff.filter(x=>x.active&&x.subjectType===subjectType).length})),recentAssignments:assignments.sort((x:any,y:any)=>y.createdAt-x.createdAt).slice(0,8)};
 }
}
type DVersion=ReturnType<typeof D.versionDto.parse>;
type DBatch=ReturnType<typeof D.batchDto.parse>;
