/* Browser smoke test with fictional data and in-memory test store. Runs locally only.
   Optional: install Playwright externally and set CHROMIUM_PATH. No production DB used. */
require('reflect-metadata');
const {NestFactory}=require('@nestjs/core'),{Module}=require('@nestjs/common'),{ApiController}=require('../dist/controller'),{KpiService}=require('../dist/service'),{MemoryStore}=require('./memory-store.cjs'),{resolve}=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const pw='Test-Only-Password!123',year=new Date().getFullYear(),month=new Date().getMonth()+1;
 process.env.BOOTSTRAP_ADMIN_PASSWORD=pw;const s=new KpiService(new MemoryStore());await s.initialize();const admin=await s.auth((await s.login('admin',pw)).token);const refs=await s.references(admin);
 const root=refs.units[0],chief=await s.saveStaff(admin,{code:'LD',fullName:'Nguyễn Minh An',unitId:root.id,subjectType:'LANH_DAO'}),staff=await s.saveStaff(admin,{code:'CB',fullName:'Trần Hoàng Minh',unitId:root.id,subjectType:'CBCS',reviewer1Id:chief.id});
 for(const [username,st] of [['member',staff],['reviewer',chief]])await s.saveUser(admin,{username,displayName:st.fullName,role:'MEMBER',staffId:st.id,password:pw});
 const types=refs.types;
 for(const [i,name,type,points] of [[1,'Xây dựng kế hoạch công tác tháng','Kế hoạch',20],[2,'Tổng hợp báo cáo kết quả công tác','Báo cáo',15],[3,'Soạn thảo tờ trình nội bộ','Tờ trình',20],[4,'Soạn công văn trao đổi','Công văn',10]]){
  const c=await s.createCatalog(admin,{code:'DEMO-'+i,version:{name,productTypeId:types.find(t=>t.name===type).id,unitPoints:points,applyYear:year,applyMonths:Array.from({length:12},(_,i)=>i+1),ruleReference:'Dữ liệu kiểm thử',subjectTypes:['CBCS','LANH_DAO','CHI_HUY']}});await s.publishVersion(admin,c.id,c.revision);
 }
 const member=await s.auth((await s.login('member',pw)).token);await s.savePersonal(member,{name:'Rà soát hồ sơ công tác',productTypeId:types.find(t=>t.name==='Báo cáo').id,unitPoints:12,applyYear:year,applyMonths:Array.from({length:12},(_,i)=>i+1)});
 for(let i=1;i<=13;i++)await s.savePersonal(member,{name:'Công việc bổ sung '+i,productTypeId:types.find(t=>t.name==='Báo cáo').id,unitPoints:5,applyYear:year,applyMonths:[month]});
 assert.equal((await s.references(admin)).periods.length,0);
 class Demo{};Module({controllers:[ApiController],providers:[{provide:KpiService,useValue:s}]})(Demo);const app=await NestFactory.create(Demo,{logger:false});app.useStaticAssets(resolve(__dirname,'../../client/dist'));await app.listen(0,'127.0.0.1');const base=await app.getUrl();process.env.APP_ORIGIN=base;
 let browser;try{browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  async function login(username){await page.goto(base);await page.getByPlaceholder('Nhập tên đăng nhập').fill(username);await page.getByPlaceholder('Nhập mật khẩu').fill(pw);await page.getByRole('button',{name:'Đăng nhập'}).click();await page.getByRole('heading',{name:'Tổng quan'}).waitFor();}
  async function logout(){await page.locator('button[aria-label="Đăng xuất"]').click();await page.getByPlaceholder('Nhập tên đăng nhập').waitFor();}
  await login('admin');assert.equal(await page.locator('a[href="#/periods"],a[href="#/batches"]').count(),0);await page.goto(base+'/#/catalog');await page.getByText('Xây dựng kế hoạch công tác tháng',{exact:true}).waitFor();
  if(process.env.SCREEN_DIR)await page.screenshot({path:process.env.SCREEN_DIR+'/admin-catalog.png'});
  await logout();await login('member');await page.goto(base+'/#/library');await page.getByText('Xây dựng kế hoạch công tác tháng',{exact:true}).waitFor();await page.getByRole('button',{name:/Kho KPI cá nhân/}).click();await page.getByText('Rà soát hồ sơ công tác',{exact:true}).waitFor();
  if(process.env.SCREEN_DIR)await page.screenshot({path:process.env.SCREEN_DIR+'/personal-library.png'});
  await page.goto(base+'/#/my');await page.getByRole('button',{name:'Tạo phiếu'}).waitFor();if(process.env.SCREEN_DIR)await page.screenshot({path:process.env.SCREEN_DIR+'/self-start.png'});await page.getByRole('button',{name:'Tạo phiếu'}).click();
  await page.getByRole('button',{name:'Chọn từ kho KPI'}).click();await page.getByText('Xây dựng kế hoạch công tác tháng',{exact:true}).waitFor();await page.locator('.v3-picker-row').filter({hasText:'Xây dựng kế hoạch công tác tháng'}).locator('input[type=checkbox]').check();
  await page.getByRole('button',{name:/Kho cá nhân/}).click();await page.locator('.v3-picker-row').filter({hasText:'Rà soát hồ sơ công tác'}).locator('input[type=checkbox]').check();
  for(let i=1;i<=13;i++)await page.locator('.v3-picker-row').filter({has:page.getByText('Công việc bổ sung '+i,{exact:true})}).locator('input[type=checkbox]').check();
  if(process.env.SCREEN_DIR)await page.screenshot({path:process.env.SCREEN_DIR+'/picker.png'});
  await page.getByRole('button',{name:'Đưa vào phiếu'}).click();await page.locator('.v31-score-table tbody tr').first().waitFor();assert.equal(await page.locator('.v31-score-table tbody tr').count(),15);assert.equal(await page.locator('.v31-score-table tbody .v31-row-ok').count(),15);assert.equal(await page.locator('.v31-score-table thead tr').count(),2);
  const task='Xây dựng kế hoạch công tác tháng';
  const openLevel=async name=>{const button=page.getByRole('button',{name:name+' · '+task,exact:true});await button.evaluate(el=>el.scrollIntoView({block:'center',inline:'center'}));await button.click({timeout:5000});};
  await page.getByLabel('Số lượng đăng ký · '+task,{exact:true}).fill('3');
  await openLevel('Đảm bảo / vượt mức');
  let modal=page.getByRole('dialog');await modal.getByLabel('Số sản phẩm mức 1',{exact:true}).fill('1');
  await modal.getByRole('button',{name:'Thêm mức'}).first().click();await modal.getByLabel('Số sản phẩm mức 2',{exact:true}).fill('1');await modal.getByLabel('Tỷ lệ mức 2',{exact:true}).fill('120');
  await modal.getByRole('button',{name:'Thêm mức'}).last().click();await modal.getByLabel('Tỷ lệ mức 3',{exact:true}).fill('65');await modal.getByRole('button',{name:'Áp dụng'}).click();
  await openLevel('Đảm bảo / vượt tiến độ');modal=page.getByRole('dialog');await modal.getByLabel('Số sản phẩm mức 1',{exact:true}).fill('2');await modal.getByRole('button',{name:'Thêm mức'}).last().click();await modal.getByLabel('Tỷ lệ mức 2',{exact:true}).fill('80');await modal.getByRole('button',{name:'Áp dụng'}).click();
  await page.getByRole('button',{name:'Lưu nháp',exact:true}).first().click();await page.getByText('Đã lưu phiếu trên máy chủ').waitFor();await page.reload();await page.getByRole('button',{name:'Đảm bảo / vượt mức · '+task,exact:true}).waitFor();
  const row=page.locator('.v31-score-table tbody tr').filter({has:page.getByRole('button',{name:task,exact:true})});assert.ok((await row.innerText()).includes('120%'));assert.ok((await row.innerText()).includes('65%'));assert.ok((await row.innerText()).includes('80%'));
  await page.setViewportSize({width:390,height:844});await openLevel('Đảm bảo / vượt mức');assert.ok(await page.getByRole('dialog').isVisible());if(process.env.SCREEN_DIR)await page.screenshot({path:process.env.SCREEN_DIR+'/percent-mobile.png'});await page.getByRole('button',{name:'Hủy',exact:true}).click();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'mobile edit layout overflow');await page.setViewportSize({width:1440,height:1000});await page.waitForTimeout(250);await page.evaluate(()=>window.scrollTo(0,0));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'desktop layout overflow');
  if(process.env.SCREEN_DIR)await page.screenshot({path:process.env.SCREEN_DIR+'/scoring-pc.png'});
  await page.getByRole('button',{name:'Tiêu chí chung',exact:true}).click();assert.equal(await page.locator('.criterion input[type=radio]:checked').count(),15);assert.equal(await page.locator('.criterion label.chosen').filter({hasText:/^Đạt$/}).count(),15);await page.getByRole('button',{name:'Gửi duyệt',exact:true}).first().click();await page.getByRole('button',{name:'Xác nhận'}).click();await page.getByText('Chờ duyệt',{exact:true}).waitFor();
  const eid=page.url().split('/').at(-1);
  await logout();await login('reviewer');await page.getByRole('link',{name:'Duyệt KPI (1)'}).waitFor();
  await page.goto(base+'/#/my');
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('link',{name:'Duyệt KPI (1)'}).click();
  const openReview=page.getByRole('link',{name:'Xem và duyệt'});
  await openReview.waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'review list mobile overflow');
  await openReview.click();
  await page.locator('.head-actions').getByText('Duyệt phiếu').waitFor();
  assert.match(await page.locator('.v3-eval-status').innerText(),/Đang chờ bạn duyệt cấp 1/);
  assert.doesNotMatch(await page.locator('.v3-eval-status').innerText(),/đã duyệt|chỉ đọc/i);
  await page.locator('.review-footer').getByText('Duyệt phiếu').click();
  await page.setViewportSize({width:1440,height:1000});
  await page.getByRole('button',{name:'Xác nhận'}).click();await page.getByText('Không có phiếu chờ duyệt').waitFor();
  async function downloadAs(role){
    const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Xuất Word',exact:true}).click()]);
    assert.ok(file.suggestedFilename().endsWith('.docx'));
    if(process.env.WORD_TEST_DIR)await file.saveAs(resolve(process.env.WORD_TEST_DIR,role+'.docx'));
    return require('node:fs').readFileSync(await file.path());
  }
  let reviewerDoc;
  if(!process.env.LEGACY_API){
    await page.getByRole('button',{name:/Đã xử lý/}).click();
    await page.getByRole('link',{name:'Xem phiếu'}).click();
    await page.getByText('Phiếu đã duyệt · chỉ đọc',{exact:true}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Duyệt phiếu',exact:true}).count(),0);
    reviewerDoc=await downloadAs('reviewer');
  }
  await logout();await login('member');await page.goto(base+'/#/my/'+eid);await page.getByText('Đã duyệt nội bộ',{exact:true}).first().waitFor();
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(300);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'mobile layout overflow');
  if(reviewerDoc){
    assert.deepEqual(await downloadAs('member'),reviewerDoc);
    await page.route('**/export.docx',route=>route.fulfill({status:404,body:'Cannot GET'}));
    assert.deepEqual(await downloadAs('fallback'),reviewerDoc);
    await page.route('**/export-word',route=>route.fulfill({status:404,body:'Cannot GET'}));
    await page.getByRole('button',{name:'Xuất Word',exact:true}).click();
    await page.getByText(/Không tìm thấy API xuất Word/).first().waitFor();
    console.log('PASS Word: reviewer, owner, .docx 404 fallback, missing backend warning');
  }
  if(process.env.SCREEN_DIR)await page.screenshot({path:process.env.SCREEN_DIR+'/scoring-mobile.png',fullPage:true});
  assert.deepEqual(errors,[]);console.log('PASS browser: admin catalog, hidden old modules, automatic self period, both sources, multiple dynamic percentages, save/reload, submit/approve/lock, mobile width; no JS errors.');
 }finally{await browser?.close();await app.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
