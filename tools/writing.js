// Smart edits only change the plain text of a single solution. No placeholder
// syntax, completion state or undo history is ever part of the saved answer.
const Writing=(()=>{
 const operators={'->':'\\to','=>':'\\Rightarrow','<=>':'\\Leftrightarrow','!=':'\\neq',
  '<=':'\\leq','>=':'\\geq','+-':'\\pm','...':'\\ldots','xx':'\\times'};
 const openings={'(':')','[':']','{':'}'};
 const escaped=(s,n)=>{let i=n;while(i&&s[i-1]==='\\')i--;return (n-i)%2===1};
 // Stop *at* the caret. Between two paired dollars the delimiter is inline.
 function mathAt(s,n){
  let mode='';
  for(let i=0;i<n;){
   if(mode&&i+mode.length<=n&&s.startsWith(mode,i)){i+=mode.length;mode='';continue}
   if(!mode&&s[i]==='$'){mode=i+1<n&&s[i+1]==='$'?'$$':'$';i+=mode.length;continue}
   if(!mode&&s[i]==='\\'&&i+1<n){
    if(s[i+1]==='(')mode='\\)';
    else if(s[i+1]==='[')mode='\\]';
   }
   if((mode==='$'||mode==='\\)')&&s[i]==='\n'&&s[i+1]==='\n')mode='';
   i+=s[i]==='\\'?2:1;
  }
  return mode;
 }
 function delimiters(s){
  for(let i=0;i<s.length;i++){
   if(s[i]==='\\'){if('()[]'.includes(s[i+1]))return true;i++}
   else if(s[i]==='$')return true;
  }
  return false;
 }
 function textArgument(s,at){
  // A real word such as "in" or "or" inside \text{…} is not a shortcut.
  let depth=0;
  for(let i=at-1;i>=0;i--){
   if(s[i]==='}'&&!escaped(s,i))depth++;
   else if(s[i]==='{'&&!escaped(s,i)){
    if(depth)depth--;
    else if(/\\(?:text(?:rm|sf|bf|it|tt|normal)?|operatorname|mbox)\*?$/.test(s.slice(Math.max(0,i-16),i)))return true;
   }else if(s[i]==='$'&&!escaped(s,i))break;
  }
  return false;
 }
 function mount(body,options){
  const {items,onUse=()=>{},onStep=()=>{},onNotice=()=>{}}=options;
  let smart=options.smart!==false,autoOps=!!options.operators;
  const listeners=new AbortController(),listen=(target,name,fn)=>target.addEventListener(name,fn,{signal:listeners.signal});
  let closed=false,composing=false,internal=false,previous=body.value,before=null,ime=null;
  let frames=[],pairs=[],separator=-1,lastLE=-1;
  const selection=()=>[body.selectionStart,body.selectionEnd,body.selectionDirection];
  const focus=()=>{if(document.activeElement!==body)body.focus({preventScroll:true})};
  const capture=()=>({selection:selection(),frames,pairs,separator,lastLE});
  const active=()=>frames[frames.length-1];
  const valid=()=>!closed&&body.isConnected&&!body.matches(':disabled')&&!body.readOnly;
  const stop=()=>{if(frames.length){frames=[];onStep(false)}};
  const menu=document.createElement('div'),mirror=document.createElement('div');
  menu.id='writing-suggestions';menu.hidden=true;
  menu.setAttribute('role','listbox');menu.setAttribute('aria-label','Math completions');
  body.setAttribute('aria-autocomplete','list');body.setAttribute('aria-controls',menu.id);
  mirror.className='writing-caret';mirror.setAttribute('aria-hidden','true');
  document.body.append(menu,mirror);

  // A same-font mirror is only measured when a suggestion or an explicit
  // insertion needs positioning, not on every character of an ordinary proof.
  function caret(){
   const style=getComputedStyle(body),rect=body.getBoundingClientRect();
   for(const p of ['font','lineHeight','letterSpacing','padding','tabSize','wordSpacing','textIndent','wordBreak','overflowWrap'])
    mirror.style[p]=style[p];
   mirror.style.width=body.clientWidth+'px';
   mirror.textContent=body.value.slice(0,body.selectionStart);
   const mark=document.createElement('span');
   mark.textContent=body.value.slice(body.selectionStart,body.selectionStart+64).split('\n')[0]||'\u200b';
   mirror.append(mark);
   const pos=mark.getClientRects()[0]||mark.getBoundingClientRect(),base=mirror.getBoundingClientRect();
   const height=parseFloat(style.lineHeight)||22;
   return {x:rect.left+body.clientLeft+pos.left-base.left-body.scrollLeft,
    y:rect.top+body.clientTop+pos.top-base.top-body.scrollTop,height,rect};
  }
  function select(range,reveal=true){
   focus();body.setSelectionRange(...range);
   if(!reveal||body.scrollHeight<=body.clientHeight)return;
   const {y,rect,height}=caret(),space=Math.min(height,body.clientHeight/5);
   if(y<rect.top+space)body.scrollTop+=y-rect.top-space;
   else if(y+height+space>rect.bottom)body.scrollTop+=y+height+space-rect.bottom;
  }

  // Use reversible text deltas. Programmatic textarea edits do not join the
  // browser's native undo stack reliably. An expansion is exactly one action.
  const undo=[],redo=[];
  let cost=0;
  function remember(old,start,removed,added,kind='',after=capture()){
   if(removed===added)return;
   const time=performance.now(),last=undo.at(-1);
   redo.length=0;
   if(kind==='typing'&&last?.kind===kind&&time-last.time<900&&last.start+last.added.length===start&&
    last.after.selection[0]===start&&!removed&&!last.removed&&!/\s/.test(added+last.added.slice(-1))){
    last.added+=added;last.after=after;last.time=time;
   }else undo.push({old,after,start,removed,added,time,kind});
   cost+=removed.length+added.length;
   while(undo.length>350||cost>1800000){
    const dropped=undo.shift();cost-=dropped.removed.length+dropped.added.length;
   }
  }
  function reset(){
   undo.length=redo.length=cost=0;pairs=[];separator=lastLE=-1;stop();hide();
   previous=body.value;before=null;
  }
  function emit(type,data=null){
   previous=body.value;before=null;internal=true;
   try{body.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:type,data}))}
   finally{internal=false}
  }
  function replay(forward){
   const source=forward?redo:undo,target=forward?undo:redo,edit=source.at(-1);
   if(!edit||!valid()||composing)return;
   const {start}=edit,restore=forward?edit.after:edit.old;
   const remove=forward?edit.removed:edit.added,add=forward?edit.added:edit.removed;
   if(previous!==body.value||body.value.slice(start,start+remove.length)!==remove){reset();return}
   hide();target.push(source.pop());edit.kind='';
   cost+=(forward?1:-1)*(remove.length+add.length);
   body.setRangeText(add,start,start+remove.length,'end');
   ({pairs,frames,separator,lastLE}=restore);
   onStep(!!frames.length);select(restore.selection);emit(forward?'historyRedo':'historyUndo');
  }
  // Frames are immutable snapshots, ordered outermost first. Editing the
  // current slot moves later stops, including those of enclosing snippets.
  function rebase(start,end,length){
   const delta=length-(end-start);
   separator=lastLE=-1;
   const updated=[];
   for(const f of frames){
    const [left,right]=f.slots[f.index];
    if(start<left||end>right)break;
    const slots=f.slots.map(([a,b],i)=>i<f.index?[a,b]:i===f.index?[a,b+delta]:[a+delta,b+delta]);
    updated.push({...f,slots,exit:f.exit+delta});
   }
   if(frames.length&&!updated.length)onStep(false);
   frames=updated;
   const moved=[];
   for(const p of pairs){
    if(end<=p.a)moved.push({...p,a:p.a+delta,b:p.b+delta});
    else if(start>=p.b+p.right.length)moved.push(p);
    else if(start>=p.a+p.left.length&&end<=p.b)moved.push({...p,b:p.b+delta});
   }
   pairs=moved;
  }
  function reconcile(old,kind=''){
   const a=previous,b=body.value;
   if(a===b)return;
   const [lo,hi]=old.selection;
   let i=0,j=a.length,k=b.length;
   while(i<lo&&i<k&&a[i]===b[i])i++;
   while(j>hi&&k>i&&a[j-1]===b[k-1]){j--;k--}
   // Backspace and word deletion can begin to the left of the old selection.
   while(i<j&&i<k&&a[i]===b[i])i++;
   while(j>i&&k>i&&a[j-1]===b[k-1]){j--;k--}
   rebase(i,j,k-i);previous=b;
   remember(old,i,a.slice(i,j),b.slice(i,k),kind);
  }
  function replace(start,end,text,range,opts={}){
   if(!valid()||composing)return false;
   if(body.maxLength>=0&&body.value.length+text.length-end+start>body.maxLength){
    onNotice('This insertion would exceed the character limit.');return false;
   }
   if(previous!==body.value)reset();
   hide();let old=capture(),removed=body.value.slice(start,end);
   // Undo a conversion to the typed operator (e.g. "<="), not half of it.
   // This intermediate state never enters the textarea or the saved draft.
   if(opts.literal){
    const raw=opts.literal,at=start+raw.length;
    rebase(start,end,raw.length);
    const after={...capture(),selection:[at,at,'none']};
    remember(old,start,removed,raw,'',after);old=after;removed=raw;
   }
   rebase(start,start+removed.length,text.length);body.setRangeText(text,start,end,'end');
   if(opts.frame){frames=[...frames,opts.frame];onStep(true)}
   if(opts.pair)pairs=[...pairs.slice(-95),opts.pair];
   if(opts.separate)separator=range[0];
   if(opts.le)lastLE=range[0];
   select(range,opts.reveal!==false);
   remember(old,start,removed,text);
   emit('insertReplacementText',text);
   return true;
  }
  function step(reverse=false){
   if(!valid()||composing||!frames.length)return false;
   hide();const f=active(),i=f.index+(reverse?-1:1);
   if(i<0){
    if(frames.length===1){stop();return false}
    frames=frames.slice(0,-1);return step(true);
   }
   if(i===f.slots.length){
    frames=frames.slice(0,-1);onStep(!!frames.length);select([f.exit,f.exit]);
   }else{
    frames=[...frames.slice(0,-1),{...f,index:i}];select(f.slots[i]);
   }
   return true;
  }

  function insert(item,trigger=null){
   if(!valid()||composing||!item)return false;
   const s=body.value;
   let [a,b]=selection(),value=s.slice(a,b);
   if(trigger){a=trigger.start;b=trigger.end;value=''}
   let mode=mathAt(s,a),wrap='',template=item.tex,selectedMode='',preserved=false;
   const closers={'\\(':'\\)','\\[':'\\]'};
   if(delimiters(value)){
    const d=Object.keys(closers).find(x=>value.startsWith(x))||(value.startsWith('$$')?'$$':'$');
    if(!mode&&value.startsWith(d)&&value.endsWith(closers[d]||d)&&value.length>=2*d.length&&!delimiters(value.slice(d.length,-d.length))){
     selectedMode=d;value=value.slice(d.length,-d.length);
    }else{
     onNotice('Select text inside one formula, or select the entire formula.');return false;
    }
   }
   // A literal symbol may replace an atom or a selected template field. Never
   // silently remove a longer expression just because a symbol has no slots.
   if(value&&!template.includes('«')){
    const f=active(),slot=f?.slots[f.index];
    const atom=/^(?:\\[a-zA-Z]+|[\p{L}\p{N}\p{S}])$/u.test(value);
    if(!atom&&!(slot&&a===slot[0]&&b===slot[1])){
     preserved=true;
     if(!selectedMode){a=b;value=''}
    }
   }
   // Reuse only a delimiter created by the palette at this insertion point.
   // User-typed delimiters and completed display equations stay untouched.
   const reuse=!trigger&&!mode&&!selectedMode&&!item.mode&&!item.display&&a===b&&
    pairs.some(p=>p.palette&&p.b===a-1&&p.right==='$');
   if(reuse){a--;b--;mode='$'}
   if(item.mode){
    const want=item.mode==='display'?'$$':'$';
    if(mode){
     onNotice('The cursor is already in a formula. Select the full formula to change its style.');
     return false;
    }
    wrap=want;
   }else if(!mode)wrap=selectedMode||(item.display?'$$':'$');
   if(item.id==='power'||item.id==='subscript'){
    if(value){if(item.id==='power'&&value.length>1)value='\\left('+value+'\\right)';else if(value.length>1)value='{'+value+'}'}
    else if(mode&&/[a-zA-Z0-9}\])]$/.test(s.slice(Math.max(0,a-1),a)))template=template.replace(/^«x»/,'');
   }
   // Pad an adjacent TeX control word only when another letter would extend it.
   const left=s.slice(Math.max(0,a-80),a),right=s[b]||'';
   let text=wrap+(preserved&&selectedMode?value:''),at=0,filled=false;const slots=[];
   for(const m of template.matchAll(/«([^»]*)»/g)){
    text+=template.slice(at,m.index);
    if(value&&!filled&&(item.id!=='root'||slots.length)){text+=value;filled=true}
    else{
     const from=a+text.length;text+=m[1];slots.push([from,a+text.length]);
    }
    at=m.index+m[0].length;
   }
   text+=template.slice(at)+(closers[wrap]||wrap);
   if(mode&&/\\[a-zA-Z]+$/.test(left)&&/^[a-zA-Z]/.test(text)){
    text=' '+text;for(const slot of slots){slot[0]++;slot[1]++}
   }
   if(mode&&/\\[a-zA-Z]+$/.test(text)&&/[a-zA-Z]/.test(right))text+=' ';
   const exit=a+text.length+Number(reuse),range=slots[0]||[exit,exit];
   const frame=slots.length?{slots,index:0,exit}:null;
   const pair=wrap&&!closers[wrap]?{a,b:exit-wrap.length,left:wrap,right:wrap,palette:!trigger}:null;
   const ok=replace(a,b,text,range,{frame,pair,separate:!frame&&/\\[a-zA-Z]+$/.test(text)});
   if(ok){
    onUse(item);
    if(preserved)onNotice('Your selection was kept. The symbol was added after it.');
   }
   return ok;
  }

  // Completion UI has no focusable children, including on touch screens.
  // Normal text never triggers a shorthand. Explicit commands work anywhere.
  let candidates=[],index=0,match=null,raf=0;
  const keys=items.filter(x=>x.key&&x.key.length>=2&&!x.mode);
  const commands=items.filter(x=>/^\\[a-zA-Z]+$/.test(x.command));
  function hide(){
   candidates=[];match=null;menu.hidden=true;
   body.removeAttribute('aria-activedescendant');
   cancelAnimationFrame(raf);raf=0;
  }
  function position(){
   raf=0;
   if(menu.hidden)return;
   const {rect,x,y,height}=caret(),v=window.visualViewport;
   const left=v?.offsetLeft||0,top=v?.offsetTop||0;
   const bottom=top+(v?.height||innerHeight),right=left+(v?.width||innerWidth);
   if(y<rect.top-height||y>rect.bottom||y>bottom||y+height<top){hide();return}
   const below=bottom-y-height-9,above=y-top-12;
   const upward=below<Math.min(menu.scrollHeight+2,190)&&above>below;
   if(Math.max(below,above)<38){hide();return}
   menu.style.maxHeight=Math.min(224,upward?above:below)+'px';
   menu.style.maxWidth=Math.max(80,right-left-16)+'px';
   menu.style.left=Math.max(left+8,Math.min(x-5,right-menu.offsetWidth-8))+'px';
   menu.style.top=(upward?y-menu.offsetHeight-7:y+height+2)+'px';
  }
  function reposition(){
   if(!menu.hidden&&!raf)raf=requestAnimationFrame(position);
  }
  function highlight(i){
   menu.children[index]?.setAttribute('aria-selected','false');
   index=(i+candidates.length)%candidates.length;
   const row=menu.children[index];row.setAttribute('aria-selected','true');
   body.setAttribute('aria-activedescendant',row.id);
   if(row.offsetTop<menu.scrollTop)menu.scrollTop=row.offsetTop;
   if(row.offsetTop+row.offsetHeight>menu.scrollTop+menu.clientHeight)menu.scrollTop=row.offsetTop+row.offsetHeight-menu.clientHeight;
  }
  function complete(){
   hide();
   if(!smart||composing||document.activeElement!==body||!valid())return;
   const [a,b]=selection(),s=body.value;
   if(a!==b||/[a-zA-Z]/.test(s[b]||''))return;
   const m=s.slice(Math.max(0,a-64),a).match(/\\?[a-zA-Z][a-zA-Z0-9]*$/);
   if(!m)return;
   const prefix=m[0],start=a-prefix.length,command=prefix.startsWith('\\');
   if(command&&escaped(s,start))return;
   if(!command&&(prefix.length<2||/[a-zA-Z0-9\\]/.test(s[start-1]||'')||!mathAt(s,start)||textArgument(s,start)))return;
   const key=command?'command':'key';
   const found=(command?commands:keys).filter(it=>it[key].startsWith(prefix));
   if(!found.length)return;
   found.sort((l,r)=>l[key].length-r[key].length);
   if(!command&&!found.some(x=>x.key===prefix))return;
   if(command&&found.length===1&&found[0].tex===prefix&&mathAt(s,start))return;
   candidates=found.slice(0,7);match={start,end:b,prefix};
   menu.replaceChildren();index=0;
   for(const [i,item] of candidates.entries()){
    const row=document.createElement('div');row.id='writing-option-'+i;row.setAttribute('role','option');
    row.setAttribute('aria-selected','false');row.setAttribute('aria-label',item[key]+' · '+item.name);
    const code=document.createElement('span'),detail=document.createElement('span'),math=document.createElement('span');
    code.className='writing-trigger';code.textContent=item[key];
    detail.className='writing-detail';detail.textContent=item.name;
    math.className='writing-symbol';math.setAttribute('aria-hidden','true');
    try{math.innerHTML=Toolbox.label(item)}catch{math.textContent=''}
    row.append(math,code,detail);
    row.onclick=()=>accept(i);
    menu.append(row);
   }
   menu.hidden=false;menu.scrollTop=0;position();if(match)highlight(0);
  }
  function accept(i=index){
   if(!match||body.selectionStart!==match.end||body.selectionEnd!==match.end||
     body.value.slice(match.start,match.end)!==match.prefix){hide();return false}
   return insert(candidates[i],match);
  }
  listen(menu,'pointerdown',e=>e.preventDefault());
  listen(menu,'mousedown',e=>e.preventDefault());
  listen(body,'blur',hide);
  listen(body,'scroll',reposition);
  listen(window,'scroll',reposition);listen(window,'resize',reposition);
  if(window.visualViewport){
   listen(visualViewport,'scroll',reposition);
   listen(visualViewport,'resize',reposition);
  }
  function checkCaret(){
   if(internal||composing||document.activeElement!==body||previous!==body.value)return;
   const [a,b]=selection();
   if(match&&(a!==match.end||b!==match.end))hide();
   if(a!==separator||a!==b)separator=-1;
   if(a!==lastLE||a!==b)lastLE=-1;
   while(active()){
    const f=active(),[lo,hi]=f.slots[f.index];
    if(a>=lo&&b<=hi)break;
    frames=frames.slice(0,-1);if(!frames.length)onStep(false);
   }
  }
  listen(body,'selectionchange',checkCaret);
  listen(body,'pointerup',checkCaret);
  listen(body,'keyup',checkCaret);
  listen(body,'keydown',e=>{
   if(e.defaultPrevented||composing||e.isComposing||e.keyCode===229||!valid())return;
   if((e.ctrlKey||e.metaKey)&&!e.altKey&&['z','y'].includes(e.key.toLowerCase())){
    e.preventDefault();replay(e.shiftKey||e.key.toLowerCase()==='y');return;
   }
   if(e.ctrlKey||e.metaKey||e.altKey)return;
   checkCaret();
   if(match&&['ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();highlight(index+(e.key==='ArrowUp'?-1:1));return;
   }
   if(e.key==='Escape'&&(match||active())){
    e.preventDefault();e.stopPropagation();if(match)hide();else stop();return;
   }
   if(e.key==='Tab'){
    if(match&&!e.shiftKey){e.preventDefault();accept();return}
    if(step(e.shiftKey))e.preventDefault();
   }else if(e.key!=='Shift')hide();
  });

  function smartKey(e){
   const [a,b]=selection(),s=body.value,empty=a===b;
   const pair=empty&&pairs.find(p=>p.b===a);
   const k=e.data;
   if(e.inputType==='deleteContentBackward'&&pair&&pair.a+pair.left.length===a){
    e.preventDefault();replace(pair.a,a+pair.right.length,'',[pair.a,pair.a]);return;
   }
   if(e.inputType!=='insertText'||k?.length!==1)return;
   if(escaped(s,a))return;
   if(pair&&k===pair.right[0]){
    e.preventDefault();
    if(k==='$'&&pair.left==='$'&&pair.a===a-1){
     replace(a-1,a+1,'$$$$',[a+1,a+1],{pair:{a:a-1,b:a+1,left:'$$',right:'$$'}});
     // Replacing the whole inline pair invalidates its former single slot.
    }else{
     if(pair.right==='$$')pairs=pairs.map(p=>p===pair?{a:p.a,b:p.b+1,left:'$',right:'$'}:p);
     else pairs=pairs.filter(p=>p!==pair);
     select([a+1,a+1]);checkCaret();
    }
    return;
   }
   if(k==='$'||Object.hasOwn(openings,k)){
    const mode=mathAt(s,a);
    if(k==='$'?!!mode:!mode)return;
    const selected=s.slice(a,b);
    if(delimiters(selected))return;
    const right=openings[k]||k;
    e.preventDefault();
    const next=empty?a+1:b+2;
    replace(a,b,k+selected+right,[next,next],{pair:{a,b:b+1,left:k,right}});
    return;
   }
   if(!empty)return;
   if(autoOps&&'=>-.x'.includes(k)&&mathAt(s,a)){
    const prev=s.slice(Math.max(0,a-4),a);
    const converted=k==='>'&&lastLE===a&&prev==='\\leq';
    const key=converted||k==='>'&&prev.endsWith('<=')?'<=>':
     Object.keys(operators).find(x=>x.endsWith(k)&&prev.endsWith(x.slice(0,-1)));
    if(key&&!(key==='xx'&&/\\[a-zA-Z]+$/.test(s.slice(Math.max(0,a-80),a)))){
     const word=operators[key],start=a-(converted?4:key.length-1),end=start+word.length;
     if(body.maxLength>=0&&s.length+word.length-(a-start)>body.maxLength)return;
     e.preventDefault();replace(start,a,word,[end,end],{separate:true,le:key==='<=',literal:key});return;
    }
   }
   if(separator===a&&/[a-zA-Z]/.test(k)){
    e.preventDefault();replace(a,a,' '+k,[a+2,a+2]);
   }
  }
  listen(body,'compositionstart',()=>{
   hide();composing=true;ime=capture();before=null;
  });
  listen(body,'compositionend',()=>{
   composing=false;reconcile(ime||capture());ime=before=null;
  });
  listen(body,'beforeinput',e=>{
   if(composing||e.isComposing||internal||e.defaultPrevented)return;
   if(previous!==body.value)reset();
   checkCaret();hide();before=capture();
   if(!e.cancelable)return;
   if(e.inputType==='historyUndo'||e.inputType==='historyRedo'){
    e.preventDefault();replay(e.inputType==='historyRedo');return;
   }
   if(smart)smartKey(e);
  });
  listen(body,'input',e=>{
   if(internal||composing||e.isComposing)return;
   const typing=e.inputType==='insertText'&&e.data?.length===1;
   reconcile(before||{...capture(),selection:[0,previous.length,'none']},typing?'typing':'');
   before=null;
   if(typing)complete();else hide();
  });
  return {insert,step,setSmart(flag){smart=!!flag;hide();stop();pairs=[];separator=lastLE=-1},
   setOperators(flag){autoOps=!!flag;lastLE=-1},
   destroy(){
    closed=true;listeners.abort();hide();menu.remove();mirror.remove();
    body.removeAttribute('aria-controls');body.removeAttribute('aria-autocomplete');
   }};
 }
 return {mount};
})();
