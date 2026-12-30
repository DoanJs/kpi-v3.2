import { Injectable, OnModuleDestroy } from '@nestjs/common';
import sql from 'mssql';
export type Row=Record<string,any> & {id:string};
export type Filter=Record<string,string|number|boolean|null>;
export const tables={
 appConfig:'KpiAppConfig',ratingSettings:'KpiRatingSettings',units:'KpiUnits',staff:'KpiStaff',users:'KpiUsers',sessions:'KpiSessions',
 types:'KpiProductTypes',catalog:'KpiCatalog',versions:'KpiCatalogVersions',targets:'KpiCatalogTargets',
 periods:'KpiPeriods',batches:'KpiBatches',batchItems:'KpiBatchItems',batchRecipients:'KpiBatchRecipients',batchItemRecipients:'KpiBatchItemRecipients',
 assignments:'KpiAssignments',templates:'KpiCriterionTemplates',sections:'KpiCriterionSections',criteria:'KpiCriterionItems',
 evaluations:'KpiEvaluations',answers:'KpiCriterionAnswers',taskDrafts:'KpiTaskDrafts',proposals:'KpiTaskProposals',personal:'KpiPersonalCatalog',selfTasks:'KpiSelfTasks',reviewHistory:'KpiReviewHistory',audit:'KpiAuditLogs'
} as const;
export type Table=keyof typeof tables;
export interface Repository{
 list(table:Table,filter?:Filter):Promise<Row[]>;
 get(table:Table,id:string):Promise<Row|undefined>;
 insert(table:Table,row:Row):Promise<void>;
 update(table:Table,id:string,changes:Record<string,any>,expectedRevision?:string):Promise<boolean>;
 remove(table:Table,filter:Filter):Promise<void>;
}
export interface Store extends Repository{
 userWithMaintenance?(userId:string):Promise<{user:Row|undefined;config:Row|undefined}>;
 scoreEvents?(ids:string[]):Promise<Row[]>;
 tx<T>(run:(repo:Repository)=>Promise<T>):Promise<T>;
}
const safeKey=(key:string)=>{if(!/^[A-Za-z][A-Za-z0-9_]*$/.test(key))throw new Error('Invalid identifier');return '['+key+']';};
const tableName=(table:Table)=>{if(!Object.hasOwn(tables,table))throw new Error('Invalid table');return 'dbo.['+tables[table]+']';};
const normalize=(r:any):Row=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,v instanceof Date?v.toISOString().slice(0,10):v])) as Row;
function bind(req:sql.Request,name:string,value:any){
 if(typeof value==='boolean')req.input(name,sql.Bit,value);
 else if(typeof value==='number') req.input(name,Number.isInteger(value)?sql.BigInt:sql.Decimal(19,4),value);
 else req.input(name,sql.NVarChar(sql.MAX),value===undefined?null:value);
}
class SqlRepository implements Repository {
 constructor(private readonly source:sql.ConnectionPool|sql.Transaction){}
 private request(){return new sql.Request(this.source as sql.ConnectionPool);}
 private where(req:sql.Request,filter:Filter){
  return Object.entries(filter).map(([key,value],i)=>{
   if(value===null)return safeKey(key)+' IS NULL';
   bind(req,'f'+i,value);return safeKey(key)+'=@f'+i;
  }).join(' AND ');
 }
 async list(table:Table,filter:Filter={}){
  const q=this.request(),where=this.where(q,filter);
  const r=await q.query('SELECT * FROM '+tableName(table)+(where?' WHERE '+where:''));
  return r.recordset.map(normalize);
 }
 async get(table:Table,id:string){return (await this.list(table,{id}))[0];}
 async insert(table:Table,row:Row){
  const q=this.request(),entries=Object.entries(row);
  entries.forEach(([,v],i)=>bind(q,'p'+i,v));
  await q.query('INSERT INTO '+tableName(table)+' ('+entries.map(([k])=>safeKey(k)).join(',')+') VALUES ('+entries.map((_,i)=>'@p'+i).join(',')+')');
 }
 async update(table:Table,id:string,changes:Record<string,any>,expectedRevision?:string){
  const q=this.request(),entries=Object.entries(changes);
  if(!entries.length)return true;
  entries.forEach(([,v],i)=>bind(q,'p'+i,v));
  bind(q,'id',id);if(expectedRevision!==undefined)bind(q,'revision',expectedRevision);
  const r=await q.query('UPDATE '+tableName(table)+' SET '+entries.map(([k],i)=>safeKey(k)+'=@p'+i).join(',')+' WHERE [id]=@id'+(expectedRevision!==undefined?' AND [revision]=@revision':''));
  return r.rowsAffected[0]===1;
 }
 async remove(table:Table,filter:Filter){
  const q=this.request(),where=this.where(q,filter);if(!where)throw new Error('Deletion needs scope');
  await q.query('DELETE FROM '+tableName(table)+' WHERE '+where);
 }
}
@Injectable()
export class SqlStore implements Store,OnModuleDestroy {
 private pool!:sql.ConnectionPool;
 private repo!:SqlRepository;
 async connect(){
  for(const key of ['DB_HOST','DB_NAME','DB_USER','DB_PASSWORD'])if(!process.env[key])throw new Error('Thiếu biến môi trường '+key);
  if(process.env.DB_NAME!=='KPI_INTERNAL')throw new Error('Hệ thống yêu cầu database riêng KPI_INTERNAL; không sử dụng database dự án cũ');
  this.pool=await new sql.ConnectionPool({server:process.env.DB_HOST!,port:Number(process.env.DB_PORT||1433),database:process.env.DB_NAME!,user:process.env.DB_USER!,password:process.env.DB_PASSWORD!,options:{encrypt:process.env.DB_ENCRYPT!=='false',trustServerCertificate:process.env.DB_TRUST_SERVER_CERTIFICATE==='true'},pool:{max:12,min:0,idleTimeoutMillis:30000},connectionTimeout:15000,requestTimeout:30000}).connect();
  const schema=await this.pool.request().query("SELECT COL_LENGTH('dbo.KpiCatalogVersions','applyYear') AS calendar, OBJECT_ID('dbo.KpiBatchItemRecipients','U') AS recipients, OBJECT_ID('dbo.KpiTaskProposals','U') AS proposals, OBJECT_ID('dbo.KpiSelfTasks','U') AS selfTasks, OBJECT_ID('dbo.KpiPersonalCatalog','U') AS personal, OBJECT_ID('dbo.KpiReviewHistory','U') AS history, COL_LENGTH('dbo.KpiPeriods','kind') AS periodKind, COL_LENGTH('dbo.KpiSelfTasks','scoreBreakdown') AS selfBreakdown, COL_LENGTH('dbo.KpiTaskDrafts','scoreBreakdown') AS draftBreakdown");
  if(!schema.recordset[0]?.calendar||!schema.recordset[0]?.recipients||!schema.recordset[0]?.proposals||!schema.recordset[0]?.selfTasks||!schema.recordset[0]?.personal||!schema.recordset[0]?.history||!schema.recordset[0]?.periodKind){await this.pool.close();throw new Error('Thiếu schema V3. DBA cần chạy các migration 03 và 04 theo thứ tự.');}
  if(!schema.recordset[0]?.selfBreakdown||!schema.recordset[0]?.draftBreakdown){await this.pool.close();throw new Error('Thiếu schema V3.2. DBA cần chạy migration 05 trước khi khởi động.');}
  this.repo=new SqlRepository(this.pool);
 }
 // Fetch the gate in the same SQL round trip as the session's user.
 async userWithMaintenance(userId:string){
  const request=this.pool.request();
  request.input('uid',sql.VarChar(64),userId);
  const result=await request.query(`
   SELECT id,username,displayName,[role],staffId,scopeUnitId,active,revision,createdAt FROM dbo.KpiUsers WHERE id=@uid;
   SELECT id,[mode],startsAt FROM dbo.KpiAppConfig WHERE id='maintenance';`);
  const sets=result.recordsets as unknown as Row[][];
  return {user:sets[0][0],config:sets[1][0]};
 }
 async scoreEvents(ids:string[]){
  const events:Row[]=[];
  for(let start=0;start<ids.length;start+=50){
   const request=this.pool.request();
   const params=ids.slice(start,start+50).map((id,i)=>{
    request.input('id'+i,sql.NVarChar(128),id);
    return '@id'+i;
   });
   const result=await request.query("SELECT id,evaluationId,action,level,createdAt,snapshot FROM dbo.KpiReviewHistory WHERE evaluationId IN ("+params.join(',')+") AND action IN ('SUBMIT','APPROVE')");
   for(const {snapshot,...event} of result.recordset){
    events.push({...event,id:event.id,total:recordedTotal(snapshot)});
   }
  }
  return events;
 }
 list(t:Table,f?:Filter){return this.repo.list(t,f);}
 get(t:Table,id:string){return this.repo.get(t,id);}
 insert(t:Table,r:Row){return this.repo.insert(t,r);}
 update(t:Table,id:string,c:Record<string,any>,v?:string){return this.repo.update(t,id,c,v);}
 remove(t:Table,f:Filter){return this.repo.remove(t,f);}
 async tx<T>(run:(repo:Repository)=>Promise<T>):Promise<T>{
  const tx=new sql.Transaction(this.pool);await tx.begin(sql.ISOLATION_LEVEL.READ_COMMITTED);
  try{
   // V1 uses a short application transaction lock for multi-row integrity.
   // Per-row revision is still required on mutable documents.
   const r=await new sql.Request(tx).query("DECLARE @r int; EXEC @r=sys.sp_getapplock @Resource=N'KPI_INTERNAL_V1_WRITE',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=15000; SELECT @r AS result;");
   if(r.recordset[0]?.result<0)throw new Error('Không thể khóa giao dịch');
   const result=await run(new SqlRepository(tx));await tx.commit();return result;
  }catch(e){try{await tx.rollback()}catch{}throw e;}
 }
 async onModuleDestroy(){await this.pool?.close();}
}

export function recordedTotal(snapshot:string){
 try{
  const total=JSON.parse(snapshot)?.result?.total;
  return typeof total==='number'&&Number.isFinite(total)?total:null;
 }catch{return null}
}
