require('reflect-metadata');
const {test}=require('node:test'),assert=require('node:assert/strict');
const {NestFactory}=require('@nestjs/core'),{Module}=require('@nestjs/common'),{ApiController}=require('../dist/controller'),{KpiService}=require('../dist/service'),{MemoryStore}=require('./memory-store.cjs'),{resolve}=require('node:path');
test('HTTP: authentication, cookie, write origin, API data, logout',async()=>{
 process.env.BOOTSTRAP_ADMIN_PASSWORD='Test-Only-Password!123';
 const s=new KpiService(new MemoryStore());await s.initialize();
 class TestModule{};Module({controllers:[ApiController],providers:[{provide:KpiService,useValue:s}]})(TestModule);
 const app=await NestFactory.create(TestModule,{logger:false});app.useStaticAssets(resolve(__dirname,'../../client/dist'));await app.listen(0,'127.0.0.1');
 const base=await app.getUrl();process.env.APP_ORIGIN=base;let cookie='';
 const req=(path,method='GET',data,origin=base)=>fetch(base+path,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(method!=='GET'?{'Content-Type':'application/json',Origin:origin}:{})},...(data?{body:JSON.stringify(data)}:{})});
 try {
  assert.equal((await req('/api/references')).status,401);
  assert.equal((await req('/api/auth/login','POST',{username:'admin',password:process.env.BOOTSTRAP_ADMIN_PASSWORD},'http://invalid.example')).status,403);
  const r=await req('/api/auth/login','POST',{username:'admin',password:process.env.BOOTSTRAP_ADMIN_PASSWORD});assert.equal(r.status,201);const c=r.headers.get('set-cookie');assert.match(c,/HttpOnly/i);assert.match(c,/SameSite=Strict/i);cookie=c.split(';')[0];assert.equal((await r.json()).user.passwordHash,undefined);
  const refs=await req('/api/references').then(r=>r.json());assert.ok(refs.units.length);const root=refs.units[0];
  const created=await req('/api/units','POST',{code:'HTTP',name:'Tổ test',parentId:root.id});assert.equal(created.status,201);assert.equal((await created.json()).name,'Tổ test');
  assert.equal((await req('/api/units','POST',{code:'bad',name:'bad'},'http://invalid.example')).status,403);
  assert.equal((await req('/api/units','POST',{code:'bad'})).status,400);
  assert.equal((await req('/api/auth/logout','POST',{})).status,201);assert.equal((await req('/api/auth/me')).status,401);
 }finally{await app.close()}
});
test('HTTP V3.2: no period/assignment/proposal admin APIs; staff opens a period directly',async()=>{
 const pw='Test-Only-Password!123';process.env.BOOTSTRAP_ADMIN_PASSWORD=pw;
 const store=new MemoryStore(),s=new KpiService(store);await s.initialize();
 class TestModuleV32{};Module({controllers:[ApiController],providers:[{provide:KpiService,useValue:s}]})(TestModuleV32);
 const app=await NestFactory.create(TestModuleV32,{logger:false});await app.listen(0,'127.0.0.1');const base=await app.getUrl();process.env.APP_ORIGIN=base;
 const req=(path,method='GET',data,cookie='')=>fetch(base+'/api'+path,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(method!=='GET'?{'Content-Type':'application/json',Origin:base}:{})},...(data?{body:JSON.stringify(data)}:{})});
 const login=async username=>{const r=await req('/auth/login','POST',{username,password:pw});assert.equal(r.status,201);return r.headers.get('set-cookie').split(';')[0]};
 const call=async(path,method,data,cookie)=>{const r=await req(path,method,data,cookie);assert.ok(r.ok,await r.clone().text());return r.json()};
 try{
  const admin=await login('admin'),refs=await call('/references','GET',null,admin);
  assert.equal((await req('/periods','POST',{year:2027,month:5},admin)).status,404);assert.equal((await req('/batches','GET',null,admin)).status,404);assert.equal((await req('/proposals','GET',null,admin)).status,404);
  const staff=await call('/staff','POST',{code:'AUTO-CB',fullName:'Auto Test',unitId:refs.units[0].id,subjectType:'CBCS'},admin);
  await call('/accounts','POST',{username:'autocb',displayName:staff.fullName,staffId:staff.id,role:'MEMBER',password:pw},admin);
  assert.equal((await store.list('periods')).length,0);assert.equal((await req('/my-evaluations/start','POST',{year:2027,kind:'MONTH',month:5},admin)).status,403);
  const member=await login('autocb');
  const e=await call('/my-evaluations/start','POST',{year:2027,kind:'MONTH',month:5},member);
  assert.equal((await call('/my-evaluations/start','POST',{year:2027,kind:'MONTH',month:5},member)).id,e.id);
  assert.equal((await store.list('periods')).length,1);assert.equal((await store.list('periods'))[0].state,'OPEN');
  assert.equal((await req('/my-evaluations/'+e.id+'/proposals','POST',{},member)).status,404);
  assert.equal((await req('/my-evaluations/start','POST',{year:2027,kind:'QUARTER',month:2},member)).status,400);
 }finally{await app.close()}
});
test('HTTP V3: private library, quarter selection, submit and authorized approval',async()=>{
 const pw='Test-Only-Password!123';process.env.BOOTSTRAP_ADMIN_PASSWORD=pw;
 const s=new KpiService(new MemoryStore());await s.initialize();
 class TestModuleV3{};Module({controllers:[ApiController],providers:[{provide:KpiService,useValue:s}]})(TestModuleV3);
 const app=await NestFactory.create(TestModuleV3,{logger:false});await app.listen(0,'127.0.0.1');const base=await app.getUrl();process.env.APP_ORIGIN=base;
 const req=(path,method='GET',data,cookie='')=>fetch(base+'/api'+path,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(method!=='GET'?{'Content-Type':'application/json',Origin:base}:{})},...(data?{body:JSON.stringify(data)}:{})});
 const login=async username=>{const r=await req('/auth/login','POST',{username,password:pw});assert.equal(r.status,201);return r.headers.get('set-cookie').split(';')[0]};
 const call=async(path,method,data,cookie)=>{const r=await req(path,method,data,cookie);assert.ok(r.ok,await r.clone().text());return r.json()};
 try{
  const admin=await login('admin'),refs=await call('/references','GET',null,admin),unitId=refs.units[0].id;
  const chief=await call('/staff','POST',{code:'HTTP-CH',fullName:'Chief',unitId,subjectType:'CHI_HUY'},admin);
  const staff=await call('/staff','POST',{code:'HTTP-CB3',fullName:'Member',unitId,subjectType:'CBCS',reviewer1Id:chief.id},admin);
  for(const [username,st] of [['httpchief',chief],['httpmember',staff]])await call('/accounts','POST',{username,displayName:st.fullName,staffId:st.id,role:'MEMBER',password:pw},admin);
  const member=await login('httpmember'),reviewer=await login('httpchief');
  const p=await call('/personal-catalog','POST',{name:'Personal',productTypeId:refs.types[0].id,unitPoints:10,applyYear:2027,applyMonths:[3]},member);
  const lib=await call('/work-library','GET',null,reviewer);assert.equal(lib.personal.length,0);
  const e=await call('/my-evaluations/start','POST',{year:2027,kind:'QUARTER',month:1},member);let d=await call('/my-evaluations/'+e.id,'GET',null,member);
  d=await call('/my-evaluations/'+e.id+'/selection','POST',{revision:d.evaluation.revision,items:[{source:'PERSONAL',id:p.id,revision:p.revision,quantity:1}]},member);
  assert.equal(d.professional.kpi,100);
  assert.equal(d.general.score,30);assert.equal(d.general.answered,15);
  assert.equal((await req('/my-evaluations/'+e.id+'/export.docx','GET',null,member)).status,409);
  await call('/my-evaluations/'+e.id+'/submit','POST',{revision:d.evaluation.revision},member);
  assert.equal((await req('/reviews/'+e.id,'GET',null,admin)).status,403);
  const r=await call('/reviews/'+e.id,'GET',null,reviewer);await call('/reviews/'+e.id+'/decision','POST',{revision:r.evaluation.revision,decision:'APPROVE'},reviewer);
  d=await call('/my-evaluations/'+e.id,'GET',null,member);assert.equal(d.evaluation.state,'LOCKED');assert.equal(d.general.score,30);assert.ok(d.answers.every(a=>a.id&&a.answer==='PASS'));
  const list=await call('/review-history','GET',null,reviewer);assert.equal(list.length,1);assert.equal(list[0].canOpen,true);
  assert.equal((await call('/reviews/'+e.id,'GET',null,reviewer)).reviewEditable,false);
  assert.equal((await req('/reviews/'+e.id+'/export.docx','GET',null,admin)).status,403);
  assert.equal((await req('/my-evaluations/'+e.id+'/export.docx','GET',null,reviewer)).status,403);
  for(const [group,who] of [['my-evaluations',member],['reviews',reviewer]]){
    const route='/'+group+'/'+e.id+'/export-word';
    assert.equal((await req(route,'GET',null,admin)).status,403);
    assert.equal((await req(route,'GET',null,who)).status,200);
  }
  const word=await req('/my-evaluations/'+e.id+'/export.docx','GET',null,member);
  assert.equal(word.status,200);assert.match(word.headers.get('content-type'),/wordprocessingml.document/);
  assert.match(word.headers.get('content-disposition'),/attachment; filename="KPI-.*\.docx"/);
  const bytes=Buffer.from(await word.arrayBuffer());assert.equal(bytes.readUInt32LE(0),0x04034b50);
  const approved=await req('/reviews/'+e.id+'/export.docx','GET',null,reviewer);assert.deepEqual(Buffer.from(await approved.arrayBuffer()),bytes);

 }finally{await app.close()}
});
