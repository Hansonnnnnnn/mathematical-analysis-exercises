const path=require('path'),fs=require('fs'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
let chromium;
try{chromium=require('playwright').chromium}catch{chromium=require(path.join(require('os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')).chromium;}
const draft=false, url=f=>pathToFileURL(path.resolve(f)).href;
const root=fs.existsSync('Analysis-Complete.html')?'':'outputs/';
const clean=url(root+'Analysis-Complete.html');
const stat=JSON.parse(fs.readFileSync(root?'cache/complete-validation.json':'complete-validation.json','utf8'));
fs.mkdirSync('cache',{recursive:true});
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.EDGE||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',args:['--no-first-run','--disable-background-networking']});
 try{
 const ctx=await b.newContext({viewport:{width:1120,height:860},acceptDownloads:true}),page=await ctx.newPage(),errors=[],requests=[];
 page.setDefaultTimeout(18000);
 page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 page.on('request',r=>{if(!r.url().startsWith('file:')&&!r.url().startsWith('data:'))requests.push(r.url())});
 const report={edition:'Complete',draft,errors,requests,checks:[]};
 const shot=async name=>await page.screenshot({path:'cache/complete-'+name+'.png',fullPage:false});
 const go=async hash=>{await page.evaluate(h=>{history.replaceState(null,'','#'+h);route()},hash)};
 await page.goto(clean);
 await shot('home');
 const n=await page.evaluate(()=>catalog.length);console.log(n,'records');
 assert.equal(await page.locator('tbody tr').count(),7);
 if(!draft)assert.equal(n,stat.count);
 await page.locator('a[href="#topic/limits/1"]').click();await page.waitForSelector('.list');await shot('list');
 await page.locator('.actions a').first().click();await page.waitForSelector('#generate');
 await page.selectOption('#min','3');await page.selectOption('#max','4');await shot('practice');
 await page.click('#generate');await page.waitForSelector('.controls');await shot('set');
 const first=await page.evaluate(()=>session.ids);assert.equal(first.length,10);
 await page.click('[data-mark="1"]');await page.click('[data-mark="2"]');
 assert.equal(await page.evaluate(()=>marks[active]),3);
 await page.click('[data-mark="4"]');assert.equal(await page.evaluate(()=>marks[active]),5);
 await page.getByRole('link',{name:'Next',exact:true}).click();await page.waitForFunction(()=>session.pos===1);
 await page.click('[data-mark="2"]');await page.reload();await page.waitForSelector('.controls');
 assert.deepEqual(await page.evaluate(()=>[session.ids,session.pos,active,marks[active]]),[first,1,first[1],2]);
 await page.locator('nav a').last().click();await page.waitForSelector('#export');await shot('my');
 assert.equal(await page.locator('.list tbody tr').count(),1);
 await page.locator('.categories a').nth(1).click();await page.waitForFunction(()=>document.querySelector('.list a').innerText==id(session.ids[1]));
 await page.locator('.list a').first().click();await page.waitForSelector('.markbar');
 const back=await page.locator('nav a').last().getAttribute('href');assert.equal(back,'#my/2/all/1/7/1');
 await page.locator('nav a').last().click();await page.waitForSelector('#export');
 const dl=page.waitForEvent('download');await page.click('#export');const data=fs.readFileSync(await (await dl).path());
 const exp=JSON.parse(data.toString('utf8'));assert.equal(exp.flags[first[0]],5);assert.equal(exp.flags[first[1]],2);assert.equal(exp.session.pos,1);
 await page.evaluate(()=>{localStorage.clear()});await page.reload();await page.waitForSelector('#export');
 const input=async buf=>page.setInputFiles('#file',{name:'marks.json',mimeType:'application/json',buffer:buf});
 await input(Buffer.from('{"format":"analysis-marks-v1","flags":{"4":6}}'));await page.waitForFunction(()=>$('import-note').textContent.includes('invalid')||$('import-note').textContent.includes('not a valid'));
 assert.deepEqual(await page.evaluate(()=>marks),{});
 page.once('dialog',d=>d.accept());await input(data);await page.waitForFunction(()=>$('import-note').textContent.includes('imported'));
 assert.deepEqual(await page.evaluate(()=>JSON.parse(pack())),exp);
 await page.locator('a[href^="#set/"]').first().click();await page.waitForSelector('.controls');assert.equal(await page.evaluate(()=>active),first[1]);
 await go('practice/all/1/1/7');
 assert(await page.locator('#generate').isDisabled());await page.uncheck('#exclude');
 await page.fill('#count','37');await page.click('#generate');await page.waitForSelector('.controls');
 assert.deepEqual(await page.evaluate(()=>session.ids),[first[0]]);
 await page.getByRole('link',{name:'Finish'}).click();await page.waitForFunction(()=>session===null);
 await go('practice/all/2/1/7');await page.click('#generate');await page.waitForSelector('.controls');assert.deepEqual(await page.evaluate(()=>session.ids),[first[1]]);
 await go('practice/all/0/1/7');
 await page.fill('#count','0');assert(await page.locator('#generate').isDisabled());
 await page.fill('#count','3.5');assert(await page.locator('#generate').isDisabled());
 await page.fill('#count','17');await page.selectOption('#min','6');await page.selectOption('#max','2');assert(await page.locator('#generate').isDisabled());
 for(let k of ['foundations','topology','limits','continuity','differentiation','integration','series']){
  await go('topic/'+k+'/1');await page.locator('.actions a').first().click();await page.waitForSelector('#generate');
  await page.selectOption('#min','3');await page.selectOption('#max','4');
  await page.fill('#count','17');await page.click('#generate');await page.waitForSelector('.controls');
  const good=await page.evaluate(k=>session.ids.length===17&&new Set(session.ids).size===17&&session.ids.every(i=>{const r=byId.get(i);return slugs[r[1]]===k&&r[6]>=3&&r[6]<=4&&!(marks[i]&4)&&!!edited[i]}),k);
  assert(good,k);
 }
 report.interaction='all 7 topic flows, range, count, no replacement, exclusion, resume, marks, import and export passed';
 console.log(report.interaction);
 await page.setViewportSize({width:390,height:850});
 for(let [h,name] of [['','mobile'],['topic/limits/1','mlist'],['problem/02308','mstmt'],['practice/series/0/3/4','mform'],['my/2/all/1/7/1','mmy']]){
  await go(h);await shot(name);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),h)
 }
 await go('practice/all/0/1/7');assert.equal(await page.locator('#include').count(),0);
 await page.fill('#count',String(n));await page.click('#generate');await page.waitForSelector('.controls');
 assert.equal(await page.evaluate(()=>new Set(session.ids).size+catalog.filter(r=>marks[r[0]]&4).length),n);
 report.archive=await page.evaluate(()=>[catalog.length,byId.size,Object.keys(edited).length,Object.keys(supplement).length]);
 assert.deepEqual(report.archive,[n,n,n,0]);
 const legacy={format:'analysis-marks-v1',flags:{'1':1,'4030':3,'13367':5},session:{key:'legacyset',pos:1,ids:[1,4030,13367],topic:0,pool:0,lo:1,hi:7,exclude:false,include:true}};
 await go('my/1/all/1/7/1');page.once('dialog',d=>d.accept());await input(Buffer.from(JSON.stringify(legacy)));await page.waitForFunction(()=>$('import-note').textContent.includes('imported'));
 await page.reload();await page.waitForSelector('#export');
 assert.deepEqual(await page.evaluate(()=>[marks[1],marks[4030],marks[13367],session.ids]),[1,3,5,legacy.session.ids]);
 await go('set/legacyset/2');assert.equal(await page.evaluate(()=>active),4030);
 await go('problem/'+n);await page.click('[data-mark="1"]');await page.reload();await page.waitForSelector('.markbar');assert.equal(await page.evaluate(()=>marks[active]),1);
 for(const i of stat.reconstructed_ids){await go('problem/'+i);assert((await page.locator('article .source').textContent()).includes('Reconstructed'))}
 report.compatibility='legacy v1 marks and session, last ID, reconstruction labels, full pool passed';
 for(const k of [4030,5454,5646,5751,8431,9942,10091,11252,12531,13367,n,stat.reconstructed_ids[0]]){await go('problem/'+k);await shot(String(k))}
 console.log(report.archive,errors,requests);
 if(!draft || process.argv.includes('--layout')){
 const records=draft?null:fs.readFileSync(root+'Analysis-Complete.jsonl','utf8').trim().split(/\r?\n/).map(l=>JSON.parse(l));
 await page.goto(clean);
 for(let width of [1120,390]){
  await page.setViewportSize({width,height:844});
  const check=await page.evaluate(records=>{
    const fail=[],ids=new Set(),seen=[],refs=new Map((records||[]).map(x=>[x.id,x]));
    const overflow=()=>document.documentElement.scrollWidth>window.innerWidth+1;
    index();if(overflow())fail.push('home');
    for(let i=1;i<topics.length;i++){
     const g=pages[i];
     for(let p=0;p<g.length;p+=size){
      list(i,1+p/size); if(overflow())fail.push('list '+i);
      seen.push(...Array.from(document.querySelectorAll('tbody td:first-child a')).map(a=>Number(a.hash.split('/').pop())));
     }
    }
    let formulas=0,long=0;
    for(const r of catalog){
     const n=r[0],ref=refs.get(n);problem(r);ids.add(n);
     const body=document.querySelector('.statement'),src=document.querySelector('article .source')?.textContent;
     if(!body||body.textContent.trim().length<8||document.querySelector('img,details,.katex-error,merror,pre')||!src.includes(books[r[2]][1])||!src.includes(r[4])||!src.includes(chapter(r[3]))||!document.querySelector('h1').textContent.includes(id(n))||!document.querySelector('.scale')||document.querySelectorAll('[data-mark]').length!==3)fail.push(n+' text/source');
     if(ref&&(r[5]!==ref.title||ref.topic!==topics[r[1]]||r[6]!==ref.difficulty||body.querySelectorAll('math').length!==Array.from(ref.statement.matchAll(/(\$\$?)([\s\S]*?)\1/g)).length))fail.push(n+' math/data');
     formulas+=body.querySelectorAll('math').length;
     if(overflow()||body.scrollWidth>body.clientWidth+2)fail.push(n+' width');
     for(const span of body.querySelectorAll('span.display,span.inline')){
      if(span.scrollWidth>span.clientWidth+2)long++;
      const rect=span.querySelector('math').getBoundingClientRect(),box=span.getBoundingClientRect();if(rect.top<box.top-1||rect.bottom>box.bottom+1||rect.height===0)fail.push(n+' vertical');
     }
    }
    return {width:innerWidth,count:ids.size,listEntries:seen.length,reachable:seen.length===ids.size&&new Set(seen).size===ids.size&&seen.every(n=>ids.has(n)),formulas,scrollableFormulas:long,failures:fail.length,examples:fail.slice(0,85)};
   },records);
   console.log(check);report.checks.push(check);
 }
 }
 assert(!errors.length&&!requests.length);
 assert(report.checks.every(c=>c.reachable&&!c.failures&&c.count===n&&c.formulas===stat.formulas));
 fs.writeFileSync(draft?'cache/trial-browser.json':'cache/complete-browser.json',JSON.stringify(report,null,2));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
