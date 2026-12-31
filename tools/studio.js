// One textarea throughout all modes. Resizing, reading the exercise and
// showing a preview never re-create the input or reset the undo stack.
const Studio=(()=>{
 const key='analysis.studio.preferences.v1';
 function read(){
  const prefs={smart:true,operators:false,follow:true,preview:true,panel:true};
  try{
   const config=JSON.parse(localStorage.getItem(key));
   for(const k of Object.keys(prefs))if(typeof config?.[k]==='boolean')prefs[k]=config[k];
  }catch{/* Editing works with site storage disabled. */}
  return prefs;
 }
 const paths={
  toolbox:'M3 4h18v16H3z M10 4v16 M6 8h1 M6 12h1 M6 16h1',
  preview:'M2 12Q12-3 22 12Q12 27 2 12Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  focus:'M9 4H4v5 M15 4h5v5 M9 20H4v-5 M15 20h5v-5',
  restore:'M4 9h5V4 M20 9h-5V4 M4 15h5v5 M20 15h-5v5',
  settings:'M4 6h5m4 0h7M4 12h10m4 0h2M4 18h2m4 0h10 M13 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M10 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  attach:'M20 11l-8.2 8.2a5.5 5.5 0 0 1-7.8-7.8l9-9a3.8 3.8 0 0 1 5.4 5.4L9 17.2a2 2 0 0 1-2.8-2.8l8.6-8.6',
  close:'M6 6l12 12M18 6L6 18',
  keyboard:'M2 5h20v14H2z M5 9h.2 M8.5 9h.2 M12 9h.2 M15.5 9h.2 M19 9h.2 M5 12h.2 M8.5 12h.2 M12 12h.2 M15.5 12h.2 M19 12h.2 M8 15.5h8',
  book:'M12 6v14M2 4q5-1 10 2 5-3 10-2v14q-5-1-10 2-5-3-10-2z',
  left:'M19 12H5m6-6-6 6 6 6',right:'M5 12h14m-6-6 6 6-6 6'
 };
 const icon=name=>'<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
 const options='<dialog id="studio-settings" aria-labelledby="settings-title">'+
  '<header><h2 id="settings-title">Editor settings</h2><button id="close-settings" aria-label="Close settings">'+icon('close')+'</button></header>'+
  '<label><input type="checkbox" id="smart-input">Smart input</label><p>Suggest commands, expand shortcuts and pair brackets as you type. Toolbox buttons work either way.</p>'+
  '<label><input type="checkbox" id="operator-input">Operator shortcuts</label><p>In math, convert sequences like <code>-&gt;</code>, <code>&lt;=</code> and <code>!=</code> to LaTeX.</p>'+
  '<label><input type="checkbox" id="follow-scroll">Follow the editor</label><p>Scroll the preview as you scroll your solution.</p>'+
  '<h3>Keyboard shortcuts</h3><dl>'+
  '<dt>Inline or display math</dt><dd><kbd>$</kbd> or <kbd>$$</kbd></dd>'+
  '<dt>Choose a command</dt><dd><kbd>↑</kbd> <kbd>↓</kbd> <kbd>Tab</kbd></dd>'+
  '<dt>Next or previous field</dt><dd><kbd>Tab</kbd> / <kbd>Shift</kbd> + <kbd>Tab</kbd></dd>'+
  '<dt>Dismiss suggestions</dt><dd><kbd>Esc</kbd></dd>'+
  '<dt>Save solution</dt><dd><kbd>Ctrl</kbd> or <kbd>⌘</kbd> + <kbd>Enter</kbd></dd></dl>'+
  '<p>Inside math, type <code>ff</code>, <code>limn</code>, <code>eps</code> or <code>RR</code>, then press Tab. Find more shortcuts in the toolbox.</p>'+
  '<p>Select text before inserting a fraction to use it as the numerator. Click a formula in the preview to edit its source.</p>'+
  '<p>Attachments can be PNG, JPEG, WebP or PDF, up to 50 MiB each. Save a backup from My Problems before switching browsers.</p></dialog>';
 const guide='<dialog id="shortcut-guide" aria-labelledby="guide-title">'+
  '<header><h2 id="guide-title">Math shortcuts</h2><button id="close-guide" aria-label="Close shortcuts">'+icon('close')+'</button></header>'+
  '<p>Inside math, type a shortcut and press Tab. Choose a row to insert it here.</p>'+
  '<input type="search" id="guide-search" aria-label="Find a shortcut" placeholder="Search names, commands or shortcuts" autocomplete="off" spellcheck="false">'+
  '<div id="guide-list"></div><p><kbd>Tab</kbd> Next field &nbsp; <kbd>Shift + Tab</kbd> Previous field &nbsp; <kbd>Esc</kbd> Close</p></dialog>';
 const template=problem=>'<fieldset class="studio" aria-label="Solution editor">'+
  '<div class="desk-header"><div class="desk-name"><button id="reference-toggle" aria-expanded="false" aria-controls="reference" hidden>'+icon('book')+' Problem '+id(problem)+'</button>'+
  '<input type="text" id="solution-title" maxlength="200" autocomplete="off" aria-label="Solution title" placeholder="Solution title (optional)"></div>'+
  '<div class="desk-switches">'+
  '<button id="toggle-toolbox" aria-controls="math-toolbox">'+icon('toolbox')+'Toolbox</button>'+
  '<button id="solution-preview" aria-controls="preview-pane" title="Toggle live preview">'+icon('preview')+'Preview</button>'+
  '<button id="toggle-focus" aria-pressed="false" title="Focus mode">'+icon('focus')+'Focus</button>'+
  '<button id="editor-options" aria-label="Editor settings and shortcuts" title="Editor settings and shortcuts" aria-haspopup="dialog">'+icon('settings')+'</button></div></div>'+
  '<div id="reference" hidden></div>'+
  '<div class="desk-grid">'+
  '<div id="tool-shade" hidden></div><aside id="math-toolbox" aria-label="Math toolbox" hidden></aside>'+
  '<section class="desk-pane write-pane"><div class="pane-head"><label for="solution-text">Write</label>'+
  '<div id="slot-controls" hidden><button id="prev-slot" aria-label="Previous field" title="Previous field (Shift + Tab)">'+icon('left')+'</button>'+
  '<button id="next-slot" title="Next field (Tab)">Next '+icon('right')+'</button></div>'+
  '<div class="math-actions"><button id="insert-inline" title="Insert inline math ($…$)" aria-label="Insert inline math"><span>$</span> Inline</button>'+
  '<button id="insert-display" title="Insert display math ($$…$$)" aria-label="Insert display math"><span>$$</span> Display</button></div></div>'+
  '<div class="write-body"><textarea id="solution-text" rows="10" maxlength="200000" spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" placeholder="Write your proof or paste an image…"></textarea></div></section>'+
  '<section id="preview-pane" class="desk-pane"><div class="pane-head"><span>Live preview</span><button id="math-issue" hidden></button></div>'+
  '<div id="preview-content" tabindex="0" role="region" aria-label="Rendered solution" class="answer"></div></section>'+
  '</div><div class="desk-bottom"><div class="desk-extras">'+
  '<button id="attach-files">'+icon('attach')+'Attach Files</button><input id="solution-files" type="file" accept="image/png,image/jpeg,image/webp,application/pdf" multiple hidden>'+
  '<button id="keyboard-help" title="Find a shortcut (Ctrl / ⌘ + /)" aria-label="Keyboard shortcuts" aria-haspopup="dialog">'+icon('keyboard')+'<span>Shortcuts</span></button></div>'+
  '<div id="solution-status" role="status"></div><div class="desk-done">'+
  '<button id="cancel-solution" title="Close and keep the draft">Cancel</button><button class="primary" id="save-solution" title="Save Solution (Ctrl / ⌘ + Enter)">Save Solution</button></div></div>'+
  '<div id="editor-notice" role="status" class="note"></div><div class="actions"><button id="rescue" hidden>Download draft</button>'+
  '<button id="abandon" hidden>Discard unsaved changes</button></div>'+
  '<p class="note" id="file-note" role="status"></p><div id="solution-attachments"></div>'+
  '<p class="desk-foot">Saved in this browser only. Back up your work in My Problems.</p>'+options+guide+'</fieldset>';
 function setupGuide(insert,restore){
  const dialog=$('shortcut-guide'),search=$('guide-search'),list=$('guide-list');
  const rows=[];
  function filter(){
   const query=search.value.toLowerCase().trim().split(/\s+/);
   let hits=0;
   for(const row of rows){
    row.el.hidden=!query.every(q=>row.terms.includes(q));if(!row.el.hidden)hits++;
   }
   list.classList.toggle('no-hits',!hits);list.scrollTop=0;
  }
  function open(){
   if(!rows.length){
    for(const item of Toolbox.items){
     if(item.mode)continue;
     const el=document.createElement('button');
     const code=document.createElement('kbd'),name=document.createElement('span'),cmd=document.createElement('code');
     code.textContent=item.key;name.textContent=item.name;
     cmd.textContent=item.command||item.tex.replace(/[«»]/g,'');
     el.type='button';el.append(code,name,cmd);el.title=cmd.textContent;
     el.onclick=()=>{dialog.close();insert(item)};
     list.append(el);
     rows.push({el,terms:[item.group,item.tags,item.key,item.name,item.tex,item.command].join(' ').toLowerCase()});
    }
   }
   search.value='';dialog.showModal();search.focus();filter();
  }
  search.oninput=filter;
  search.onkeydown=e=>{
   if(e.isComposing||e.keyCode===229)return;
   const first=list.querySelector('button:not([hidden])');
   if(e.key==='Enter'){e.preventDefault();first?.click()}
   if(e.key==='ArrowDown'){e.preventDefault();first?.focus()}
  };
  $('close-guide').onclick=()=>dialog.close();
  dialog.onclick=e=>{
   if(e.target!==dialog)return;
   const r=dialog.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  };
  dialog.onclose=restore;
  return {open,dialog};
 }
 function mount(box,problem){
  const prefs=read(),abort=new AbortController(),opts={signal:abort.signal};
  const input=$('solution-text'),view=$('preview-content'),studio=box.querySelector('.studio');
  const preview=$('solution-preview'),tool=$('toggle-toolbox'),panel=$('math-toolbox'),shade=$('tool-shade');
  const settings=$('studio-settings'),smart=$('smart-input'),operators=$('operator-input'),follow=$('follow-scroll');
  const focus=$('toggle-focus'),ref=$('reference-toggle'),original=$('reference'),notice=$('editor-notice');
  const compact=matchMedia('(max-width:1099px)');
  let typing,toolbox,proof,disposed=false,noticeTimer,focusMode=false;
  const persist=()=>{try{localStorage.setItem(key,JSON.stringify(prefs))}catch{/* Session only. */}};
  const say=msg=>{
   clearTimeout(noticeTimer);notice.textContent=msg;
   if(msg)noticeTimer=setTimeout(()=>notice.textContent='',5000);
  };
  const active=()=>box.isConnected&&!disposed&&!studio.disabled;
  const returnToInput=()=>{if(active())input.focus({preventScroll:true})};
  const shortcuts=setupGuide(item=>typing?.insert(item),returnToInput);
  // On mobile the software keyboard can cover much of the layout viewport.
  // Keep the toolbox and the source line visible within the visual viewport.
  function viewport(event){
   const v=window.visualViewport;
   if(!v||v.scale!==1)return;
   const keyboard=innerHeight-v.height>100&&compact.matches;
   studio.classList.toggle('with-keyboard',keyboard);
   studio.style.setProperty('--usable',Math.floor(v.height)+'px');
   studio.style.setProperty('--visible-top',Math.floor(v.offsetTop)+'px');
   if(event?.type==='resize'&&keyboard&&document.activeElement===input&&panel.hidden){
    const rect=input.getBoundingClientRect();
    if(rect.top<v.offsetTop+8||rect.bottom>v.offsetTop+v.height-20)
     input.closest('.desk-grid').scrollIntoView({block:'start'});
   }
  }
  viewport();
  window.visualViewport?.addEventListener('resize',viewport,opts);
  window.visualViewport?.addEventListener('scroll',viewport,opts);
  function changePreview(open){
   $('preview-pane').hidden=!open;
   studio.classList.toggle('no-preview',!open);
   preview.setAttribute('aria-pressed',String(open));
   proof?.refresh();
  }
  function changePanel(open){
   panel.hidden=!open;
   shade.hidden=!open||!compact.matches;
   studio.classList.toggle('with-toolbox',open);
   tool.setAttribute('aria-pressed',String(open));
   tool.setAttribute('aria-expanded',String(open));
   if(open&&!toolbox){
    try{toolbox=Toolbox.mount(panel,item=>typing?.insert(item))}
    catch{panel.textContent='The toolbox is unavailable. You can still enter LaTeX directly.'}
   }
  }
  function reference(open){
   if(open&&!original.hasChildNodes()){
    const statement=document.querySelector('#body .statement');
    if(statement)original.append(statement.cloneNode(true));
   }
   original.hidden=!open;ref.setAttribute('aria-expanded',String(open));
   if(open)fitMath();
  }
  function setFocus(on){
   focusMode=on;app.classList.toggle('desk-focused',on);
   focus.innerHTML=icon(on?'restore':'focus')+(on?'Exit focus':'Focus');
   focus.setAttribute('aria-pressed',String(on));
   ref.hidden=!on;if(!on)reference(false);
   fitMath();
   box.scrollIntoView({block:on?'start':'nearest'});returnToInput();
  }
  function showSettings(){
   if(compact.matches)changePanel(false);
   settings.showModal();settings.scrollTop=0;
  }
  function toggleSmart(){
   operators.disabled=!smart.checked;
   typing?.setSmart(smart.checked);typing?.setOperators(smart.checked&&operators.checked);
   prefs.smart=smart.checked;prefs.operators=operators.checked;persist();
  }
  app.classList.add('desk-active');
  smart.checked=prefs.smart;operators.checked=prefs.operators;
  operators.disabled=!smart.checked;follow.checked=prefs.follow;
  smart.onchange=operators.onchange=toggleSmart;
  follow.onchange=()=>{prefs.follow=follow.checked;persist()};
  preview.onclick=()=>{changePreview(prefs.preview=!prefs.preview);persist()};
  for(const b of [preview,tool,ref])b.onmousedown=e=>{
   if(document.activeElement===input&&(!compact.matches||b!==tool))e.preventDefault();
  };
  tool.onclick=()=>{
   changePanel(panel.hidden);
   if(!compact.matches){prefs.panel=!panel.hidden;persist()}
   else if(!panel.hidden)panel.querySelector('button')?.focus({preventScroll:true});
   else returnToInput();
  };
  shade.onclick=()=>{changePanel(false);returnToInput()};
  compact.addEventListener('change',()=>changePanel(!compact.matches&&prefs.panel),opts);
  focus.onclick=()=>setFocus(!focusMode);
  ref.onclick=()=>reference(original.hidden);
  $('editor-options').onclick=showSettings;
  $('keyboard-help').onclick=shortcuts.open;
  $('close-settings').onclick=()=>settings.close();
  settings.onclose=returnToInput;
  settings.onclick=e=>{
   if(e.target!==settings)return;
   const r=settings.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)settings.close();
  };
  function keepSelection(btn,run){
   btn.onmousedown=e=>e.preventDefault();
   btn.onclick=run;
  }
  changePreview(prefs.preview);
  try{
   proof=ProofView.attach(input,view,$('math-issue'),follow);
  }catch{say('Preview unavailable. You can still edit and save your solution.')}
  try{
   typing=Writing.mount(input,{
    items:Toolbox.items,smart:prefs.smart,operators:prefs.smart&&prefs.operators,
    onStep:show=>$('slot-controls').hidden=!show,onNotice:say,
    onUse(item){
     if(toolbox)toolbox.remember(item);else Toolbox.remember(item);
     if(compact.matches&&!panel.hidden)changePanel(false);
    }
   });
   changePanel(!compact.matches&&prefs.panel);
   keepSelection($('insert-inline'),()=>typing.insert(Toolbox.items.find(t=>t.mode==='inline')));
   keepSelection($('insert-display'),()=>typing.insert(Toolbox.items.find(t=>t.mode==='display')));
   keepSelection($('prev-slot'),()=>typing.step(true));
   keepSelection($('next-slot'),()=>typing.step(false));
  }catch{
   say('Typing assistance unavailable. You can still write and save LaTeX.');
   for(const id of ['insert-inline','insert-display','toggle-toolbox'])$(id).disabled=true;
  }
  input.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.isComposing||e.keyCode===229)return;
   if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){
    e.preventDefault();if(!e.repeat)$('save-solution').click();
   }
   if(e.key==='/'&&(e.metaKey||e.ctrlKey)){
    e.preventDefault();if(!e.repeat)shortcuts.open();
   }
  },opts);
  document.addEventListener('keydown',e=>{
   if(!active()||e.defaultPrevented||settings.open||shortcuts.dialog.open||e.isComposing||e.key!=='Escape')return;
   if(!panel.hidden&&compact.matches){changePanel(false);returnToInput()}
   else if(focusMode)setFocus(false);
  },opts);
  input.focus({preventScroll:true});
  requestAnimationFrame(()=>{
   if(!active())return;
   const rect=box.getBoundingClientRect();
   if(rect.bottom>innerHeight||rect.top<0)box.scrollIntoView({block:rect.height>innerHeight?'start':'end'});
  });
  return {destroy(){
   disposed=true;clearTimeout(noticeTimer);abort.abort();
   app.classList.remove('desk-active','desk-focused');
   for(const child of [proof,typing,toolbox]){
    try{child?.destroy()}catch{/* Never leave a committed solution in the editor. */}
   }
  }};
 }
 return {template,mount};
})();
