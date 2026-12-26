require('reflect-metadata');
const {test}=require('node:test'),assert=require('node:assert/strict');
const {KpiService}=require('../dist/service'),{MemoryStore}=require('./memory-store.cjs');
const D=require('../dist/domain');
const pw='Test-Only-Password!123';
async function fixture(){process.env.BOOTSTRAP_ADMIN_PASSWORD=pw;const store=new MemoryStore(),s=new KpiService(store);await s.initialize();await s.initialize();const log=await s.login('admin',pw),admin=await s.auth(log.token),refs=await s.references(admin),root=refs.units[0];
 const unit=await s.saveUnit(admin,{code:'T01',name:'Tổ thử nghiệm',parentId:root.id}),other=await s.saveUnit(admin,{code:'T02',name:'Tổ khác',parentId:root.id});
 const lead=await s.saveStaff(admin,{code:'L01',fullName:'Lãnh đạo thử nghiệm',unitId:root.id,subjectType:'LANH_DAO'});
 const chief=await s.saveStaff(admin,{code:'C01',fullName:'Chỉ huy thử nghiệm',unitId:unit.id,subjectType:'CHI_HUY',reviewer1Id:lead.id});
 const person=await s.saveStaff(admin,{code:'S01',fullName:'Cán bộ thử nghiệm',unitId:unit.id,subjectType:'CBCS',approvalLevels:2,reviewer1Id:chief.id,reviewer2Id:lead.id});
 const another=await s.saveStaff(admin,{code:'S02',fullName:'Cán bộ khác',unitId:other.id,subjectType:'CBCS'});
 for(const [username,st,role,scopeUnitId] of [['member',person,'MEMBER',null],['manager',chief,'MANAGER',unit.id],['other',another,'MEMBER',null]])await s.saveUser(admin,{username,displayName:st.fullName,role,staffId:st.id,scopeUnitId,password:pw});
 const login=async name=>s.auth((await s.login(name,pw)).token);
 const manager=await login('manager'),member=await login('member'),outsider=await login('other');
 const v={name:'Nhiệm vụ kiểm thử',productTypeId:refs.types[0].id,unitPoints:1.2345,validFrom:202701,ruleReference:'TEST ONLY – không phải định mức chính thức',subjectTypes:['CBCS']};
 const ver=await s.createCatalog(manager,{code:'TEST1',ownerUnitId:unit.id,version:v});await s.publishVersion(manager,ver.id,ver.revision);
 let period=await s.createPeriod(admin,{year:2027,month:1});period=await s.openPeriod(admin,period.id,period.revision);
 const batch={name:'Đợt kiểm thử',ownerUnitId:unit.id,periodId:period.id,staffIds:[person.id],items:[{catalogVersionId:ver.id,quantity:3}]};
 return {store,s,admin,manager,member,outsider,person,chief,lead,another,ver,v,period,batch,unit,other,log};
}
const rejects=(p,status)=>assert.rejects(p,e=>e.status===status);
test('Seed idempotent, exact template criteria, password/session and scope',async()=>{const f=await fixture();assert.equal((await f.store.list('criteria')).length,32);assert.equal((await f.store.list('templates')).length,2);assert.equal(f.log.user.passwordHash,undefined);assert.equal(f.log.user.username,'admin');await rejects(f.s.login('admin','wrong'),401);await rejects(f.s.users(f.manager),403);await rejects(f.s.catalog(f.member),403);assert.equal((await f.s.references(f.manager)).staff.length,2);assert.equal((await f.s.references(f.member)).staff.length,1);await rejects(f.s.saveUnit(f.manager,{code:'x',name:'x'}),403);await rejects(f.s.auth('bad'),401);await f.s.logout(f.log.token);await rejects(f.s.auth(f.log.token),401)});
test('Published task, exact planned points, draft revision and own evaluation, submit blocked',async()=>{const f=await fixture();const {s,manager,member,outsider,store,ver,v,batch}=f;const preview=await s.previewBatch(manager,batch);assert.equal(preview.totalPoints,3.7035);assert.equal(preview.totalAssignments,1);assert.equal(preview.warnings.length,0);
 let b=await s.createBatch(manager,batch);assert.equal((await s.myEvaluations(member)).length,0);const upd=await s.editBatch(manager,b.id,{...batch,name:'Đợt sửa'},b.revision);await rejects(s.publishBatch(manager,b.id,b.revision),409);b=upd;
 assert.equal((await s.publishBatch(manager,b.id,b.revision)).created,1);await rejects(s.publishBatch(manager,b.id,b.revision),409);await rejects(s.previewBatch(manager,batch),422);
 const es=await s.myEvaluations(member);assert.equal(es.length,1);assert.equal(es[0].approvalLevels,2);assert.equal(es[0].reviewer2Id,f.lead.id);assert.equal(es[0].assignedPoints,3.7035);assert.equal((await s.myEvaluations(outsider)).length,0);
 const eid=es[0].id;let d=await s.getEvaluation(member,eid);assert.equal(d.template.code,'KPI-CB');assert.equal(d.tasks.length,1);await rejects(s.getEvaluation(outsider,eid),403);await rejects(s.getEvaluation(manager,eid),403);
 const draft={revision:d.evaluation.revision,answers:[{itemId:d.criteria[0].id,answer:'PASS',note:'Kiểm thử'}],tasks:[{assignmentId:d.tasks[0].id,completedQty:2,qualityOk:2,qualityAbove:null,qualityRevise:null,progressOnTime:2,progressAhead:null,progressLate:null,note:''}]};
 const saved=await s.saveDraft(member,eid,draft);assert.equal(saved.general.answered,d.criteria.length);assert.equal(saved.general.score,30);assert.ok(Math.abs(saved.professionalScore-200/3)<1e-9);assert.equal(saved.officialScoreAvailable,false);await rejects(s.saveDraft(member,eid,draft),409);await rejects(s.saveDraft(member,eid,{...draft,revision:saved.evaluation.revision,tasks:[{...draft.tasks[0],qualityAbove:1}]}),422);assert.equal((await s.getEvaluation(member,eid)).drafts[0].qualityOk,2);await rejects(s.submit(member,eid,{revision:saved.evaluation.revision}),422);assert.equal((await s.reviews(manager)).length,0);
 const newVer=await s.addVersion(manager,ver.catalogId,{...v,unitPoints:9,validFrom:202702});await s.publishVersion(manager,newVer.id,newVer.revision);assert.equal((await s.getEvaluation(member,eid)).tasks[0].unitPoints,1.2345);assert.equal((await store.list('assignments')).length,1);
});
test('Reject cross-unit, wrong subject, closed planning and invalid route; no partial writes',async()=>{const f=await fixture();const {s,admin,manager,store,batch,another,chief,person,ver,v}=f;await rejects(s.previewBatch(manager,{...batch,staffIds:[another.id]}),422);await rejects(s.previewBatch(manager,{...batch,staffIds:[chief.id]}),422);await rejects(s.saveStaff(admin,{code:chief.code,fullName:chief.fullName,unitId:chief.unitId,subjectType:chief.subjectType,reviewer1Id:person.id},chief.id,chief.revision),422);
 const invalid=await s.addVersion(manager,ver.catalogId,{...v,validFrom:202701,ruleReference:''});await rejects(s.publishVersion(manager,invalid.id,invalid.revision),409);
 const p=await s.createPeriod(admin,{year:2027,month:2});const b=await s.createBatch(manager,{...batch,periodId:p.id});await rejects(s.publishBatch(manager,b.id,b.revision),422);assert.equal((await store.list('assignments')).length,0);assert.equal((await store.list('evaluations')).length,0);
});
test('Arithmetic and validity edge cases',()=>{assert.equal(D.totalPoints(0.0001,3),0.0003);assert.equal(D.totalPoints(100000,100000),10000000000);assert.equal(D.validateBuckets({completedQty:null,qualityOk:null,qualityAbove:null,qualityRevise:null,progressOnTime:null,progressAhead:null,progressLate:null}),undefined);assert.equal(D.effectiveVersion([{catalogId:'c',state:'PUBLISHED',validFrom:202701,validTo:null,versionNo:1},{catalogId:'c',state:'PUBLISHED',validFrom:202702,validTo:202702,versionNo:2}],'c',202703),undefined)});
test('V2 separate recipients per task, mixed subjects and group scopes, edit/publish only selected pairs',async()=>{
 const f=await fixture(),{s,manager,admin,member,outsider,store,person,chief,another,period,ver,v,unit}=f;
 const ver2=await s.createCatalog(manager,{code:'TEST2',ownerUnitId:unit.id,version:{name:'Chỉ huy thử',productTypeId:v.productTypeId,unitPoints:2,applyYear:2027,applyMonths:[1,3],ruleReference:'TEST',subjectTypes:['CHI_HUY']}});
 await s.publishVersion(manager,ver2.id,ver2.revision);
 const plan={name:'Từng đầu việc',ownerUnitId:unit.id,periodId:period.id,items:[{catalogVersionId:ver.id,quantity:3,staffIds:[person.id]},{catalogVersionId:ver2.id,quantity:2,staffIds:[chief.id]}]};
 const pre=await s.previewBatch(manager,plan);assert.equal(pre.staffCount,2);assert.equal(pre.totalAssignments,2);assert.equal(pre.totalPoints,7.7035);
 await rejects(s.previewBatch(manager,{...plan,items:[{...plan.items[0],staffIds:[person.id,another.id]}]}),422);
 await rejects(s.previewBatch(manager,{...plan,items:[{...plan.items[0],staffIds:[chief.id]}]}),422);
 let b=await s.createBatch(manager,plan);assert.equal((await store.list('batchItemRecipients')).length,2);assert.equal((await store.list('batchRecipients')).length,2);
 b=await s.editBatch(manager,b.id,{...plan,items:[{...plan.items[0],quantity:4},plan.items[1]]},b.revision);
 const detail=(await s.batches(manager)).find(x=>x.id===b.id);assert.deepEqual(detail.items.map(i=>i.staffIds),[[person.id],[chief.id]]);assert.ok(detail.items.every(i=>i.dueDate===null));
 const res=await s.publishBatch(manager,b.id,b.revision);assert.equal(res.created,2);
 const m=(await s.myEvaluations(member))[0],c=(await s.myEvaluations(manager))[0];
 assert.equal((await s.getEvaluation(member,m.id)).tasks[0].catalogVersionId,ver.id);
 assert.equal((await s.getEvaluation(manager,c.id)).tasks[0].catalogVersionId,ver2.id);
 assert.equal((await s.myEvaluations(outsider)).length,0);
 assert.equal((await store.list('assignments')).every(x=>x.dueDate===null),true);
});
test('V2 explicit noncontiguous months, all-year, same-year update and immutable assignments',async()=>{
 const f=await fixture(),{s,manager,member,store,ver,v,batch,unit}=f;
 const base={name:'Lịch kiểm thử',productTypeId:v.productTypeId,unitPoints:1.25,applyYear:2027,applyMonths:[1,3,7],ruleReference:'TEST',subjectTypes:['CBCS']};
 const x=await s.createCatalog(manager,{code:'CAL',ownerUnitId:unit.id,version:base});await s.publishVersion(manager,x.id,x.revision);
 let versions=await store.list('versions');assert.equal(D.effectiveVersion(versions,x.catalogId,202701).id,x.id);assert.equal(D.effectiveVersion(versions,x.catalogId,202702),undefined);assert.equal(D.effectiveVersion(versions,x.catalogId,202703).id,x.id);assert.equal(D.effectiveVersion(versions,x.catalogId,202801),undefined);
 const b=await s.createBatch(manager,{...batch,items:[{catalogVersionId:x.id,quantity:2}]});await s.publishBatch(manager,b.id,b.revision);
 const newer=await s.addVersion(manager,x.catalogId,{...base,unitPoints:4,applyMonths:[2,3]});await s.publishVersion(manager,newer.id,newer.revision);
 versions=await store.list('versions');assert.equal(D.effectiveVersion(versions,x.catalogId,202701),undefined);assert.equal(D.effectiveVersion(versions,x.catalogId,202702).id,newer.id);
 const all=await s.addVersion(manager,x.catalogId,{...base,applyYear:2028,applyMonths:Array.from({length:12},(_,i)=>i+1)});await s.publishVersion(manager,all.id,all.revision);
 assert.equal(D.effectiveVersion(await store.list('versions'),x.catalogId,202812).id,all.id);
 const e=(await s.myEvaluations(member))[0];assert.equal((await s.getEvaluation(member,e.id)).tasks[0].unitPoints,1.25);
});
test('V2 individual proposes before assignments; Admin approves new or existing, reject, no unauthorized or partial changes',async()=>{
 const f=await fixture(),{s,admin,manager,member,outsider,store,person,period,v,ver}=f;
 const e=await s.startEvaluation(member,{periodId:period.id});assert.equal((await s.startEvaluation(member,{periodId:period.id})).id,e.id);
 const oldRevision=(await s.getEvaluation(member,e.id)).evaluation.revision;
 const body={name:'Nhiệm vụ phát sinh',productTypeId:v.productTypeId,quantity:2,description:'Only test',note:'Only test'};
 await rejects(s.submitProposal(outsider,e.id,body),403);
 const p=await s.submitProposal(member,e.id,body);assert.equal(p.status,'PENDING');await rejects(s.submitProposal(member,e.id,body),409);
 assert.equal((await s.getEvaluation(member,e.id)).tasks.length,0);assert.equal((await s.getEvaluation(member,e.id)).proposals.length,1);
 await rejects(s.listProposals(manager),403);await rejects(s.listProposals(member),403);
 const decision={decision:'APPROVE_NEW',revision:p.revision,quantity:3,catalog:{code:'PROP1',ownerUnitId:null,version:{name:p.name,productTypeId:p.productTypeId,unitPoints:4,applyYear:2027,applyMonths:[1,2],ruleReference:'TEST',subjectTypes:['CBCS']}}};
 await rejects(s.decideProposal(manager,p.id,decision),403);
 await rejects(s.decideProposal(admin,p.id,{...decision,catalog:{...decision.catalog,version:{...decision.catalog.version,applyMonths:[2]}}}),422);
 assert.equal((await store.list('catalog')).length,1);
 const done=await s.decideProposal(admin,p.id,decision);assert.equal(done.status,'APPROVED');assert.equal(done.approvedQuantity,3);
 await rejects(s.decideProposal(admin,p.id,decision),409);
 const d=await s.getEvaluation(member,e.id);assert.equal(d.tasks.length,1);assert.equal(d.tasks[0].assignedPoints,12);assert.equal(d.tasks[0].id,done.assignmentId);assert.notEqual(d.evaluation.revision,oldRevision);
 const p2=await s.submitProposal(member,e.id,{...body,name:'Dùng mục hiện có'});await s.decideProposal(admin,p2.id,{decision:'APPROVE_EXISTING',revision:p2.revision,quantity:1,catalogVersionId:ver.id});
 assert.equal((await s.getEvaluation(member,e.id)).tasks.length,2);
 const p3=await s.submitProposal(member,e.id,{...body,name:'Từ chối kiểm thử'});await s.decideProposal(admin,p3.id,{decision:'REJECT',revision:p3.revision,reviewNote:'Không phù hợp'});
 assert.equal((await s.getEvaluation(member,e.id)).tasks.length,2);assert.equal((await s.getEvaluation(member,e.id)).proposals.find(x=>x.id===p3.id).status,'REJECTED');
 const p4=await s.submitProposal(member,e.id,{...body,name:'Trùng assignment'});await rejects(s.decideProposal(admin,p4.id,{decision:'APPROVE_EXISTING',revision:p4.revision,quantity:1,catalogVersionId:ver.id}),422);
 assert.equal((await store.list('proposals',{id:p4.id}))[0].status,'PENDING');assert.equal((await store.list('assignments')).length,2);
});


