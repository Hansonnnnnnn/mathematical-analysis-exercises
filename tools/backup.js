// Self-contained backups. Only the exact, uncompressed ZIP subset we write is
// accepted. No extracted paths, encrypted files, expansion or third-party code.
const Backup=(()=>{
 const panel='<section class="data" aria-label="Backups"><h2>Backups</h2>'+
  '<p class="note">Saved in this browser only. Before clearing data or changing devices, export a ZIP with solutions, drafts, attachments, marks and practice progress. Keep it private.</p>'+
  '<div class="actions"><button id="export-all">Export All Data</button><button id="import-all">Import All Data</button><input id="all-file" type="file" accept=".zip,application/zip" hidden></div>'+
  '<p class="note">Marks and practice only (JSON)</p><div class="actions"><button id="export">Export Data</button><button id="import">Import Data</button><input id="file" type="file" accept=".json,application/json" hidden></div>'+
  '<p id="import-note" class="note" role="status"></p></section>';
 const enc=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
 const maxFile=50*1024*1024, maxManifest=64*1024*1024, uid=/^[a-f0-9]{32}$/;
 const types=['image/png','image/jpeg','image/webp','application/pdf'];
 const crcTable=Uint32Array.from({length:256},(_,i)=>{
  for(let b=0;b<8;b++)i=(i>>>1)^((i&1)?0xedb88320:0);
  return i>>>0;
 });
 function check(ok,msg='Invalid or damaged Analysis backup. Nothing was imported.'){
  if(!ok)throw new Error(msg);
 }
 async function crc(blob){
  let v=-1;
  for(let i=0;i<blob.size;i+=1048576){
   const part=new Uint8Array(await blob.slice(i,i+1048576).arrayBuffer());
   for(let j=0;j<part.length;j++)v=(v>>>8)^crcTable[(v^part[j])&255];
  }
  return (v^-1)>>>0;
 }
 async function fileType(blob){
  check(blob.size>0&&blob.size<=maxFile,'Choose a nonempty file up to 50 MiB.');
  const b=new Uint8Array(await blob.slice(0,12).arrayBuffer());
  const sig=String.fromCharCode(...b);
  if(sig.startsWith('\x89PNG\r\n\x1a\n'))return types[0];
  if(sig.startsWith('\xff\xd8\xff'))return types[1];
  if(sig.startsWith('RIFF')&&sig.slice(8)==='WEBP')return types[2];
  if(sig.startsWith('%PDF-'))return types[3];
  throw Error('Unsupported file. Choose a PNG, JPEG, WebP or PDF.');
 }
 function download(blob,name){
  const a=document.createElement('a');
  const url=URL.createObjectURL(blob);
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 // ZIP32 local and central headers share the same method, timestamp and CRC.
 function header(name,length,sum,offset,central=false){
  const bytes=enc.encode(name),n=central?46:30;
  const d=new DataView(new ArrayBuffer(n+bytes.length)),k=central?6:0;
  d.setUint32(0,central?0x02014b50:0x04034b50,true);
  if(central){d.setUint16(4,20,true);d.setUint32(42,offset,true)}
  d.setUint16(4+k,20,true);d.setUint16(12+k,33,true);
  d.setUint32(14+k,sum,true);d.setUint32(18+k,length,true);d.setUint32(22+k,length,true);
  d.setUint16(26+k,bytes.length,true);
  const result=new Uint8Array(d.buffer);result.set(bytes,n);return result;
 }
 function end(count,bytes,start){
  const d=new DataView(new ArrayBuffer(22));
  d.setUint32(0,0x06054b50,true);d.setUint16(8,count,true);d.setUint16(10,count,true);
  d.setUint32(12,bytes,true);d.setUint32(16,start,true);return new Uint8Array(d.buffer);
 }
 const ext=type=>['png','jpg','webp','pdf'][types.indexOf(type)];
 const path=f=>'attachments/'+f.id+'.'+ext(f.type);
 const sourceKey=n=>byId.get(n).slice(2,5).join('|');
 function idsUsed(records,progress){
  return new Set([...records.map(r=>r.problem),...Object.keys(progress.flags).map(Number),...(progress.session?.ids||[])]);
 }
 function manifest(records,progress){
  return {format:'analysis-backup-v1',records,progress,sources:Object.fromEntries(Array.from(idsUsed(records,progress),n=>[n,sourceKey(n)]))};
 }
 function validate(m){
  check(m?.format==='analysis-backup-v1'&&Array.isArray(m.records)&&m.sources&&typeof m.sources==='object');
  const progress=parseState(m.progress);
  const ids=new Set(),files=new Map();
  const isId=x=>typeof x==='string'&&uid.test(x);
  for(const r of m.records){
   check(r&&validID(r.problem)&&isId(r.id)&&!ids.has(r.id)&&Number.isSafeInteger(r.rev)&&r.rev>0&&r.rev<Number.MAX_SAFE_INTEGER);
   check(typeof r.draft==='boolean'&&typeof r.title==='string'&&r.title.length<=200&&typeof r.text==='string'&&r.text.length<=200000);
   check([r.created,r.updated].every(t=>Number.isSafeInteger(t)&&t>0&&t<8640000000000000));
   check((r.baseId==null&&r.baseRev==null)||(r.draft&&isId(r.baseId)&&r.baseId!==r.id&&Number.isSafeInteger(r.baseRev)&&r.baseRev>0));
   check(Array.isArray(r.files)&&r.files.length<=100&&new Set(r.files.map(f=>f.id)).size===r.files.length);
   ids.add(r.id);
   for(const f of r.files){
    check(f&&isId(f.id)&&types.includes(f.type)&&Number.isSafeInteger(f.size)&&f.size>0&&f.size<=maxFile);
    check(typeof f.name==='string'&&f.name.length>0&&f.name.length<=255&&!/[\x00-\x1f\\\/]/.test(f.name));
    const old=files.get(f.id);check(!old||(old.type===f.type&&old.size===f.size));
    files.set(f.id,f);
   }
  }
  for(const n of idsUsed(m.records,progress))check(m.sources[n]===sourceKey(n),'This backup uses different exercise IDs. Nothing was imported.');
  check(files.size<65534);
  return {progress,files};
 }
 async function build(records,blobs,progress=JSON.parse(pack())){
  const m=manifest(records,progress),{files}=validate(m);
  const meta=new Blob([JSON.stringify(m)]);
  check(meta.size<=maxManifest,'The backup manifest exceeds 64 MiB.');
  const parts=[],central=[];
  let offset=0;
  async function add(name,body){
   check(offset+body.size+128<0xffffffff,'The backup exceeds the ZIP32 limit of 4 GiB.');
   const sum=await crc(body),h=header(name,body.size,sum,offset);
   parts.push(h,body);central.push(header(name,body.size,sum,offset,true));offset+=h.length+body.size;
  }
  await add('analysis.json',meta);
  for(const f of files.values()){
   const b=blobs.get(f.id);check(b?.size===f.size&&await fileType(b)===f.type,'An attachment is missing or unreadable.');
   await add(path(f),b);
  }
  const directory=new Blob(central);
  check(offset+directory.size+22<0xffffffff,'The backup exceeds the ZIP32 limit of 4 GiB.');
  return new Blob([...parts,directory,end(central.length,directory.size,offset)],{type:'application/zip'});
 }
 async function unpack(file){
  check(file.size>52&&file.size<=0xffffffff);
  let offset=0;const directory=[];
  async function verify(bytes){
   const got=new Uint8Array(await file.slice(offset,offset+bytes.length).arrayBuffer());
   check(got.length===bytes.length&&got.every((b,i)=>b===bytes[i]));offset+=bytes.length;
  }
  async function take(name,ref){
   const info=new DataView(await file.slice(offset,offset+30).arrayBuffer());
   check(info.byteLength===30);
   const sum=info.getUint32(14,true),size=info.getUint32(18,true);
   check(ref?size===ref.size:size<=maxManifest);
   directory.push(header(name,size,sum,offset,true));
   await verify(header(name,size,sum,offset));
   const body=file.slice(offset,offset+size,ref?.type||'application/json');offset+=size;
   check(body.size===size&&await crc(body)===sum);
   if(ref)check(await fileType(body)===ref.type);
   return body;
  }
  const body=await take('analysis.json');
  const m=JSON.parse(decoder.decode(await body.arrayBuffer()));
  const {files,progress}=validate(m),blobs=new Map();
  for(const f of files.values())blobs.set(f.id,await take(path(f),f));
  const start=offset;
  await verify(new Uint8Array(await new Blob(directory).arrayBuffer()));
  await verify(end(directory.length,offset-start,start));check(offset===file.size);
  return {records:m.records,blobs,progress};
 }
 // localStorage and IndexedDB cannot share one transaction. Stage the progress
 // as late as possible and restore the old value on abort unless another tab wrote.
 function stage(other){
  const raw=localStorage.getItem(KEY);
  const before=raw===null?{flags:{},session:null}:parseState(JSON.parse(raw));
  const flags={...before.flags};
  for(const [k,v] of Object.entries(other.flags)){
   const old=flags[k]||0;flags[k]=((v|old)&1)|((v&6)||(old&6));
  }
  const next=JSON.stringify({format:'analysis-marks-v1',flags,session:other.session||before.session});
  localStorage.setItem(KEY,next);
  return ()=>{
   if(localStorage.getItem(KEY)===next){
    if(raw==null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,raw);
   }
  };
 }
 let busy=false;
 function bind(){
  const note=$('import-note');
  const controls=['export-all','import-all','export','import'].map($);
  const disable=flag=>controls.forEach(b=>b.disabled=flag);
  disable(busy);
  async function run(file){
   if(busy)return;
   busy=true;disable(true);
   let message='';
   note.textContent=file?'Checking backup…':'Preparing backup…';
   try{
    if(!file){
     const {records,blobs}=await Notebook.snapshot();
     const zip=await build(records,blobs);
     download(zip,'analysis-'+new Date().toISOString().slice(0,10)+'.zip');
     message='Backup ready. Keep the downloaded ZIP in a safe place.';
    }else{
     const {records,blobs,progress}=await unpack(file);
     check(canSave,'Cannot save progress here. Enable site storage before importing.');
     if(!note.isConnected||!confirm('Merge '+records.length+' solutions and drafts, '+blobs.size+' attachments and '+Object.keys(progress.flags).length+' marks? Conflicting solutions are kept separately. Imported statuses take precedence.'+(progress.session?' The saved practice set will replace the current set.':'')))return;
     const stats=await Notebook.merge(records,blobs,()=>stage(progress));
     loadState();refreshMarks();
     message='Backup imported. '+stats.added+' added, '+stats.skipped+' already present.'+(stats.conflicts?' Conflicting copies were kept.':'');
     if(note.isConnected)route();
    }
   }catch(err){
    message=(file?'Import failed. ':'Export failed. ')+(err instanceof SyntaxError?'Invalid backup.':err.message||'Check available storage.');
   }finally{
    busy=false;disable(false);
    if($('import-note')){
     for(const key of ['import-all','export-all','import','export'])$(key).disabled=false;
     $('import-note').textContent=message;
    }else if(message)alert(message);
   }
  }
  $('export-all').onclick=()=>run(null);
  $('import-all').onclick=()=>$('all-file').click();
  $('all-file').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)run(file)};
 }
 return {panel,bind,download,build,fileType,unpack};
})();
