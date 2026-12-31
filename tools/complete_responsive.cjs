const path=require('path'),fs=require('fs'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
let chromium;
try{chromium=require('playwright').chromium}catch{chromium=require(path.join(require('os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')).chromium;}
const draft=false, url=f=>pathToFileURL(path.resolve(f)).href;
const root=fs.existsSync('Analysis-Complete.html')?'':'outputs/';
const work=url(root+'Analysis-Complete.html');
fs.mkdirSync('cache',{recursive:true});
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.EDGE||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',args:['--no-first-run','--disable-background-networking']});
 try{
 const ctx=await b.newContext({viewport:{width:1120,height:860},acceptDownloads:true}),page=await ctx.newPage(),errors=[],requests=[];
 page.setDefaultTimeout(5500);
 page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 page.on('request',r=>{if(!r.url().startsWith('file:')&&!r.url().startsWith('data:'))requests.push(r.url())});
 const report={stage:'M3',draft,errors,requests,checks:[]};
 const shot=async name=>await page.screenshot({path:'cache/m3-'+name+'.png',fullPage:false});
 const go=async hash=>{await page.evaluate(h=>{history.replaceState(null,'','#'+h);route()},hash)};
 await page.goto(work);
 const check=await page.evaluate(()=>slugs.length);assert.equal(check,8);
 const checks=[];
 for(let width of [320,360,390,580,600,768,1120]){
  await page.setViewportSize({width,height:830});
  const rows=await page.evaluate(()=>{
    const tests=[];
    function verify(k){
      const over=Array.from(document.querySelectorAll('td,th,a,button,label,nav,main')).filter(el=>el.scrollWidth>el.clientWidth+3 && el.clientWidth && getComputedStyle(el).display!=='inline').map(x=>[x.tagName,x.textContent.slice(0,16),x.scrollWidth,x.clientWidth]);
      if(over.length||document.documentElement.scrollWidth>window.innerWidth+1)tests.push([k,document.documentElement.scrollWidth,over.slice(0,3)])
    }
    marks={};
    for(const r of catalog)marks[r[0]]=5;
    session={ids:catalog.map(r=>r[0]),pos:1111,topic:6,pool:0,lo:1,hi:7,key:'testing'};
    index();verify('home');practice(6,2,1,7);verify('practice');
    for(let i=1;i<8;i++){
     list(i,1);verify('list-'+i);list(i,Math.ceil(pages[i].length/size));verify('list-end-'+i)
    }
    my(1,0,1,7,1);verify('my');
    for(const n of [3661,1258,3651,3919,11031,5592,byId.size,13367,8540]){problem(byId.get(n),true);verify('problem '+n)}
    return tests;
  });
  console.log(width,rows.length,JSON.stringify(rows).slice(0,420));checks.push([width,rows]);
 }
 assert(!errors.length&&!requests.length);
 fs.writeFileSync(draft?'cache/trial-responsive.json':'cache/complete-responsive.json',JSON.stringify(checks,null,2));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