test('V3 private and shared libraries: scope, snapshot, explicit year/month, duplicate, revision and remove',async()=>{
 const {s,admin,manager,member,outsider,store,period,ver,v,batch,person}=await fixture();
 const personalBody={name:'Công việc cá nhân',productTypeId:v.productTypeId,unitPoints:5,applyYear:2027,applyMonths:[1,3]};
 const p=await s.savePersonal(member,personalBody);
 assert.equal((await s.workLibrary(member)).personal.length,1);assert.equal((await s.workLibrary(outsider)).personal.length,0);
 await rejects(s.savePersonal(outsider,personalBody,p.id,p.revision),403);
 assert.ok((await s.workLibrary(member)).shared.some(c=>c.id===ver.catalogId));assert.ok(!(await s.workLibrary(outsider)).shared.some(c=>c.id===ver.catalogId));
 const eid=(await s.startEvaluation(member,{periodId:period.id})).id;let d=await s.getEvaluation(member,eid);
 const options=await s.selectionOptions(member,eid);assert.equal(options.length,2);
 const selections=options.map(x=>({source:x.source,id:x.id,revision:x.revision,quantity:2}));
 await rejects(s.selectTasks(outsider,eid,{revision:d.evaluation.revision,items:selections}),403);
 await rejects(s.selectTasks(member,eid,{revision:d.evaluation.revision,items:[selections[0],selections[0]]}),422);assert.equal((await store.list('selfTasks')).length,0);
 d=await s.selectTasks(member,eid,{revision:d.evaluation.revision,items:selections});assert.equal(d.tasks.length,2);assert.equal(d.drafts[0].completedQty,2);assert.equal(d.professional.kpi,100);
 await rejects(s.selectTasks(member,eid,{revision:d.evaluation.revision,items:selections}),409);await rejects(s.previewBatch(manager,batch),422);
 await s.savePersonal(member,{...personalBody,unitPoints:20,active:false},p.id,p.revision);
 const updated=await s.addVersion(manager,ver.catalogId,{...v,unitPoints:10,validFrom:202702});await s.publishVersion(manager,updated.id,updated.revision);
 assert.equal((await s.getEvaluation(member,eid)).tasks.find(t=>t.source==='PERSONAL').unitPoints,5);
 const t=d.tasks.find(t=>t.source==='PERSONAL');d=await s.removeSelfTask(member,eid,t.id,d.evaluation.revision);assert.equal(d.tasks.length,1);assert.equal((await store.list('personal')).length,1);
 const feb=await s.createPeriod(admin,{year:2027,month:2});await s.openPeriod(admin,feb.id,feb.revision);const e2=await s.startEvaluation(member,{periodId:feb.id});assert.ok(!(await s.selectionOptions(member,e2.id)).some(x=>x.source==='PERSONAL'));
});
test('V3 quarter and year coexist, only intersecting months eligible, separate copies',async()=>{
 const {s,admin,member,v,store,period}=await fixture();
 const p=await s.savePersonal(member,{name:'T3 T9 only',productTypeId:v.productTypeId,unitPoints:8,applyYear:2027,applyMonths:[3,9]});
 let q=await s.createPeriod(admin,{kind:'QUARTER',year:2027,month:1});q=await s.openPeriod(admin,q.id,q.revision);
 let y=await s.createPeriod(admin,{kind:'YEAR',year:2027,month:1});y=await s.openPeriod(admin,y.id,y.revision);
 assert.equal((await store.list('periods')).length,3);
 await rejects(s.createPeriod(admin,{year:2027,month:2,kind:'QUARTER'}),400);
 await rejects(s.createPeriod(admin,{year:2027,month:1,kind:'YEAR'}),409);
 const m=(await s.startEvaluation(member,{periodId:period.id})).id;assert.ok(!(await s.selectionOptions(member,m)).some(x=>x.id===p.id));
 for(const period of [q,y]){const {id}=await s.startEvaluation(member,{periodId:period.id});const data=await s.getEvaluation(member,id);const opt=(await s.selectionOptions(member,id)).find(x=>x.id===p.id);assert.deepEqual(opt.appliedMonths,period.kind==='YEAR'?[3,9]:[3]);await s.selectTasks(member,id,{revision:data.evaluation.revision,items:[{source:'PERSONAL',id:p.id,revision:p.revision,quantity:1}]})}
 assert.equal((await store.list('selfTasks')).length,2);
});
test('V3 authority chain: submit -> return -> resubmit -> re-score -> second approval; immutable history',async()=>{
 const {s,admin,manager,member,outsider,store,period,ver,lead}=await fixture();
 const pw='Test-Only-Password!123';await s.saveUser(admin,{username:'leader',displayName:lead.fullName,role:'MANAGER',scopeUnitId:lead.unitId,staffId:lead.id,password:pw});
 const leader=await s.auth((await s.login('leader',pw)).token),eid=(await s.startEvaluation(member,{periodId:period.id})).id;
 let d=await s.getEvaluation(member,eid);const option=(await s.selectionOptions(member,eid))[0];
 d=await s.selectTasks(member,eid,{revision:d.evaluation.revision,items:[{source:'SHARED',id:option.id,revision:option.revision,quantity:2}]});
 assert.equal(d.general.score,30);assert.equal(d.estimatedTotal,100);
 await s.submit(member,eid,{revision:d.evaluation.revision});assert.equal((await s.reviews(manager)).length,1);assert.equal((await s.reviews(leader)).length,0);
 await rejects(s.getReview(outsider,eid),403);await rejects(s.getReview(admin,eid),403);
 d=await s.getReview(manager,eid);await s.decideReview(manager,eid,{revision:d.evaluation.revision,decision:'RETURN',note:'Kiểm tra lại số lượng'});
 d=await s.getEvaluation(member,eid);assert.equal(d.evaluation.state,'RETURNED');assert.equal(d.history.length,2);
 await s.submit(member,eid,{revision:d.evaluation.revision});d=await s.getReview(manager,eid);
 const task=d.tasks[0];await s.decideReview(manager,eid,{revision:d.evaluation.revision,decision:'APPROVE',note:'Chấm lại',draft:{revision:d.evaluation.revision,answers:[],tasks:[{assignmentId:task.id,completedQty:2,qualityOk:1,qualityAbove:0,qualityRevise:1,progressOnTime:2,progressAhead:0,progressLate:0}]}});
 assert.equal((await s.reviews(manager)).length,0);assert.equal((await s.reviews(leader)).length,1);await rejects(s.getReview(manager,eid),403);
 d=await s.getReview(leader,eid);assert.ok(d.estimatedTotal<100);await s.decideReview(leader,eid,{revision:d.evaluation.revision,decision:'APPROVE',note:'Đồng ý'});
 d=await s.getEvaluation(member,eid);assert.equal(d.evaluation.state,'LOCKED');assert.equal(d.history.length,5);assert.equal(d.history[0].result.total,100);
 await rejects(s.saveDraft(member,eid,{revision:d.evaluation.revision,answers:[],tasks:[]}),409);await rejects(s.removeSelfTask(member,eid,task.id,d.evaluation.revision),409);
 const hist=await store.list('reviewHistory',{evaluationId:eid});assert.equal(JSON.parse(hist[0].snapshot).result.total,100);
});
test('V3 scoring policy is provisional, late factor explicit, leader fourth ratio required',()=>{
 const t={id:'t',unitPoints:10,quantity:2},draft={assignmentId:'t',completedQty:2,qualityOk:1,qualityAbove:0,qualityRevise:1,progressOnTime:1,progressAhead:0,progressLate:1};
 assert.equal(D.scoreProfessional([t],[draft],{},false).kpi,null);
 const s=D.scoreProfessional([t],[{...draft,lateFactor:.5}],{},false);assert.equal(s.base,20);assert.equal(s.quality,17.5);assert.equal(s.progress,15);assert.equal(s.kpi,87.5);
 assert.equal(D.scoreProfessional([t],[],{},true).kpi,null);
 assert.equal(D.scoreProfessional([t],[],{total:10,passed:8},true).kpi,95);
});


