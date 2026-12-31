// Private, origin-local solutions. Only the public record fields leave this module.
const Notebook=(()=>{
 const DB='mathematical-analysis-exercises.notebook.v1';
 const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
 let connection;
 function open(){
  if(connection)return connection;
  connection=new Promise((resolve,reject)=>{
   const request=indexedDB.open(DB,1);
   let blocked=false;
   request.onupgradeneeded=()=>{
    const db=request.result;
    const records=db.createObjectStore('records',{keyPath:'id'});
    records.createIndex('problem','problem');
    records.createIndex('fileIds','fileIds',{multiEntry:true});
    records.createIndex('forkOf','forkOf');
    const files=db.createObjectStore('files',{keyPath:'id'});
    files.createIndex('collision',['originalId','digest']);
   };
   request.onerror=()=>reject(request.error);
   request.onblocked=()=>{
    blocked=true;
    reject(Error('Close other tabs of this site, then retry.'));
   };
   request.onsuccess=()=>{
    const db=request.result;
    if(blocked){db.close();return}
    db.onversionchange=()=>{connection=null;db.close()};
    db.onclose=()=>{connection=null};
    resolve(db);
   };
  }).catch(error=>{connection=null;throw error});
  return connection;
 }
 const read=request=>new Promise((resolve,reject)=>{
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
 // Never wait for file reads, hashing, timers or UI inside the transaction.
 // A request's success does not guarantee a successful commit (e.g. quota).
 async function run(mode,work,stageProgress){
  const db=await open();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(['records','files'],mode,mode==='readwrite'?{durability:'strict'}:undefined);
   let result,failure,undo;
   tx.oncomplete=()=>resolve(result);
   tx.onabort=()=>{
    try{if(undo)undo()}catch(error){reject(Error('Import failed and progress could not be restored.',{cause:error}));return}
    reject(failure||tx.error||Error('Notebook transaction aborted.'));
   };
   (async()=>{
    try{
     result=await work(tx.objectStore('records'),tx.objectStore('files'));
     if(stageProgress){
      const rollback=stageProgress();
      if(rollback!=null&&typeof rollback!=='function')throw Error('Expected a synchronous rollback function.');
      undo=rollback;
     }
    }catch(error){
     failure=error;
     try{tx.abort()}catch{/* Already aborted by a failed request. */}
    }
   })();
  });
 }
 const probe=()=>run('readwrite',async(_,files)=>{
  const id=uid();
  await read(files.add({id,blob:new Blob(['1'])}));
  await read(files.delete(id));
  return true;
 });
 function copy(r){
  const {id,problem,title,text,created,updated,rev,draft,baseId=null,baseRev=null}=r;
  const files=r.files.map(({id,name,type,size})=>({id,name,type,size}));
  return {id,problem,title,text,files,created,updated,rev,draft,baseId,baseRev};
 }
 const key=x=>typeof x==='string'&&x.length>0;
 const revision=x=>Number.isSafeInteger(x)&&x>=0;
 function checked(input){
  const r=copy(input);
  if(!key(r.id)||!validID(r.problem)||typeof r.title!=='string'||typeof r.text!=='string'||
     !revision(r.created)||!revision(r.updated)||!revision(r.rev)||typeof r.draft!=='boolean'||
     !(r.baseId===null&&r.baseRev===null||r.draft&&key(r.baseId)&&r.baseId!==r.id&&revision(r.baseRev)&&r.baseRev>0)||
     r.files.some(f=>!key(f.id)||!key(f.name)||typeof f.type!=='string'||!revision(f.size))||
     new Set(r.files.map(f=>f.id)).size!==r.files.length)throw Error('Invalid solution record.');
  return r;
 }
 function stored(r,forkOf){
  return {...r,fileIds:r.files.map(f=>f.id),forkOf};
 }
 const list=problem=>run('readonly',async records=>{
  const rows=await read(records.index('problem').getAll(problem));
  return rows.map(copy).sort((a,b)=>b.updated-a.updated||a.id.localeCompare(b.id));
 });
 const problems=()=>run('readonly',records=>new Promise((resolve,reject)=>{
  const ids=[],request=records.index('problem').openKeyCursor(null,'nextunique');
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
   const cursor=request.result;
   if(!cursor){resolve(ids);return}
   ids.push(cursor.key);
   cursor.continue();
  };
 }));
 const file=id=>run('readonly',async(_,files)=>(await read(files.get(id)))?.blob);
 const snapshot=()=>run('readonly',async(records,files)=>{
  const [rows,attachments]=await Promise.all([read(records.getAll()),read(files.getAll())]);
  const blobs=new Map(attachments.map(f=>[f.id,f.blob]));
  for(const r of rows)for(const f of r.files){
   if(blobs.get(f.id)?.size!==f.size)throw Error('Cannot back up a missing attachment.');
  }
  return {records:rows.map(copy),blobs};
 });
 // Attachments are immutable. A backup can reuse an existing ID for different
 // bytes, including a same-size, same-name file. Hash new bytes before opening
 // the transaction and reuse the remapped ID on subsequent restores.
 const digests=new WeakMap();
 async function prepare(rows,input,allRequired){
  const incoming=new Map(input),meta=new Map(),ready=new Map();
  for(const r of rows)for(const f of r.files){
   const previous=meta.get(f.id);
   if(previous&&(previous.type!==f.type||previous.size!==f.size||previous.name!==f.name))
    throw Error('Inconsistent attachment metadata.');
   meta.set(f.id,f);
  }
  for(const [id,f] of meta){
   if(!allRequired&&!incoming.has(id))continue;
   const blob=incoming.get(id);
   if(!(blob instanceof Blob)||blob.size!==f.size||blob.type&&blob.type!==f.type)throw Error('Missing or invalid attachment.');
   let hash=digests.get(blob);
   if(!hash){
    if(!crypto.subtle)throw Error('Open this site over HTTPS to save attachments.');
    const bytes=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
    hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
    digests.set(blob,hash);
   }
   ready.set(id,{id,name:f.name,blob:blob.slice(0,blob.size,f.type),digest:JSON.stringify([hash,f.type,f.name])});
  }
  return {ready,meta};
 }
 async function attach(files,rows,{ready,meta}){
  const remap=new Map();
  for(const [id,f] of meta){
   const old=await read(files.get(id)),item=ready.get(id);
   if(!item){
    if(old?.blob.size!==f.size||old.blob.type!==f.type||old.name!==f.name)
     throw Error('Attachment no longer available. Please reattach it.');
   }else if(old?.digest!==item.digest){
    const matches=await read(files.index('collision').getAllKeys([id,item.digest]));
    let next=matches.find(k=>!meta.has(k));
    if(!next&&!old){
     await read(files.add(item));
    }else if(!next){
     next=uid();
     await read(files.add({...item,id:next,originalId:id}));
    }
    if(next)remap.set(id,next);
   }
  }
  if(remap.size)for(const row of rows)for(const f of row.files)f.id=remap.get(f.id)||f.id;
 }
 async function collect(records,files,oldRows){
  const ids=new Set(oldRows.flatMap(r=>r.files.map(f=>f.id)));
  const refs=records.index('fileIds');
  for(const id of ids)if(!await read(refs.count(id)))await read(files.delete(id));
 }
 async function save(input,blobs,publish=false){
  // Copy before the first await, so edits during a save cannot mutate it.
  const r=checked(input);
  if(!r.draft)throw Error('Only a draft can be saved.');
  const prepared=await prepare([r],blobs,false);
  return run('readwrite',async(records,files)=>{
   const prior=await read(records.get(r.id));
   const ownsDraft=prior&&prior.draft&&prior.problem===r.problem&&prior.rev===r.rev&&
     prior.baseId===r.baseId&&prior.baseRev===r.baseRev;
   const base=r.baseId&&await read(records.get(r.baseId));
   const conflict=!!((prior?!ownsDraft:r.rev!==0)||
     (r.baseId&&(!base||base.draft||base.problem!==r.problem||base.rev!==r.baseRev)));
   const replace=publish&&!conflict&&base;
   const current=replace||(!conflict&&ownsDraft&&prior);
   const record={
    ...r,id:current?current.id:conflict?uid():r.id,rev:current?current.rev+1:1,
    created:current?current.created:r.created,updated:Date.now(),draft:!publish,
    baseId:publish||conflict?null:r.baseId,baseRev:publish||conflict?null:r.baseRev
   };
   if(!revision(record.rev)||record.rev===Number.MAX_SAFE_INTEGER)throw Error('Invalid solution revision.');
   await attach(files,[record],prepared);
   const oldRows=[];
   if(ownsDraft&&record.id!==prior.id){
    await read(records.delete(prior.id));
    oldRows.push(prior);
   }
   if(current){
    await read(records.put(stored(record,current.forkOf)));
    oldRows.push(current);
   }else await read(records.add(stored(record)));
   await collect(records,files,oldRows);
   return {record,conflict};
  });
 }
 async function remove(input){
  const {id,problem,draft,rev}=input;
  return run('readwrite',async(records,files)=>{
   const row=await read(records.get(id));
   if(!row||row.problem!==problem||row.draft!==draft||row.rev!==rev)
    throw Error('This solution changed or was removed. Reload before deleting.');
   await read(records.delete(id));
   await collect(records,files,[row]);
  });
 }
 async function merge(input,blobs,stageProgress){
  const rows=input.map(checked);
  if(rows.some(r=>!r.rev)||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Invalid solution IDs or revisions.');
  const prepared=await prepare(rows,blobs,true);
  return run('readwrite',async(records,files)=>{
   const stats={added:0,skipped:0,conflicts:0},bases=new Map();
   await attach(files,rows,prepared);
   // Restore saved versions before drafts. Never let an imported draft point
   // at an unrelated local version simply because the two IDs coincide.
   for(const r of rows.sort((a,b)=>Number(a.draft)-Number(b.draft))){
    if(r.baseId){
     const base=bases.get(r.baseId);
     if(base&&base.problem===r.problem)r.baseId=base.id;
     // Keep a dangling reference unchanged on archive round trips. Publishing
     // will fork if its base is gone. Detach when a different local row exists.
     else if(await read(records.get(r.baseId)))r.baseId=r.baseRev=null;
    }
    const original=r.id,local=await read(records.get(original));
    const same=row=>JSON.stringify({...copy(row),id:original})===JSON.stringify(r);
    let match=local&&same(local)?local:null;
    if(!match)match=(await read(records.index('forkOf').getAll(original))).find(same);
    if(match){
     r.id=match.id;
     stats.skipped++;
    }else{
     if(local){r.id=uid();stats.conflicts++}
     await read(records.add(stored(r,local?original:undefined)));
     stats.added++;
    }
    if(!r.draft)bases.set(original,r);
   }
   return stats;
  },stageProgress);
 }
 return Object.freeze({uid,probe,list,problems,file,save,remove,snapshot,merge});
})();
