const Solutions=(()=>{
 let editor=null,urls=new Set();
 const macros={'\\R':'\\mathbb{R}','\\N':'\\mathbb{N}','\\Z':'\\mathbb{Z}','\\Q':'\\mathbb{Q}','\\C':'\\mathbb{C}'};
 const date=t=>new Date(t).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'});
 const bytes=n=>n>=1048576?(n/1048576).toFixed(1)+' MiB':Math.max(1,Math.ceil(n/1024))+' KiB';
 const node=(tag,parent,cls='',text='')=>{
  const el=document.createElement(tag);el.className=cls;el.textContent=text;parent.append(el);return el;
 };
 function button(parent,cls,text,action){
  const b=node('button',parent,cls,text);b.type='button';b.onclick=action;return b;
 }
 // Only KaTeX output is markup. User text, filenames and parsing errors are text nodes.
 function render(parent,text){
  parent.replaceChildren();
  let start=0,i=0,failed=false,count=0;
  const plain=s=>parent.append(document.createTextNode(s));
  while(i<text.length){
   if(text[i]==='\\'&&text[i+1]==='$'){plain(text.slice(start,i)+'$');i+=2;start=i;continue}
   if(text[i]!=='$'){i++;continue}
   const display=text[i+1]==='$',sep=display?'$$':'$',begin=i+sep.length;
   let j=begin;
   while(j<text.length&&!text.startsWith(sep,j))j+=text[j]==='\\'?2:1;
   if(j>=text.length){failed=true;break}
   plain(text.slice(start,i));
   const raw=text.slice(begin,j);start=j+sep.length;
   try{
    if(!raw.trim()||raw.length>8000||++count>400)throw Error();
    const markup=katex.renderToString(raw,{displayMode:display,output:'mathml',trust:false,strict:'ignore',
      throwOnError:true,maxSize:20,maxExpand:500,macros:{...macros}});
    node('span',parent,display?'display':'inline').innerHTML=markup;
   }catch{
    failed=true;node('span',parent,'invalid',text.slice(i,start));
   }
   i=start;
  }
  plain(text.slice(start));
  if(failed)node('p',parent,'note','Some math could not be rendered. Your original input is preserved.');
 }
 function release(container){
  for(const a of container.querySelectorAll('a[data-local]'))if(urls.delete(a.href))URL.revokeObjectURL(a.href);
 }
 function cleanup(){
  for(const url of urls)URL.revokeObjectURL(url);
  urls.clear();
 }
 async function fileView(f,parent,blob,remove){
  const row=node('div',parent,'file'),line=node('div',row,'actions');
  const name=node('span',line,'note',f.name+' · '+bytes(f.size));
  if(remove)button(line,'remove-file','Remove',remove);
  try{
   const body=blob||await Notebook.file(f.id);
   if(!body||body.size!==f.size)throw Error();
   if(!row.isConnected)return;
   const url=URL.createObjectURL(body);urls.add(url);
   const link=node('a',line,'','Download');
   const suffix={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','application/pdf':'pdf'}[f.type];
   const safeName=f.name.replace(/[\u202a-\u202e\u2066-\u2069]/g,'');
   link.href=url;link.download=safeName.toLowerCase().endsWith('.'+suffix)||suffix==='jpg'&&/\.jpeg$/i.test(safeName)?safeName:safeName+'.'+suffix;link.dataset.local='';
   if(f.type==='application/pdf'){
    const open=node('a',line,'','Open PDF');
    open.href=url;open.target='_blank';open.rel='noopener noreferrer';
   }else{
    const image=node('img',row);image.alt=f.name;image.loading='lazy';image.src=url;
    image.onerror=()=>{image.remove();name.append(' · Preview unavailable')};
   }
  }catch{name.append(' · File unavailable')}
 }
 function mount(problem,token){
  const area=node('section',app.querySelector('article'),'solutions');
  area.setAttribute('aria-label','Personal solutions');
  area.innerHTML='<div class="actions"><button id="write-solution">Write Solution</button><button id="show-solutions" aria-expanded="false" aria-controls="history">Show Solutions</button></div>'+
   '<p class="note" role="status" id="solution-msg"></p><div class="drafts" id="drafts" hidden></div><div id="editor" hidden></div><div id="history" hidden></div>';
  const write=$('write-solution'),show=$('show-solutions'),msg=$('solution-msg'),historyBox=$('history'),drafts=$('drafts'),box=$('editor');
  const live=()=>ticket===token&&area.isConnected;
  let entries=[],generation=0;
  function display(open){
   release(historyBox);historyBox.replaceChildren();historyBox.hidden=!open;
   show.setAttribute('aria-expanded',String(open));
   show.textContent=(open?'Hide':'Show')+' Solutions ('+entries.length+')';
   if(!open)return;
   if(!entries.length)node('p',historyBox,'note','No saved solutions yet.');
   entries.forEach((r,i)=>{
    const el=node('section',historyBox,'entry');
    node('h3',el,'',r.title||'Solution '+(entries.length-i));
    node('div',el,'note',date(r.updated));
    render(node('div',el,'answer'),r.text);
    for(const f of r.files)fileView(f,el);
    const controls=node('div',el,'actions');
    button(controls,'edit-solution','Edit',()=>start(r));
    button(controls,'delete-solution','Delete',()=>del(r));
   });
  }
  async function del(r){
   if(editor||!confirm(r.draft?'Discard this draft and its attachments?':'Delete this solution and its attachments?'))return;
   try{await Notebook.remove(r);if(live())refresh(!historyBox.hidden)}
   catch(e){if(live())msg.textContent='Delete failed. '+e.message}
  }
  async function refresh(open=false){
   const seq=++generation;
   try{
    const rows=await Notebook.list(problem);
    if(!live()||seq!==generation)return;
    entries=rows.filter(r=>!r.draft);
    drafts.replaceChildren();
    for(const r of rows.filter(r=>r.draft)){
     const row=node('div',drafts,'actions');
     button(row,'resume-draft','Resume draft',()=>start(r));
     node('span',row,'note',date(r.updated));
     button(row,'discard-draft','Discard',()=>del(r));
    }
    drafts.hidden=!!editor||!drafts.childElementCount;
    display(open&&!editor);
   }catch{
    if(live())msg.textContent='Local solutions unavailable. Enable site storage or download your work before leaving.';
   }
  }
  function start(initial){
   if(editor||!live())return;
   display(false);write.parentElement.hidden=true;
   drafts.hidden=true;box.hidden=false;msg.textContent='';
   const close=(message='')=>{
    if(!live())return;
    write.parentElement.hidden=false;
    release(box);box.replaceChildren();box.hidden=true;
    msg.textContent=message;refresh();
   };
   editor=edit(problem,box,initial,close);
  }
  write.onclick=()=>start(null);
  show.onclick=()=>{if(historyBox.hidden)refresh(true);else display(false)};
  // Avoid starting stale reads when multiple routes render in the same tick.
  queueMicrotask(()=>{if(live()&&!editor)refresh()});
 }
 function edit(problem,box,initial,close){
  const now=Date.now();
  let record=initial?.draft?initial:{
   id:Notebook.uid(),problem,rev:0,draft:true,title:initial?.title||'',text:initial?.text||'',files:initial?.files||[],
   created:now,updated:now,baseId:initial?.id||null,baseRev:initial?.rev||null
  };
  const files=[...record.files],blobs=new Map();
  let version=0,persisted=0,timer,pending=Promise.resolve(),reading=Promise.resolve(),fileWork=0,closing=null,conflict=false;
  // Keep Blob handles while editing so a concurrent delete cannot orphan the
  // proof in this tab. Only newly added files need to copy bytes from disk.
  if(files.length)reading=Promise.all(files.map(async f=>{
   try{
    const blob=await Notebook.file(f.id);
    if(blob&&files.includes(f))blobs.set(f.id,blob);
   }catch{/* Saving will report any missing attachment and preserve the draft. */}
  }));
  box.innerHTML='<fieldset><legend class="note">Only in this browser. Back up your work in My Problems.</legend>'+
   '<label class="field" for="solution-title">Title (optional)</label><input id="solution-title" type="text" maxlength="200" autocomplete="off">'+
   '<label class="field" for="solution-text">Solution</label><textarea rows="9" id="solution-text" maxlength="200000" spellcheck="false" placeholder="Write a proof or paste a screenshot."></textarea>'+
   '<p class="note">Use $…$ for inline math and $$…$$ for display math. PNG, JPEG, WebP or PDF up to 50 MiB each.</p>'+
   '<div class="actions tools"><button id="solution-preview" aria-expanded="false" aria-controls="preview-content">Preview</button><button id="attach-files">Attach Files</button>'+
   '<input id="solution-files" type="file" accept="image/png,image/jpeg,image/webp,application/pdf" multiple hidden></div>'+
   '<div id="preview-content" class="answer" hidden></div><div id="solution-attachments"></div><p class="note" id="file-note" role="status"></p>'+
   '<div id="solution-status" role="status"></div><div class="actions"><button class="primary" id="save-solution">Save Solution</button><button id="cancel-solution" title="Close and keep the draft">Cancel</button>'+
   '<button id="rescue" hidden>Download draft</button><button id="abandon" hidden>Discard unsaved changes</button></div></fieldset>';
  const title=$('solution-title'),body=$('solution-text'),fileInput=$('solution-files'),filesBox=$('solution-attachments'),
   note=$('file-note'),status=$('solution-status'),preview=$('solution-preview'),view=$('preview-content'),
   fieldset=box.querySelector('fieldset'),rescue=$('rescue'),abandon=$('abandon');
  title.value=record.title;body.value=record.text;
  const snapshot=()=>({...record,files:[...files],title:title.value,text:body.value,updated:Date.now()});
  function state(message,error=false){
   status.textContent=message;status.toggleAttribute('data-error',error);rescue.hidden=abandon.hidden=!error;
  }
  function dirty(){return persisted!==version||fileWork>0}
  function changed(){
   version++;state('Saving…');clearTimeout(timer);
   timer=setTimeout(()=>save(false),400);
  }
  function save(publish){
   clearTimeout(timer);
   pending=pending.then(async()=>{
    if(!publish&&persisted===version)return true;
    const n=version,copy=snapshot();
    if(publish&&!copy.text.trim()&&!copy.files.length){state('Write a solution or attach a file first.');return false}
    try{
     await reading;
     const result=await Notebook.save(copy,blobs,publish);
     persisted=n;record=result.record;conflict||=result.conflict;
     if(version===n)state((publish?'Saved.':'Draft saved.')+(conflict?' A concurrent edit was kept separately.':''));
     return true;
    }catch(e){
     state('Save failed. '+(e.name==='QuotaExceededError'?'Storage is full.':e.message)+' Download your draft before leaving.',true);
     return false;
    }
   });
   return pending;
  }
  function finish(publish){
   if(closing)return closing;
   fieldset.disabled=true;
   closing=(async()=>{
    await reading;
    if(!await save(publish)){fieldset.disabled=false;closing=null;return false}
    editor=null;
    close((publish?'Solution saved.':persisted?'Draft saved.':'')+(conflict?' A concurrent edit was kept separately.':''));
    return true;
   })();
   return closing;
  }
  function attachments(){
   release(filesBox);filesBox.replaceChildren();
   for(const f of files)fileView(f,filesBox,blobs.get(f.id),()=>{
    files.splice(files.indexOf(f),1);blobs.delete(f.id);attachments();changed();
   });
  }
  function add(incoming){
   if(!incoming.length||closing)return;
   fileWork++;note.textContent='Checking files…';
   reading=reading.then(async()=>{
    let failures=[];
    for(const file of incoming){
     if(files.length>=100){failures.push('Up to 100 files per solution.');break}
     try{
      const type=await Backup.fileType(file);
      const f={id:Notebook.uid(),name:file.name.replace(/[\x00-\x1f\\\/]/g,'_').slice(0,255)||'attachment',size:file.size,type};
      // Freeze a private copy even if the selected file later moves.
      const blob=new Blob([await file.arrayBuffer()],{type});
      blobs.set(f.id,blob);files.push(f);changed();
     }catch(e){failures.push(file.name+' — '+e.message)}
    }
    fileWork--;attachments();note.textContent=failures.join(' ');
   });
  }
  function hidePreview(){
   view.hidden=true;preview.textContent='Preview';preview.setAttribute('aria-expanded','false');
  }
  body.oninput=()=>{hidePreview();changed()};title.oninput=changed;
  preview.onclick=()=>{
   if(!view.hidden)return hidePreview();
   render(view,body.value);view.hidden=false;preview.textContent='Hide Preview';preview.setAttribute('aria-expanded','true');
  };
  $('attach-files').onclick=()=>fileInput.click();
  fileInput.onchange=()=>{add([...fileInput.files]);fileInput.value=''};
  body.onpaste=e=>{
   const pasted=Array.from(e.clipboardData?.files||[]);
   if(pasted.length){e.preventDefault();add(pasted)}
  };
  $('save-solution').onclick=()=>finish(true);
  $('cancel-solution').onclick=()=>finish(false);
  rescue.onclick=async()=>{
   const r=snapshot();r.rev=Math.max(1,r.rev);
   try{
    const copies=new Map(blobs);
    for(const f of files)if(!copies.has(f.id))copies.set(f.id,await Notebook.file(f.id));
    Backup.download(await Backup.build([r],copies,{format:'analysis-marks-v1',flags:{},session:null}),'draft-'+id(problem)+'.zip');
   }catch{
    Backup.download(new Blob([r.title+'\n\n'+r.text],{type:'text/plain'}),'draft-'+id(problem)+'.txt');
    state('Downloaded text only. Save attachments separately before leaving.',true);
   }
  };
  abandon.onclick=async()=>{
   if(!confirm('Discard unsaved changes and keep the last saved version?'))return;
   fieldset.disabled=true;await reading;clearTimeout(timer);await pending;editor=null;close('Editor closed.');
  };
  if(!initial&&!files.length)Notebook.probe().catch(()=>{
   if(body.isConnected&&!version)state('Local storage is unavailable. Download your draft before leaving.',true);
  });
  attachments();body.focus();
  return {dirty,finish,flush:()=>{if(!closing&&dirty())save(false)}};
 }
 window.addEventListener('beforeunload',e=>{
  if(editor?.dirty()){editor.flush();e.preventDefault();e.returnValue=''}
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)editor?.flush()});
 return {mount,cleanup,editing:()=>!!editor,leave:()=>editor.finish(false)};
})();