test('V3.1 GENERAL DEFAULTS: CBCS, leader and chief start at 30; preserve FAIL / notes; no write on read',async()=>{
 const {s,store,admin,member,manager,lead,period}=await fixture();
 await s.saveUser(admin,{username:'leader31',displayName:lead.fullName,role:'MEMBER',staffId:lead.id,password:pw});const leader=await s.auth((await s.login('leader31',pw)).token);
 for(const actor of [member,manager,leader]){
  const {id}=await s.startEvaluation(actor,{periodId:period.id});let d=await s.getEvaluation(actor,id);const count=actor.id===member.id?15:17;
  assert.equal(d.criteria.length,count);assert.equal(d.general.answered,count);assert.equal(d.general.score,30);assert.ok(d.answers.every(a=>a.answer==='PASS'));
  assert.equal((await store.list('answers',{evaluationId:id})).length,0);
  // Historical V3 draft with one deliberate FAIL, one null and remaining absent.
  const [first,second]=d.criteria;
  await store.insert('answers',{id:D.id(),evaluationId:id,itemId:first.id,answer:'FAIL',note:'Giữ lý do'});
  await store.insert('answers',{id:D.id(),evaluationId:id,itemId:second.id,answer:null,note:'Ghi chú cũ'});
  d=await s.getEvaluation(actor,id);assert.equal(d.general.score,30-Number(first.maxPoints));assert.equal(d.answers.find(a=>a.itemId===first.id).answer,'FAIL');assert.equal(d.answers.find(a=>a.itemId===second.id).answer,'PASS');
  assert.equal((await store.list('answers',{evaluationId:id})).length,2);
  d=await s.saveDraft(actor,id,{revision:d.evaluation.revision,answers:[{itemId:second.id,answer:'FAIL',note:'Điều chỉnh'}],tasks:[]});
  assert.equal(d.general.score,30-Number(first.maxPoints)-Number(second.maxPoints));assert.equal(d.answers.find(a=>a.itemId===first.id).note,'Giữ lý do');
  let stored=await store.list('answers',{evaluationId:id});assert.equal(stored.length,count);assert.equal(stored.filter(a=>a.answer==='FAIL').length,2);
  // Simulate a legacy locked form with a missing answer: the new defaults must not alter it.
  await store.remove('answers',{id:stored.find(a=>a.answer==='PASS').id});await store.update('evaluations',id,{state:'LOCKED'});d=await s.getEvaluation(actor,id);
  assert.equal(d.general.answered,count-1);assert.equal(d.answers.length,count-1);assert.equal((await store.list('answers',{evaluationId:id})).length,count-1);
 }
});
test('V3.1 CATALOG: automatic unique code, no mandatory reference, backward compatibility, proposal approval',async()=>{
 const {s,store,admin,member,manager,unit,period,v,ver}=await fixture();
 const data={name:'Không cần mã',productTypeId:v.productTypeId,unitPoints:12,applyYear:2027,applyMonths:[1],subjectTypes:['CBCS']};
 const a=await s.createCatalog(admin,{version:data}),b=await s.createCatalog(admin,{version:{...data,name:'Không cần mã thứ 2'}});
 const ca=await store.get('catalog',a.catalogId),cb=await store.get('catalog',b.catalogId);assert.match(ca.code,/^KPI-/);assert.notEqual(ca.code,cb.code);
 assert.equal(a.ruleReference,'');await s.publishVersion(admin,a.id,a.revision);await s.publishVersion(admin,b.id,b.revision);
 const old=await store.get('catalog',ver.catalogId);assert.equal(old.code,'TEST1');assert.equal((await store.get('versions',ver.id)).ruleReference,v.ruleReference);
 await rejects(s.createCatalog(admin,{code:'TEST1',version:data}),409);await rejects(s.createCatalog(member,{version:data}),403);
 const {id}=await s.startEvaluation(member,{periodId:period.id});const p=await s.submitProposal(member,id,{name:'Phát sinh không cần mã',productTypeId:v.productTypeId,quantity:1});
 const approved=await s.decideProposal(admin,p.id,{decision:'APPROVE_NEW',revision:p.revision,quantity:1,catalog:{version:{...data,name:p.name}}});
 assert.equal(approved.status,'APPROVED');const evaluation=await s.getEvaluation(member,id);assert.equal(evaluation.tasks.length,1);assert.equal(evaluation.tasks[0].source,'ASSIGNED');assert.match(evaluation.tasks[0].catalogCode,/^KPI-/);
});

