'use strict';
const app=document.querySelector('#app'), $=id=>document.getElementById(id);
const topics=['All topics','Foundations','Topology','Limits','Continuity','Differentiation','Integration','Series'];
const slugs=['all',...topics.slice(1).map(s=>s.toLowerCase())];
const pools=['All','Starred','Unresolved','Mastered'], poolFlags=[0,1,2,4];
const byId=new Map(catalog.map(r=>[r[0],r])),pages=topics.map((_,k)=>k?catalog.filter(r=>r[1]===k):catalog);
const hasFull=false;
const size=100, fmt=x=>x.toLocaleString('en-US'), id=n=>String(n).padStart(5,'0');
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const elink=(href,label,extra='')=>'<a href="#'+href+'" '+extra+'>'+label+'</a>';
const home=elink('','Mathematical Analysis'),myLink=elink('my','My Problems');
const topicURL=(k,p=1)=>'topic/'+slugs[k]+'/'+p;
const nav=(...items)=>'<nav>'+[home,...items].join(' <span aria-hidden="true">/</span> ')+'</nav>';
const levelNames=['Unrated','Trivial','Elementary','Standard','Challenging','Advanced','Exceptional','Extraordinary'];
const star=(n,provisional=false)=>n?'<span class="scale" aria-label="'+n+' of 7 stars'+(provisional?', provisional':'')+'" title="'+n+'/7 · '+levelNames[n]+(provisional?' · provisional':'')+'">'+'★'.repeat(n)+(provisional?' · est.':'')+'</span>':'<small>Unrated</small>';
const chapter=x=>/^(Part|Misc|Appendix|Prelim|Final|Midterm)/i.test(x)?x:'Ch. '+x;
const number=x=>/^\d/.test(x)?'Exercise '+x:x;
const source=r=>esc(books[r[2]][0]+', '+chapter(r[3])+' · '+r[4]);
const KEY='analysis.archive.v1', VALID=new Set([1,2,3,4,5]), MAX_ID=__MAX_ID__;
let marks={},session=null,canSave=true,issue='',active=0,ticket=0;
function validID(n){return Number.isSafeInteger(n)&&n>=1&&n<=MAX_ID}
function parseState(x){
 if(!x||x.format!=='analysis-marks-v1'||typeof x.flags!=='object'||Array.isArray(x.flags)||x.flags===null)throw Error('Invalid backup');
 const flags={};
 for(const [key,m] of Object.entries(x.flags)){
  if(!validID(+key)||String(+key)!==key||!VALID.has(m))throw Error('Invalid mark');
  flags[key]=m;
 }
 const s=x.session;
 if(s!=null&&(!Array.isArray(s.ids)||s.ids.length<1||s.ids.length>MAX_ID||s.ids.some(n=>!validID(n))||new Set(s.ids).size!==s.ids.length||!Number.isInteger(s.pos)||s.pos<0||s.pos>=s.ids.length||!Number.isInteger(s.topic)||s.topic<0||s.topic>7||!Number.isInteger(s.pool)||s.pool<0||s.pool>2||!Number.isInteger(s.lo)||!Number.isInteger(s.hi)||s.lo<1||s.lo>s.hi||s.hi>7||typeof s.key!=='string'||!/^[a-z0-9]{1,32}$/.test(s.key)))throw Error('Invalid practice');
 return {flags,session:s?{ids:s.ids,pos:s.pos,topic:s.topic,pool:s.pool,lo:s.lo,hi:s.hi,exclude:!!s.exclude,include:!!s.include,key:s.key}:null};
}
const pack=()=>JSON.stringify({format:'analysis-marks-v1',flags:marks,session});
function loadState(){
 try{
  const raw=localStorage.getItem(KEY);
  if(raw){const read=parseState(JSON.parse(raw));marks=read.flags;session=read.session}
  else {marks={};session=null}
 }catch{canSave=false;issue='Local storage is unavailable or unreadable. Export a backup before leaving this page.'}
}
function saveState(){
 if(canSave){try{localStorage.setItem(KEY,pack())}catch{canSave=false;issue='Could not save to this browser. Export your data before leaving.'}}
 if($('issue'))$('issue').textContent=issue;
}
loadState();
function refreshMarks(){
 const n=active;
 if(!n)return;
 document.querySelectorAll('[data-mark]').forEach(e=>{const on=!!((marks[n]||0)&(+e.dataset.mark));e.setAttribute('aria-pressed',on);if(+e.dataset.mark===1)e.querySelector('span').textContent=on?'★':'☆'});
}
function toggle(n,flag){
 const m=marks[n]||0;
 const value=flag===1?m^1:(m&1)|((m&flag)?0:flag);
 if(value)marks[n]=value;else delete marks[n];
 saveState();refreshMarks();
}
function symbols(n){
 const m=marks[n]||0;
 return '<span class="mark" aria-label="'+[1,2,4].map((k,i)=>m&k?pools[i+1]:'').join(' ').trim()+'">'+(m&1?'☆':'')+(m&2?' ?':'')+(m&4?' ✓':'')+'</span>';
}
function markbar(){
 return '<div class="markbar" role="group" aria-label="Personal marks">'+[1,2,4].map((flag,i)=>'<button type="button" data-mark="'+flag+'" aria-pressed="false"><span>'+['☆','?','✓'][i]+'</span> '+pools[i+1]+'</button>').join('')+'</div>';
}
function exportData(){
 const url=URL.createObjectURL(new Blob([pack()],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='analysis-progress-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
async function importData(file){
 if(!file)return;
 const note=$('import-note');
 try{
  if(file.size>3000000)throw Error('Invalid size');
  const other=parseState(JSON.parse(await file.text()));
  const next={...marks};let off=0;
  for(const [key,m] of Object.entries(other.flags)){
   if(!byId.has(+key))off++;
   const old=next[key]||0;
   next[key]=((old|m)&1)|((m&6)||(old&6));
  }
  const resume=other.session&&other.session.ids.every(n=>byId.has(n));
  if(!confirm('Merge '+fmt(Object.keys(other.flags).length)+' marked problems? Stars are combined. Imported statuses take precedence.'+(resume?' This replaces the current practice set.':'')))return;
  if(!canSave)throw Error('Storage unavailable');
  try{localStorage.setItem(KEY,JSON.stringify({format:'analysis-marks-v1',flags:next,session:resume?other.session:session}))}
  catch{note.textContent='Could not save the import. Existing marks have not changed.';return}
  marks=next;if(resume)session=other.session;
  route();
  $('import-note').textContent='Backup imported.'+(off?' '+off+' records outside this edition have been kept.':'')+(other.session&&!resume?' The saved set requires the full archive.':'');
 }catch{note.textContent='This is not a valid Analysis backup. Existing marks have not changed.'}
}
const practicePath=(k=0,p=0,lo=1,hi=7)=>'practice/'+slugs[k]+'/'+p+'/'+lo+'/'+hi;
const resumable=()=>session&&session.ids.every(n=>byId.has(n));
const setURL=(pos=0)=>'set/'+session.key+'/'+(pos+1);
function resumeLink(){return resumable()?elink(setURL(session.pos),'Resume practice ('+(session.pos+1)+' / '+session.ids.length+')'):''}
function index(){
 const rows=topics.slice(1).map((t,j)=>{const k=j+1;return '<tr><td>0'+k+'</td><td>'+elink(topicURL(k),t)+'</td><td class="num">'+fmt(pages[k].length)+'</td><td class="practice">'+elink(practicePath(k),'Practice','aria-label="Practice '+t+'"')+'</td></tr>'}).join('');
 app.innerHTML='<section class="home"><h1>Mathematical Analysis</h1><div class="actions">'+myLink+elink(practicePath(),'Practice')+resumeLink()+'</div><table><thead><tr><th>No.</th><th>Topic</th><th class="num">Problems</th><th class="practice"></th></tr></thead><tbody>'+rows+'</tbody><tfoot><tr><td></td><td>Total</td><td class="num">'+fmt(catalog.length)+'</td><td class="practice"></td></tr></tfoot></table><p class="note">'+(hasFull?fmt(Object.keys(edited).length)+' edited problems. Other entries may require a source excerpt. Estimated ratings are marked “est.”':'Edited exercises · English editions')+'</p></section>';
 Search.mount(0,1);
}
function table(rows,p,makeLink,back=''){
 if(!rows.length)return '<p class="note">No problems match these filters. Open a problem to mark it.</p>';
 const count=Math.ceil(rows.length/size);
 p=Math.max(1,Math.min(count,p||1));
 const a=(p-1)*size;
 return '<p class="note">'+(rows.length===1?'1 problem':fmt(a+1)+'–'+fmt(Math.min(rows.length,a+size))+' of '+fmt(rows.length)+' problems')+'</p><table class="list"><colgroup><col class="col-id"><col><col class="col-grade"><col class="col-source"><col class="col-mark"></colgroup><thead><tr><th>ID</th><th>Problem</th><th>Difficulty</th><th>Source</th><th>Marks</th></tr></thead><tbody>'+rows.slice(a,a+size).map(r=>{
 const n=r[0],url='problem/'+id(n)+back;return '<tr><td>'+elink(url,id(n))+'</td><td>'+elink(url,esc(r[5]))+'</td><td>'+star(r[6],!edited[n])+'</td><td class="source">'+source(r)+'</td><td>'+symbols(n)+'</td></tr>'
 }).join('')+'</tbody></table><footer><span>'+(p>1?elink(makeLink(p-1),'Previous'):'')+'</span><span>Page '+p+' of '+count+'</span><span>'+(p<count?elink(makeLink(p+1),'Next'):'')+'</span></footer>'
}
function list(k,p){
 document.title=topics[k]+' · Mathematical Analysis';
 app.innerHTML=nav(topics[k],myLink)+'<div class="mast"><h1>'+topics[k]+'</h1><div class="actions">'+elink(practicePath(k),'Practice')+resumeLink()+'</div></div>'+table(pages[k],p,n=>topicURL(k,n));
 Search.mount(k,p);
}
function select(name,label,options,selected){
 return '<label>'+label+'<select id="'+name+'">'+options.map((s,i)=>'<option value="'+i+'"'+(i===selected?' selected':'')+'>'+s+'</option>').join('')+'</select></label>';
}
const bounds=(lo,hi)=>'<div class="bounds">'+['min','max'].map((s,i)=>'<label>'+(i?'Maximum':'Minimum')+'<select id="'+s+'">'+[1,2,3,4,5,6,7].map(n=>'<option value="'+n+'"'+(n===(i?hi:lo)?' selected':'')+'>'+n+' ★</option>').join('')+'</select></label>').join('<i>–</i>')+'</div>';
function limits(){return [+$('min').value,+$('max').value]}
const myURL=(p,k,lo,hi,no=1)=>'my/'+p+'/'+slugs[k]+'/'+lo+'/'+hi+'/'+no;
function my(pool,k,lo,hi,page){
 document.title='My Problems · Mathematical Analysis';
 const total=i=>catalog.reduce((c,r)=>c+!!((marks[r[0]]||0)&poolFlags[i]),0);
 const tabs=pools.slice(1).map((s,i)=>elink(myURL(i+1,k,lo,hi),['☆ ','? ','✓ '][i]+s+' ('+fmt(total(i+1))+')',i+1===pool?'aria-current="page"':'')).join('')+elink(myURL(4,k,lo,hi),'My Solutions',pool===4?'aria-current="page"':'');
 const rows=pages[k].filter(r=>((marks[r[0]]||0)&poolFlags[pool])&&((r[6]>=lo&&r[6]<=hi)||(!r[6]&&lo===1&&hi===7)));
 const link=n=>myURL(pool,k,lo,hi,n);
 app.innerHTML=nav('My Problems')+'<div class="mast"><h1>My Problems</h1><div class="actions">'+(pool<3?elink(practicePath(k,pool,lo,hi),'Practice'):'')+resumeLink()+'</div></div><div class="categories">'+tabs+'</div><div class="filters" id="my-filter">'+select('topic','Topic',topics,k)+bounds(lo,hi)+'</div>'+
 (pool===4?'<section id="written" aria-live="polite">Loading…</section>':table(rows,page,link,'/'+link(page)))+Backup.panel;
 if(pool===4){
  const written=$('written');
  Notebook.problems().then(numbers=>{
   const ids=new Set(numbers);
   const matches=pages[k].filter(r=>ids.has(r[0])&&r[6]>=lo&&r[6]<=hi);
   written.innerHTML=matches.length?table(matches,page,link,'/'+link(page)):'<p class="note">No solutions or drafts match these filters. Open a problem and choose Write Solution.</p>';
  }).catch(()=>written.textContent='Cannot read solutions in this browser. Check the site storage settings.');
 }
 Backup.bind();
 $('my-filter').onchange=e=>{
  const [a,b]=limits(),v=e.target.id==='min'?a:b;
  location.hash=myURL(pool,+$('topic').value,a>b?v:a,a>b?v:b);
 };
 $('export').onclick=exportData;$('import').onclick=()=>$('file').click();
 $('file').onchange=e=>{const f=e.target.files[0];e.target.value='';importData(f)};
}
function draw(rows,count){
 const items=rows.slice(),len=Math.min(items.length,count);
 for(let i=0;i<len;i++){
  const j=i+Math.floor(Math.random()*(items.length-i));
  [items[i],items[j]]=[items[j],items[i]];
 }
 return items.slice(0,len).map(r=>r[0]);
}
function practice(k,pool,lo,hi){
 document.title='Practice · Mathematical Analysis';
 app.innerHTML='<section class="narrow">'+nav(...(k?[elink(topicURL(k),topics[k])]:[]),'Practice',myLink)+
 '<div class="mast"><h1>Practice</h1><div class="actions">'+resumeLink()+'</div></div>'+
 '<form id="practice"><div class="filters">'+select('topic','Topic',topics,k)+select('pool','Problem pool',pools.slice(0,3),pool)+'</div>'+
 '<div class="filters"><label>Problems<input id="count" type="number" step="1" min="1" max="99999" value="10" required list="sizes" inputmode="numeric"></label><datalist id="sizes">'+[1,5,10,20,50].map(n=>'<option value="'+n+'"></option>').join('')+'</datalist>'+bounds(lo,hi)+'</div>'+
 '<div class="filters"><label class="check"><input id="exclude" type="checkbox" checked>Exclude mastered</label>'+
 (hasFull?'<label class="check"><input id="include" type="checkbox">Include unedited problems with estimated ratings</label>':'')+
 '</div><div class="actions"><button class="primary" type="submit" id="generate">Generate</button><span id="available" role="status"></span></div></form>'+
 '<details><summary>Difficulty guide</summary><p class="note">Ratings assume familiarity with the topic. A multipart problem is rated mainly by its hardest required step.</p>'+
 [1,2,3,4,5,6,7].map(n=>'<p class="note">'+star(n)+' &nbsp; '+levelNames[n]+' · '+['','Immediate from a definition','A direct application','A standard proof or calculation','Several steps or a key observation','An original construction or a subtle argument','Several difficult ideas working together','An unusually deep mathematical challenge'][n]+'</p>').join('')+
 '</details></section>';
 const form=$('practice');
 function choices(){
  const [a,b]=limits(),k=+$('topic').value,pool=+$('pool').value;
  const exclude=$('exclude').checked,include=!!$('include')?.checked;
  const candidates=pages[k].filter(r=>{
   const m=marks[r[0]]||0;
   return (include||edited[r[0]])&&r[6]>=a&&r[6]<=b&&(!pool||(m&poolFlags[pool]))&&(!exclude||!(m&4))
  });
  const wanted=+$('count').value, valid=form.checkValidity()&&Number.isSafeInteger(wanted);
  const n=candidates.length;
  $('generate').disabled=!valid||n===0||a>b;
  $('available').textContent=a>b?'Minimum cannot exceed maximum.':!valid?'Enter a positive whole number.':!n?'No matching problems. Try another range or pool.':fmt(n)+' available'+(wanted>n?' · Using all '+fmt(n)+' without repeats.':'.');
  return {candidates,wanted,k,pool,a,b,exclude,include};
 }
 form.oninput=form.onchange=choices;
 form.onsubmit=e=>{
  e.preventDefault();
  const c=choices();
  if($('generate').disabled)return;
  session={ids:draw(c.candidates,c.wanted),topic:c.k,pool:c.pool,lo:c.a,hi:c.b,exclude:c.exclude,include:c.include,pos:0,key:Date.now().toString(36)+Math.random().toString(36).slice(2,6)};
  saveState();location.hash=setURL(0);
 };
 choices();
}
function fitMath(){
 const nodes=app.querySelectorAll('article .statement .inline,article .statement .display');
 for(const node of nodes)node.style.fontSize='';
 for(const node of nodes){
  if(node.scrollWidth<=node.clientWidth+1)continue;
  const font=parseFloat(getComputedStyle(node).fontSize);
  node.style.fontSize=Math.max(16,Math.floor(font*(node.clientWidth-3)/node.scrollWidth))+'px';
 }
}
function problem(r,practicing=false,back=''){
 const [n,k,b,c,num,title,d]=r,pg=1+Math.floor(pages[k].indexOf(r)/size);
 active=n;const t=++ticket;
 const context=practicing?session:null;
 const topicLink=elink(topicURL(k,pg),topics[k]),marksLink=back.startsWith('search/')?elink(back,'Search results')+' / '+myLink:back?elink(back,back.startsWith('my/4/')?'My Solutions':'My Problems'):myLink;
 const links=context?[elink(practicePath(context.topic,context.pool,context.lo,context.hi),'Practice'),topicLink,marksLink]:[topicLink,marksLink];
 document.title='Problem '+id(n)+' · '+title;
 const grade=star(d,!edited[n]);
 let step='',controls='';
 if(context){
  const pos=context.pos,qty=context.ids.length;
  step='<span class="progress">'+(pos+1)+' / '+qty+'</span>';
  controls='<div class="controls"><span>'+(pos?elink(setURL(pos-1),'Previous'):'')+'</span><span>'+(pos+1<qty?elink(setURL(pos+1),'Next'):elink('finish/'+context.key,'Finish'))+'</span></div>';
 }
 let credit=((edited[n]||supplement[n])?'Adapted from ':'')+esc(books[b][1])+', <i>'+esc(books[b][2])+'</i>, '+esc(books[b][3]).replace(/[.]$/,'')+'.<br>'+esc(chapter(c))+' · '+esc(number(num))+
 (b===9||b===10?'<br>Adapted from <a href="https://github.com/jirilebl/ra">Basic Analysis</a>, '+(b===9?'© 2009':'© 2012')+'–2026 Jiří Lebl. Edited for standalone use under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.':'');
 if(sourceNotes[n])credit+='<br>'+esc(sourceNotes[n]);
 app.innerHTML='<article>'+nav(...links)+'<div class="mast"><h1>Problem '+id(n)+'</h1>'+step+'</div><div class="row"><div class="difficulty">'+grade+'</div>'+markbar()+'</div>'+
 (!edited[n]?'<p class="note">Working entry · '+(d?'Estimated difficulty':'Difficulty pending')+'</p>':'')+
 '<div id="body" aria-live="polite">'+(edited[n]?'<div class="statement">'+edited[n]+'</div>':'Loading…')+'</div>'+controls+(context?'':'<hr>')+'<p class="source">'+credit+'</p></article>';
 refreshMarks();
 for(const btn of app.querySelectorAll('[data-mark]'))btn.onclick=()=>toggle(n,+btn.dataset.mark);
 fitMath();
 Solutions.mount(n,t);
}
function showSet(key,p,done){
 if(!resumable()||session.key!==key){
  app.innerHTML=nav('Practice')+'<h1>Practice</h1><p>This set is unavailable in the current edition.</p><div class="actions">'+resumeLink()+elink(practicePath(),'New practice')+'</div>';return;
 }
 if(done){
  const s=session;
  const count=m=>s.ids.filter(n=>marks[n]&m).length;
  app.innerHTML=nav('Practice',myLink)+'<h1>Practice complete</h1><p>'+fmt(s.ids.length)+(s.ids.length===1?' problem · ':' problems · ')+count(1)+' starred · '+count(2)+' unresolved · '+count(4)+' mastered</p><div class="actions">'+elink(practicePath(s.topic,s.pool,s.lo,s.hi),'New practice')+myLink+'</div><hr><div class="actions">'+s.ids.map(n=>elink('problem/'+id(n),id(n))+' '+symbols(n)).join(' ')+'</div>';
  session=null;saveState();return;
 }
 session.pos=Math.min(session.ids.length,Math.max(1,p))-1;saveState();
 problem(byId.get(session.ids[session.pos]),true);
}
const num=(s,def,a=1,b=99999)=>{let n=Number(s);return Number.isSafeInteger(n)&&n>=a&&n<=b?n:def};
/* APP_MODULES */
let shownHash='',leaving=false;
function route(){
 if(leaving)return;
 if(Solutions.editing()){
  leaving=true;
  Solutions.leave().then(ok=>{
   leaving=false;
   if(ok)route();
   else history.replaceState(null,'',shownHash||'#');
  });
  return;
 }
 Solutions.cleanup();
 shownHash=location.hash;
 active=0;ticket++;document.title='Mathematical Analysis';
 let [kind,x,y,z,w,v,...other]=location.hash.slice(1).split('/');
 const k=slugs.indexOf(x),p=num(y,1);
 if(kind==='search')Search.route();
 else if(kind==='topic'&&k>0)list(k,p);
 else if(kind==='problem'&&byId.has(+x)){
  const back=y==='my'?myURL(num(z,1,1,4),Math.max(slugs.indexOf(w),0),num(v,1,1,7),num(other[0],7,1,7),num(other[1],1)):y==='search'?Search.back([y,z,w,v,...other]):'';
  problem(byId.get(+x),false,back);
 }
 else if(kind==='my')my(num(x,1,1,4),Math.max(0,slugs.indexOf(y)),num(z,1,1,7),num(w,7,1,7),num(v,1));
 else if(kind==='practice')practice(Math.max(0,k),num(y,0,0,2),num(z,1,1,7),num(w,7,1,7));
 else if(kind==='set'||kind==='finish')showSet(x,p,kind==='finish');
 else index();
 const msg=document.createElement('div');msg.id='issue';msg.className='notice';msg.setAttribute('role','status');msg.textContent=issue;app.prepend(msg);
 window.scrollTo(0,0);
 Search.restore();
}
window.addEventListener('hashchange',route);
window.addEventListener('resize',fitMath);
window.addEventListener('storage',e=>{if(e.key===KEY&&canSave){loadState();if(active)refreshMarks();else if($('practice'))$('practice').oninput();else if(location.hash.startsWith('#my')||!location.hash)route()}});
route();
