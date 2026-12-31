// Standalone regression tests. Only isolated Playwright profiles are used.
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
let chromium;
try{({chromium}=require('playwright'))}catch{
 ({chromium}=require(path.join(require('node:os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')));
}
const script=path.join(__dirname,'notebook.js');
const setup='const validID=n=>Number.isSafeInteger(n)&&n>0&&n<=13548;\n'+fs.readFileSync(script,'utf8')+'\n';
function fixtures(){
 const N=Notebook;
 globalThis.newDraft=(problem=1,text='First',base=null)=>({
  id:N.uid(),problem,title:'Test',text,files:base?.files||[],created:Date.now(),updated:Date.now(),
  rev:0,draft:true,baseId:base?.id,baseRev:base?.rev
 });
 globalThis.attach=(row,data='a')=>{
  const id=N.uid(),blob=new Blob([data],{type:'image/png'});
  row.files=[{id,name:'test.png',type:blob.type,size:blob.size}];
  return new Map([[id,blob]]);
 };
 globalThis.check=(value,label)=>{if(!value)throw Error(label)};
 globalThis.rejects=async(task,label)=>{
  try{await task()}catch{return}
  throw Error('Expected rejection of '+label);
 };
 globalThis.state=async()=>{
  const {records,blobs}=await N.snapshot();
  return JSON.stringify([records,await Promise.all(Array.from(blobs,async([id,f])=>[id,await f.text()]))]);
 };
}
async function exercise(browser,url){
 const ctx=await browser.newContext(),errors=[];
 try{
  await ctx.route('https://notebook.invalid/**',route=>route.fulfill({body:'<!doctype html>',contentType:'text/html'}));
  const [a,b]=await Promise.all([ctx.newPage(),ctx.newPage()]);
  for(const page of [a,b]){
   page.on('pageerror',error=>errors.push(error));
   await page.goto(url);
   await page.addScriptTag({content:setup+'('+fixtures.toString()+')();'});
  }
  const draft=await a.evaluate(async()=>{
   const N=Notebook;
   check(await N.probe(),'write probe');
   check(!(await N.problems()).length,'empty index');
   const input=newDraft(),blobs=attach(input);
   const pending=N.save(input,blobs);
   input.text='Edited in flight';
   input.files[0].name='Edited in flight';
   blobs.clear();
   const {record:r,conflict}=await pending;
   check(!conflict&&r.rev===1&&r.draft&&r.baseId===null&&r.baseRev===null,'new draft');
   check(r.text==='First'&&r.files[0].name==='test.png','input snapshot');
   check((await N.list(1)).length===1&&(await N.list(2)).length===0,'list');
   return r;
  });
  const outputs=await Promise.all([a,b].map((page,i)=>page.evaluate(([d,i])=>
   Notebook.save({...d,text:'Change '+i},new Map(),true),[draft,i])));
  assert.equal(outputs.filter(x=>x.conflict).length,1);
  assert.notEqual(outputs[0].record.id,outputs[1].record.id);
  const [one,two]=outputs.map(r=>r.record);
  await a.evaluate(async([draft,one,two])=>{
   const N=Notebook,id=draft.files[0].id;
   check((await N.list(1)).every(r=>!r.draft),'both published');
   await rejects(()=>N.remove(draft),'stale delete');
   await N.remove(two);
   check(await (await N.file(id)).text()==='a','shared blob survives');
   const x=await N.save(newDraft(1,'Editing',one));
   const y=await N.save(newDraft(1,'Another tab',one));
   const committed=await N.save({...x.record,files:[]},null,true);
   check(committed.record.id===one.id&&committed.record.rev===one.rev+1,'publish replaces matching base');
   check((await N.list(1)).length===2&&await N.file(id),'other draft retains attachment');
   const stale=await N.save(y.record,null,true);
   check(stale.conflict&&!stale.record.draft&&stale.record.id!==one.id,'stale base fork');
   check((await N.list(1)).length===2,'published drafts consumed');
   await N.remove(stale.record);
   check(!await N.file(id),'orphan cleaned');
   const recovery=await N.save({...committed.record,id:N.uid(),rev:0,draft:true});
   await N.remove(recovery.record);
   const again=await N.save(recovery.record);
   check(again.conflict&&again.record.id!==recovery.record.id,'removed in another tab');
   const other=await N.save({...again.record,text:'New'});
   const fork=await N.save({...again.record,text:'Different'});
   check(fork.conflict&&fork.record.id!==other.record.id&&fork.record.draft,'concurrent autosave fork');
   await N.remove(fork.record);
   await N.remove(other.record);
   const dangling=await N.save(newDraft(1,'Still working',committed.record));
   await N.remove(committed.record);
   const snap=await N.snapshot();
   check((await N.merge(snap.records,snap.blobs)).skipped===1,'replay after deleting the base');
   const recovered=await N.save(dangling.record,null,true);
   check(recovered.conflict&&!recovered.record.draft,'publish a draft after base deletion');
   await N.remove(recovered.record);
   check(!(await N.problems()).length,'cleared index');
  },[draft,one,two]);
  await b.evaluate(async()=>{
   const N=Notebook,src=newDraft(8,'Local'),data=attach(src,'A');
   const local=(await N.save(src,data,true)).record;
   const id=local.files[0].id,backup={...local,text:'Backup'};
   const edit={...newDraft(8,'Editing backup',backup),rev:1};
   const blobs=new Map([[id,new Blob(['B'],{type:'image/png'})]]);
   const rows=[edit,backup];
   const r=await N.merge(rows,blobs);
   check(r.added===2&&r.conflicts===1&&r.skipped===0,'merge stats');
   const merged=await N.list(8),imported=merged.find(x=>x.text==='Backup'),pending=merged.find(x=>x.draft);
   check(merged.length===3&&pending.baseId===imported.id&&local.id!==imported.id,'imported base mapping');
   check(await (await N.file(id)).text()==='A','local file bytes');
   check(await (await N.file(imported.files[0].id)).text()==='B','import file bytes');
   check((await N.snapshot()).blobs.size===2,'remapped file reused within backup');
   const before=await state();
   const again=await N.merge(rows,blobs);
   check(again.skipped===2&&again.added===0&&again.conflicts===0&&(await state())===before,'idempotent conflicting import');
   const renamed={...local,files:[{...local.files[0],name:'different.png'}]};
   await N.merge([renamed],data);
   const copy=(await N.list(8)).find(r=>r.files[0].name==='different.png');
   check(copy.files[0].id!==id,'same bytes with a different filename get a separate ID');
   await N.remove(copy);
   await N.remove(local);
   const repeated=await N.merge(rows,blobs);
   check(repeated.skipped===2&&(await N.snapshot()).blobs.size===1,'replay after removing the original');
   await N.merge([local],data);
   check((await state())===before,'restore removed original');
   const archive=await N.snapshot();
   for(const row of archive.records)await N.remove(row);
   check(!(await N.snapshot()).blobs.size,'all files collected');
   await N.merge(archive.records,archive.blobs);
   await N.merge(archive.records,archive.blobs);
   check((await state())===before,'clean round trip');
   const fresh={...newDraft(4,'Import'),rev:1},freshData=attach(fresh);
   await rejects(()=>N.merge([fresh],new Map()),'missing bytes');
   await rejects(()=>N.merge([fresh,fresh],freshData),'duplicate IDs');
   await rejects(()=>N.merge([fresh],freshData,()=>{throw new DOMException('Full','QuotaExceededError')}),'progress quota');
   check((await state())===before,'progress failure aborted writes');
   localStorage.setItem('test','old');
   const original=IDBDatabase.prototype.transaction;
   let tx,staged=false;
   try{
    IDBDatabase.prototype.transaction=function(...args){return tx=original.apply(this,args)};
    await rejects(()=>N.merge([fresh],freshData,()=>{
     localStorage.setItem('test','new');staged=true;
     tx.abort();
     return ()=>localStorage.setItem('test','old');
    }),'late abort');
   }finally{IDBDatabase.prototype.transaction=original}
   check(staged&&localStorage.getItem('test')==='old'&&(await state())===before,'late abort rolled back both stores');
   await N.merge([fresh],freshData,()=>{localStorage.setItem('test','new');return ()=>localStorage.setItem('test','old')});
   check(localStorage.getItem('test')==='new'&&(await N.problems()).join(',')==='4,8','progress and unique problem keys');
   const empty=await N.merge([],new Map(),()=>{localStorage.setItem('test','empty')});
   check(!empty.added&&localStorage.getItem('test')==='empty','marks-only import');
  });
  assert.deepEqual(errors,[]);
  console.log(new URL(url).protocol,'Notebook storage tests passed.');
 }finally{await ctx.close()}
}
(async()=>{
 const executablePath=process.env.EDGE||(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':undefined);
 const browser=await chromium.launch({headless:true,executablePath,args:['--disable-background-networking']});
 try{
  await exercise(browser,'https://notebook.invalid/');
  await exercise(browser,pathToFileURL(script).href);
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