test('V3.2 periods created by staff, identical period reused, closed legacy preserved',async()=>{
 const {s,admin,member,outsider,store}=await fixture();
 const choice={year:2028,month:4,kind:'QUARTER'};
 const e=await s.startEvaluation(member,choice);assert.equal((await s.startEvaluation(member,choice)).id,e.id);
 const e2=await s.startEvaluation(outsider,choice);assert.notEqual(e2.id,e.id);
 assert.equal((await store.list('periods',{year:2028,month:4,kind:'QUARTER'})).length,1);
 const p=await s.createPeriod(admin,{year:2028,month:2});await s.startEvaluation(member,{year:2028,month:2,kind:'MONTH'});assert.equal((await store.get('periods',p.id)).state,'OPEN');
 await store.update('periods',p.id,{state:'CLOSED'});await rejects(s.startEvaluation(outsider,{year:2028,month:2,kind:'MONTH'}),422);
 await rejects(s.startEvaluation(member,{year:2028,month:2,kind:'QUARTER'}),400);
});
test('V3.2 dynamic breakdown: arbitrary multiple percentages, persistence, legacy compatibility, validation and approval',async()=>{
 const {s,admin,member,manager,store,v,lead}=await fixture();
 await s.saveUser(admin,{username:'lead32',displayName:lead.fullName,staffId:lead.id,role:'MEMBER',password:pw});
 const last=await s.auth((await s.login('lead32',pw)).token);
 const e=await s.startEvaluation(member,{year:2027,month:3,kind:'MONTH'}),personal=await s.savePersonal(member,{name:'Nhiệm vụ nhiều mức',productTypeId:v.productTypeId,unitPoints:15,applyYear:2027,applyMonths:[3]});
 let d=await s.getEvaluation(member,e.id);d=await s.selectTasks(member,e.id,{revision:d.evaluation.revision,items:[{source:'PERSONAL',id:personal.id,revision:personal.revision,quantity:5}]});
 assert.equal(d.professional.kpi,100);const id=d.tasks[0].id;
 await rejects(s.exportEvaluation(member,e.id),409);
 const quality=[{group:'POSITIVE',quantity:2,percent:100,description:'Đảm bảo'},{group:'POSITIVE',quantity:1,percent:120,description:'Vượt mức'},{group:'NEGATIVE',quantity:1,percent:65,description:'Sửa 2 lần'},{group:'NEGATIVE',quantity:1,percent:90,description:'Sửa nhẹ'}];
 const progress=[{group:'POSITIVE',quantity:3,percent:100,description:''},{group:'POSITIVE',quantity:1,percent:130,description:'Vượt hạn'},{group:'NEGATIVE',quantity:1,percent:55,description:'Chậm'}];
 const make=(breakdown)=>({revision:d.evaluation.revision,answers:[],tasks:[{assignmentId:id,quantity:5,completedQty:5,breakdown,note:''}]});
 await rejects(s.saveDraft(member,e.id,make({quality:[...quality,{group:'NEGATIVE',quantity:1,percent:40}],progress})),422);
 await rejects(s.saveDraft(member,e.id,make({quality:[{...quality[0],percent:-1}],progress})),400);
 await rejects(s.saveDraft(member,e.id,make({quality:[{...quality[0],percent:10000.1}],progress})),400);
 d=await s.saveDraft(member,e.id,make({quality:quality.slice(0,3),progress}));assert.equal(d.professional.complete,false);
 await rejects(s.submit(member,e.id,{revision:d.evaluation.revision}),422);
 d=await s.saveDraft(member,e.id,make({quality,progress}));assert.equal(d.professional.base,75);assert.ok(Math.abs(d.professional.quality-71.25)<1e-9);assert.ok(Math.abs(d.professional.progress-72.75)<1e-9);
 assert.ok(Math.abs(d.professional.kpi-97.33333333333333)<1e-8);assert.deepEqual(d.drafts[0].breakdown,{quality,progress});
 assert.deepEqual(JSON.parse((await store.get('selfTasks',id)).scoreBreakdown),{quality,progress});
 let old=await s.getEvaluation(member,e.id);await rejects(s.saveDraft(member,e.id,{revision:old.evaluation.revision,answers:[],tasks:[{assignmentId:id,completedQty:5,qualityOk:5,progressOnTime:5}]}),409);
 await s.submit(member,e.id,{revision:d.evaluation.revision});d=await s.getReview(manager,e.id);assert.deepEqual(d.drafts[0].breakdown,{quality,progress});
 await s.decideReview(manager,e.id,{revision:d.evaluation.revision,decision:'APPROVE'});d=await s.getReview(last,e.id);await s.decideReview(last,e.id,{revision:d.evaluation.revision,decision:'APPROVE'});
 d=await s.getEvaluation(member,e.id);assert.equal(d.evaluation.state,'LOCKED');assert.deepEqual(d.drafts[0].breakdown,{quality,progress});assert.equal(d.history.length,3);assert.deepEqual(JSON.parse((await store.list('reviewHistory',{evaluationId:e.id}))[0].snapshot).drafts[0].breakdown,{quality,progress});
 const mine=await s.exportEvaluation(member,e.id),first=await s.exportEvaluation(manager,e.id,true),second=await s.exportEvaluation(last,e.id,true);
 assert.equal(mine.readUInt32LE(0),0x04034b50);assert.deepEqual(mine,first);assert.deepEqual(mine,second);
 assert.equal((await s.getReview(manager,e.id)).reviewEditable,false);assert.equal((await s.reviewHistory(manager))[0].canOpen,true);
 await rejects(s.exportEvaluation(admin,e.id,true),403);
 await rejects(s.decideReview(manager,e.id,{revision:d.evaluation.revision,decision:'APPROVE'}),403);
 // Report must use the final snapshot, not a later accidental mutation of working rows.
 await store.update('selfTasks',id,{completedQty:1,scoreBreakdown:null,note:'Changed after locking'});
 assert.deepEqual(await s.exportEvaluation(member,e.id),mine);
 if(process.env.KPI_TEST_EXPORT_DIR)require('node:fs').writeFileSync(require('node:path').join(process.env.KPI_TEST_EXPORT_DIR,'CBCS.docx'),mine);

});
test('V3.2 maps original 110%, 75%, and late factor without changing historical points',()=>{
 const t={id:'a',unitPoints:15,quantity:3},legacy={assignmentId:'a',completedQty:3,qualityOk:1,qualityAbove:1,qualityRevise:1,progressOnTime:1,progressAhead:1,progressLate:1,lateFactor:.65};
 const a=D.scoreProfessional([t],[legacy],{},false),{breakdownForDraft}=require('../dist/score-breakdown');
 assert.ok(Math.abs(a.quality-42.75)<1e-9);assert.ok(Math.abs(a.progress-39.75)<1e-9);assert.deepEqual(a,D.scoreProfessional([t],[{...legacy,scoreBreakdown:JSON.stringify(breakdownForDraft(legacy))}],{},false));
});

