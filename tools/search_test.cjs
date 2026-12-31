// Regression checks for the generated public index, including mobile search history.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
let chromium;
try{({chromium}=require('playwright'))}catch{
 ({chromium}=require(path.join(require('os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')));
}
(async()=>{
 const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
 const browser=await chromium.launch({headless:true,executablePath:process.env.EDGE||(fs.existsSync(chrome)?chrome:undefined)});
 try{
  const page=await browser.newPage({viewport:{width:390,height:840}});
  const errors=[];
  page.setDefaultTimeout(6000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())});
  const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
  await page.goto(url);
  const run=q=>page.evaluate(q=>{
   const input=document.querySelector('#search-input');
   const t=performance.now();
   input.value=q;input.form.requestSubmit();
   const status=document.querySelector('#search-results .note');
   return {ids:Array.from(document.querySelectorAll('tbody td:first-child a'),a=>Number(a.textContent)),
     text:status.textContent,ms:performance.now()-t};
  },q);
  const cauchy=await run('Cauchy');
  assert.equal(cauchy.ids.length,100);assert.match(cauchy.text,/of 196 problems/);
  await page.getByRole('link',{name:'Next',exact:true}).click();
  await page.waitForSelector('footer:has-text("Page 2 of 2")');
  assert.equal(await page.locator('tbody tr').count(),96);
  const hits=await page.locator('tbody td:first-child a').allTextContents();
  const source=fs.readFileSync(path.resolve(__dirname,'../Analysis-Complete.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
  const expected=source.filter(r=>/Cauchy/i.test(r.title+' '+r.statement)).map(r=>r.id);
  assert.deepEqual([...cauchy.ids,...hits.map(Number)].sort((a,b)=>a-b),expected);
  const link=page.locator('tbody td:first-child a').nth(52);
  await link.scrollIntoViewIfNeeded();
  const y=await page.evaluate(()=>scrollY);
  await link.click();await page.waitForSelector('#write-solution');
  await page.getByRole('link',{name:'Search results'}).click();
  await page.waitForSelector('footer:has-text("Page 2 of 2")');
  assert.equal(await page.inputValue('#search-input'),'Cauchy');
  assert(Math.abs(await page.evaluate(()=>scrollY)-y)<6);
  assert.deepEqual((await run('Tao 12.1.8')).ids,[1088]);
  assert.deepEqual((await run('#00872')).ids,[872]);
  assert.deepEqual((await run('2.1.1')).ids.sort((a,b)=>a-b),[1431,2217,9549]);
  const hb=await run('Heine-Borel');assert.equal(hb.ids.length,6);
  assert.deepEqual((await run('heine–borel')).ids,hb.ids);
  assert.deepEqual((await run('ε')).ids,(await run('\\varepsilon')).ids);
  assert.deepEqual((await run('柯西')).ids,cauchy.ids);
  assert((await run('一致连续')).ids.length>0);
  assert((await run('Rudin compact')).ids.every(n=>source[n-1].author.includes('Rudin')));
  const times=[];
  for(const s of ['Cauchy','Tao 6.1.5','∫','compact','Lebesgue','ε','Rudin','Heine–Borel','series','mean value theorem']){
   times.push((await run(s)).ms);
  }
  console.log('Search time, ms (no typing delay): first',Math.round(cauchy.ms),'warm max',Math.ceil(Math.max(...times)));
  const input=page.locator('#search-input');
  await input.fill('unrelated');await input.fill('Tao 12.1.8');
  await page.waitForSelector('tbody tr:only-child a:has-text("01088")');
  await run('"><img src=x onerror=alert(1)>');
  assert.equal(await page.locator('img').count(),0);
  await page.goto(url+'#topic/limits/1');await page.waitForSelector('#search-input[placeholder="Search Limits"]');
  const scope=await run('Cauchy');
  assert(scope.ids.length>0&&scope.ids.every(n=>source[n-1].topic==='Limits'));
  assert.equal((await run('#00001')).ids.length,0);
  await page.getByRole('link',{name:'Search all topics'}).click();
  await page.waitForSelector('tbody tr:only-child a:has-text("00001")');
  await page.getByRole('button',{name:'Clear',exact:true}).click();
  assert.equal(await page.locator('tbody tr').count(),7);
  await page.goto(url+'#search/all/1/%ED%A0%80/1');await page.waitForSelector('.home');
  assert.equal(await page.locator('tbody tr').count(),7);
  assert.deepEqual(errors,[]);
  console.log('All search checks passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
