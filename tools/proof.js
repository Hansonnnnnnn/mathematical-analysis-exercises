// Plain text stays text. The only markup is MathML from the bounded KaTeX renderer.
// History and the editor share delimiters, escaping and error recovery.
const ProofView=(()=>{
 const limit=400, maxInput=8000;
 function* tokens(text){
  let from=0,i=0,n=0,afterDisplay=false;
  // A block already starts and ends its own line. Do not double the user's
  // single line break around it, but preserve any extra blank lines.
  function literal(end,beforeDisplay=false){
   let s=text.slice(from,end).replace(/\\\$/g,'$');
   if(afterDisplay)s=s.replace(/^[ \t]*\r?\n/,'');
   if(beforeDisplay)s=s.replace(/\r?\n[ \t]*$/,'');
   return {text:s};
  }
  while(i<text.length){
   const start=i,ch=text[i];
   let close='',display=false;
   if(ch==='$'){
    display=text[i+1]==='$';close=display?'$$':'$';
   }else if(ch==='\\'){
    if(text[i+1]==='(')close='\\)';
    else if(text[i+1]==='['){display=true;close='\\]'}
    else{i+=2;continue}
   }else{i++;continue}
   if(start>from)yield literal(start,display);
   const left=start+close.length;
   i=left;
   while(i<text.length&&!text.startsWith(close,i)){
    // Re-synchronize at a paragraph break after an unfinished inline expression.
    if(!display&&text[i]==='\n'&&text[i+1]==='\n')break;
    i+=text[i]==='\\'?2:1;
   }
   const right=Math.min(text.length,i);
   const closed=text.startsWith(close,i);
   if(closed)i+=close.length;
   from=i;afterDisplay=display&&closed;
   if(++n>limit){
    yield {text:text.slice(start),issue:'limit',left:start,right:text.length};
    return;
   }
   yield {text:text.slice(start,i),math:text.slice(left,right),display,left,right,
          issue:!closed?'incomplete':right-left>maxInput?'limit':''};
  }
  if(from<text.length)yield literal(text.length);
 }
 function make(part){
  if(part.left==null)return document.createTextNode(part.text);
  const el=document.createElement('span');
  if(!part.issue&&part.math.trim()){
   try{
    const html=Toolbox.math(part.math,{displayMode:part.display});
    if(html.length>500000)throw Error();
    el.className=part.display?'display':'inline';
    el.innerHTML=html;
    return el;
   }catch{part.issue='invalid'}
  }
  part.issue||='incomplete';
  el.textContent=part.text;el.className='invalid';
  el.dataset.issue=part.issue;
  return el;
 }
 function report(issue){
  return issue==='limit'?'Formula limit reached. Original text shown.':
    issue==='incomplete'?'Unfinished formula':'Check formula';
 }
 function history(parent,text){
  const fragment=document.createDocumentFragment();
  let issue='';
  for(const t of tokens(text)){
   fragment.append(make(t));issue||=t.issue;
  }
  parent.replaceChildren(fragment);
  if(issue){
   const note=document.createElement('p');note.className='note';
   note.textContent='Some math could not be rendered. Your original input is preserved.';
   parent.append(note);
  }
 }
 function attach(input,view,flag,follow){
  let dead=false,serial=0,timeout,frame,scrollFrame,warningTimer,composing=false;
  let rendered=null,marked=null,failed=false,burst=0;
  const events=new AbortController(),opts={signal:events.signal};
  const positions=new WeakMap();
  let ranges=[];
  const mark=()=>{
   if(dead||rendered!==input.value)return;
   const here=ranges.find(t=>input.selectionStart>=t.left&&input.selectionEnd<=t.right)?.el;
   if(marked!==here){
    marked?.classList.remove('at-caret');marked=here;
    marked?.classList.add('at-caret');
   }
  };
  // A display equation may occupy six times the height of its source line.
  // Match nearby formula centers instead of applying the same scroll fraction.
  // Measure only when needed, reusing one text node, with O(log n) range reads.
  const mirror=document.createElement('div'),sample=document.createTextNode('');
  mirror.setAttribute('aria-hidden','true');mirror.append(sample);
  mirror.style.cssText='position:fixed;visibility:hidden;pointer-events:none;left:0;top:0;z-index:-1;';
  const ruler=document.createRange();
  let measured=null,width=0;
  function measure(){
   if(!mirror.isConnected)document.body.append(mirror);
   if(input.clientWidth!==width){
    width=input.clientWidth;
    const css=getComputedStyle(input);
    for(const k of ['font','lineHeight','letterSpacing','wordSpacing','padding','tabSize','overflowWrap','whiteSpace','wordBreak'])
     mirror.style[k]=css[k];
    mirror.style.width=width+'px';
   }
   if(measured!==rendered){sample.data=rendered+'\u200b';measured=rendered}
  }
  function sourceY(pos){
   ruler.setStart(sample,pos);ruler.setEnd(sample,pos+1);
   const rect=ruler.getBoundingClientRect();
   return rect.top+rect.height/2;
  }
  function align(){
   if(dead||!follow.checked||!view.clientHeight||input.value!==rendered)return;
   const end=view.scrollHeight-view.clientHeight;
   if(end<=0)return;
   const max=input.scrollHeight-input.clientHeight,y=input.scrollTop;
   const caret=input.selectionEnd;
   if((max>0&&max-y<=1)||(caret===rendered.length&&max-y<50&&document.activeElement===input)){
    view.scrollTop=end;return;
   }
   if((max>0&&y<1)||caret===0&&(max===0||y<35&&document.activeElement===input)){view.scrollTop=0;return}
   if(!ranges.length||rendered.length>80000){
    view.scrollTop=end*(max>0?y/max:caret/Math.max(1,rendered.length));return;
   }
   measure();
   const center=max>0?y+input.clientHeight/2:sourceY(caret);
   const yAt=t=>sourceY(Math.floor((t.left+t.right)/2));
   let lo=0,hi=ranges.length;
   while(lo<hi){
    const mid=(lo+hi)>>1;
    if(yAt(ranges[mid])<center)lo=mid+1;else hi=mid;
   }
   const before=ranges[lo-1],after=ranges[lo];
   const origin=view.getBoundingClientRect().top-view.scrollTop;
   const output=t=>{
    const r=t.el.getBoundingClientRect();return r.top+r.height/2-origin;
   };
   const a=before?yAt(before):0,b=after?yAt(after):input.scrollHeight;
   const first=before?output(before):0,last=after?output(after):view.scrollHeight;
   const fraction=Math.max(0,Math.min(1,(center-a)/Math.max(1,b-a)));
   view.scrollTop=first+fraction*(last-first)-view.clientHeight/2;
  }
  function reveal(t){
   if(!t||dead||input.value!==rendered)return;
   // Measure only on an explicit jump. Fractional scroll ratios are inaccurate
   // in long, wrapped lines, especially when a display spans several rows.
   measure();const offset=sourceY(t.left);
   input.focus({preventScroll:true});
   input.setSelectionRange(t.left,t.right);
   if(offset<input.scrollTop+12||offset>input.scrollTop+input.clientHeight-12)
    input.scrollTop=Math.max(0,offset-input.clientHeight*.38);
   const rect=input.getBoundingClientRect();
   if(rect.bottom<80||rect.top>innerHeight*.72)input.scrollIntoView({block:'center'});
   mark();
  }
  function paint(source,rev){
   // Only the immediately preceding preview is retained. Reuse DOM nodes,
   // including their horizontal scroll position, across edits and reordering.
   const cache=new Map();
   for(const t of ranges){
    if(!cache.has(t.text))cache.set(t.text,[]);
    cache.get(t.text).push(t.el);
   }
   const parts=tokens(source),next=[],nodes=[];
   function chunk(){
    if(dead||serial!==rev)return;
    try{
     const end=performance.now()+7;
     for(;;){
      const {value:t,done}=parts.next();
      if(done)break;
      if(t.left==null)nodes.push(make(t));
      else{
       const reused=cache.get(t.text)?.pop();
       t.el=reused||make(t);
       if(reused)t.issue=reused.dataset.issue||'';
       nodes.push(t.el);next.push(t);
      }
      if(performance.now()>end){frame=requestAnimationFrame(chunk);return}
     }
     if(dead||serial!==rev||input.value!==source)return;
     burst=0;
     for(const t of next){
      positions.set(t.el,t);t.el.title='Edit this formula';
     }
     const top=view.scrollTop;
     // Replace plain text nodes in place on the common typing path.
     if(nodes.length===view.childNodes.length&&nodes.every((e,i)=>e===view.childNodes[i]||
         (e.nodeType===3&&view.childNodes[i].nodeType===3))){
      nodes.forEach((e,i)=>{if(e.nodeType===3&&view.childNodes[i].data!==e.data)view.childNodes[i].data=e.data});
     }else view.replaceChildren(...nodes);
     view.scrollTop=top;
     ranges=next;rendered=source;failed=false;
     mark();align();
     const bad=next.find(t=>t.issue);
     if(bad)warningTimer=setTimeout(()=>{
      if(dead||serial!==rev)return;
      flag.hidden=false;flag.textContent=report(bad.issue);
      flag.onclick=()=>reveal(bad);
     },550);
    }catch{
     // Never interfere with editing, autosave or the stored proof.
     failed=true;rendered=null;ranges=[];
     view.textContent=source;
     flag.hidden=false;flag.textContent='Retry preview';flag.onclick=()=>{failed=false;request(true)};
    }
   }
   chunk();
  }
  function invalidate(){
   ++serial;clearTimeout(timeout);clearTimeout(warningTimer);
   cancelAnimationFrame(frame);flag.hidden=true;flag.onclick=null;
  }
  function request(immediate=false,quick=false){
   invalidate();
   if(dead||composing||view.closest('[hidden]'))return;
   if(failed){
    flag.hidden=false;flag.textContent='Retry preview';flag.onclick=()=>{failed=false;request(true)};
    view.textContent=input.value;
    return;
   }
   if(immediate)paint(input.value,serial);
   else{
    // Fast button feedback and bounded latency during sustained typing.
    // Long proofs render in cancellable chunks instead of blocking input.
    const now=performance.now();burst||=now;
    const delay=quick?0:Math.max(0,Math.min(105,220-(now-burst)));
    timeout=setTimeout(()=>paint(input.value,serial),delay);
   }
  }
  view.addEventListener('click',e=>{
   if(window.getSelection()?.toString())return;
   const target=e.target.closest('.inline,.display,.invalid');
   if(target)reveal(positions.get(target));
  },opts);
  input.addEventListener('compositionstart',()=>{composing=true;invalidate()},opts);
  input.addEventListener('compositionend',()=>{composing=false;request()},opts);
  input.addEventListener('input',e=>{if(!e.isComposing)request(false,e.inputType==='insertReplacementText')},opts);
  function scheduleAlign(){
   cancelAnimationFrame(scrollFrame);scrollFrame=requestAnimationFrame(align);
  }
  input.addEventListener('scroll',scheduleAlign,{...opts,passive:true});
  input.addEventListener('keyup',e=>{
   if(['Home','End','PageUp','PageDown'].includes(e.key)||input.scrollHeight===input.clientHeight&&e.key.startsWith('Arrow'))scheduleAlign();
  },opts);
  const resize=typeof ResizeObserver==='function'?new ResizeObserver(scheduleAlign):null;
  resize?.observe(input);
  for(const name of ['keyup','click','select','selectionchange'])input.addEventListener(name,mark,opts);
  follow.addEventListener('change',align,opts);
  request(true);
  return {refresh:()=>request(true),destroy(){
   dead=true;invalidate();cancelAnimationFrame(scrollFrame);events.abort();resize?.disconnect();mirror.remove();ranges=[];
  }};
 }
 return {history,attach};
})();