test('V3.2 legacy assignment can save dynamic score without altering assignment snapshot',async()=>{
 const {s,manager,member,store,batch}=await fixture();
 const b=await s.createBatch(manager,batch);await s.publishBatch(manager,b.id,b.revision);
 const e=(await s.myEvaluations(member))[0];let d=await s.getEvaluation(member,e.id),task=d.tasks[0],before=await store.get('assignments',task.id);
 const quality=[{group:'POSITIVE',quantity:1,percent:100,description:''},{group:'POSITIVE',quantity:2,percent:137.5,description:'Vượt mức'}],progress=[{group:'POSITIVE',quantity:2,percent:100,description:''},{group:'NEGATIVE',quantity:1,percent:61.25,description:'Chậm'}];
 d=await s.saveDraft(member,e.id,{revision:d.evaluation.revision,answers:[],tasks:[{assignmentId:task.id,quantity:3,completedQty:3,breakdown:{quality,progress}}]});
 assert.ok(d.professional.quality>d.professional.base);assert.equal(d.professional.ratios[1],1);assert.deepEqual(await store.get('assignments',task.id),before);
 assert.deepEqual(JSON.parse((await store.list('taskDrafts',{assignmentId:task.id}))[0].scoreBreakdown),{quality,progress});
 assert.deepEqual((await s.getEvaluation(member,e.id)).drafts[0].breakdown,{quality,progress});
});

test('V3.3 leader Word export includes fourth ratio and rejects missing approval',async()=>{
 const {s,admin,manager,store,v,lead,chief}=await fixture();
 await s.saveUser(admin,{username:'lead33',displayName:lead.fullName,staffId:lead.id,role:'MEMBER',password:pw});
 const reviewer=await s.auth((await s.login('lead33',pw)).token);
 const e=await s.startEvaluation(manager,{year:2027,kind:'MONTH',month:6});
 const task=await s.savePersonal(manager,{name:'Chỉ huy công tác',productTypeId:v.productTypeId,unitPoints:10,applyYear:2027,applyMonths:[6]});
 let d=await s.getEvaluation(manager,e.id);
 d=await s.selectTasks(manager,e.id,{revision:d.evaluation.revision,items:[{source:'PERSONAL',id:task.id,revision:task.revision,quantity:2}]});
 await rejects(s.submit(manager,e.id,{revision:d.evaluation.revision}),422);
 d=await s.saveDraft(manager,e.id,{revision:d.evaluation.revision,answers:[],tasks:[],management:{total:10,passed:8,note:'8/10 hoàn thành'}});
 assert.equal(d.professional.kpi,95);
 await s.submit(manager,e.id,{revision:d.evaluation.revision});
 d=await s.getReview(reviewer,e.id);await s.decideReview(reviewer,e.id,{revision:d.evaluation.revision,decision:'APPROVE',note:'Đồng ý'});
 const file=await s.exportEvaluation(manager,e.id);assert.equal(file.readUInt32LE(0),0x04034b50);
 if(process.env.KPI_TEST_EXPORT_DIR)require('node:fs').writeFileSync(require('node:path').join(process.env.KPI_TEST_EXPORT_DIR,'LDCH.docx'),file);
});
