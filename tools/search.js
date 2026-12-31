// The index is deliberately limited to public exercise text and catalog fields.
const Search=(()=>{
 const limit=128, indexRows=[], positions=new Map();
 let current=null, pending, warming=false, cursor=0;
 const symbols={
  '∫':'int','∬':'iint','∭':'iiint','∮':'oint','∑':'sum','∏':'prod','∞':'infty','√':'sqrt',
  '∂':'partial','∇':'nabla','→':'to','↦':'mapsto','≤':'le','≥':'ge','≠':'ne','∈':'in',
  '∀':'forall','∃':'exists','∅':'emptyset','∪':'cup','∩':'cap','⊂':'subset','⊆':'subseteq',
  'α':'alpha','β':'beta','γ':'gamma','δ':'delta','ε':'epsilon','ϵ':'epsilon','ζ':'zeta',
  'η':'eta','θ':'theta','λ':'lambda','μ':'mu','ν':'nu','ξ':'xi','π':'pi','ρ':'rho',
  'σ':'sigma','τ':'tau','φ':'phi','ϕ':'phi','χ':'chi','ψ':'psi','ω':'omega'
 };
 const glyphs=new RegExp('['+Object.keys(symbols).join('')+']','gu');
 const commands=new Map([['varepsilon','epsilon'],['varphi','phi'],['rightarrow','to'],
  ['leq','le'],['geq','ge'],['neq','ne'],['varnothing','emptyset'],['dfrac','frac'],['tfrac','frac']]);
 const aliases=new Map(Object.entries({
  '一致连续':'uniform continu','均匀连续':'uniform continu','一致收敛':'uniform converg','连续':'continu',
  '极限':'limit','收敛':'converg','发散':'diverg','级数':'series','数列':'sequence',
  '柯西':'cauchy','泰勒':'taylor','黎曼':'riemann','勒贝格':'lebesgue','傅里叶':'fourier',
  '紧致':'compact','紧集':'compact','完备':'complete','开集':'open set','闭集':'closed set',
  '可数':'countable','有界':'bounded','可微':'differentiab','导数':'derivative',
  '微分':'differenti','积分':'integral','可积':'integrab','中值定理':'mean value theorem',
  '陶哲轩':'tao','陶哲軒':'tao','卓里奇':'zorich','吉米多维奇':'demidovich','鲁丁':'rudin'
 }));
 const chinese=new RegExp([...aliases.keys()].sort((a,b)=>b.length-a.length).join('|'),'g');
 function normalize(s){
  return s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
   .replace(glyphs,g=>'\\'+symbols[g]+' ')
   .replace(/\\([a-z]+)/g,(_,c)=>' \\'+(commands.get(c)||c)+' ')
   .replace(/['’]/g,'').replace(/\.(?!\d)/g,' ')
   .replace(/[^\p{L}\p{N}._^\\]+/gu,' ').trim();
 }
 const volumes=/\b(tao|courant|lebl|zorich|szego) (ii|i)\b/g;
 const bookText=books.map(([short,author,title])=>{
  const name=normalize(short);
  return ' '+name+' '+name.replace(volumes,'$1_$2')+' '+normalize(author+' '+title)+' ';
 });
 function record(r){
  const [n,,b,c,ex,title]=r;
  return indexRows[n]??=( {
   title:' '+normalize(title)+' ', body:' '+normalize(searchText[n-1])+' ',
   book:bookText[b], source:' ch'+normalize(c)+' '+normalize(c)+' '+normalize(ex)+' '
  });
 }
 // Build incrementally only after search receives focus. A direct link works cold too.
 function warm(){
  if(warming||cursor===catalog.length)return;
  warming=true;
  function chunk(){
   const end=performance.now()+6;
   while(cursor<catalog.length&&performance.now()<end)record(catalog[cursor++]);
   if(cursor<catalog.length&&current?.form.isConnected)setTimeout(chunk,0);
   else warming=false;
  }
  setTimeout(chunk,0);
 }
 function terms(q){
  return normalize(q.replace(chinese,m=>' '+aliases.get(m)+' ').replace(/Σ/g,'∑'))
   .replace(/\bbaby rudin\b/g,'rudin').replace(/\bl hospital\b|\blhospital\b/g,'lhopital')
   .replace(/\bmvt\b/g,'mean value theorem').replace(/\bivt\b/g,'intermediate value theorem')
   .replace(/\bftc\b/g,'fundamental theorem calculus').replace(/\b(?:ch|chapter) (\d+)\b/g,'ch$1')
   .replace(/\b(?:ex|exercise) (\d)/g,'$1').replace(volumes,'$1_$2')
   .split(' ').filter(Boolean);
 }
 function find(k,q){
  if(/^#?\d+$/.test(q)){
   const r=byId.get(Number(q.replace('#','')));
   return r&&(!k||r[1]===k)?[r]:[];
  }
  const words=terms(q);
  if(!words.length)return [];
  const parts=[...new Set(words)].map(word=>({
   key:' '+word+' ', sourceOnly:/^(?:ch)?\d+(?:\.\d+)*$/.test(word),
   text:word.startsWith('\\')||word.length<3?' '+word+' ':word
  }));
  // AND across fields. Exact title, all terms in title/source, then body matches.
  const groups=[[],[],[],[]], phrase=' '+words.join(' ')+' ';
  outer:for(const r of pages[k]){
   const data=record(r);
   let rank=1;
   for(const p of parts){
    if(data.book.includes(p.key)||data.source.includes(p.key))continue;
    if(p.sourceOnly)continue outer;
    if(data.title.includes(p.text))continue;
    if(!data.body.includes(p.text))continue outer;
    rank=3;
   }
   if(data.title===phrase)rank=0;
   else if(rank===1&&!data.title.includes(phrase))rank=2;
   groups[rank].push(r);
  }
  return groups.flat();
 }

 // Only canonical, encoded paths are ever passed to the archive's HTML link helper.
 const clean=q=>q.slice(0,limit).replace(/[\u0000-\u001f\u007f\ud800-\udfff]/gu,' ').trim();
 const encoded=q=>encodeURIComponent(q).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
 const path=(k,p,q,origin)=>'search/'+slugs[k]+'/'+p+'/'+encoded(q)+'/'+origin;
 function parse([kind,slug,page,raw,from]){
  const k=slugs.indexOf(slug);
  if(kind!=='search'||k<0||!raw||raw.length>12*limit)return null;
  let q;
  try{q=clean(decodeURIComponent(raw))}catch{return null}
  if(!q)return null;
  const last=Math.max(1,Math.ceil(pages[k].length/size));
  return {k,p:num(page,1,1,last),q,origin:k?num(from,1,1,last):1};
 }
 function back(parts){
  const s=parse(parts);
  return s?path(s.k,s.p,s.q,s.origin):'';
 }
 function render(view,q,p){
  const {k,origin,form,out,original}=view;
  if(!k)form.parentElement.classList.toggle('home',!q);
  form.querySelector('[type=button]').hidden=!q;
  if(!q){
   out.remove();
   form.after(...original);
   document.title=k?topics[k]+' · Mathematical Analysis':'Mathematical Analysis';
   view.url='';
   return;
  }
  original.forEach(node=>node.remove());
  form.after(out);
  document.title='Search · '+(k?topics[k]+' · ':'')+'Mathematical Analysis';
  const rows=find(k,q);
  p=Math.min(p,Math.ceil(rows.length/size)||1);
  const link=page=>path(k,page,q,origin);
  view.url=link(p);
  out.innerHTML=rows.length?table(rows,p,link,'/'+view.url):
   '<p class="note">No problems found. Try fewer words, a book name, or a problem ID.</p>';
  const note=out.querySelector('.note');
  note.setAttribute('role','status');
  if(k)note.insertAdjacentHTML('beforeend',' · '+elink(path(0,1,q,1),'Search all topics'));
 }
 function mount(k,p){
  clearTimeout(pending);
  const anchor=app.querySelector(k?'.mast':'.home .actions');
  const form=document.createElement('form'), out=document.createElement('div');
  form.id='search-form';
  form.setAttribute('role','search');
  form.innerHTML='<input id="search-input" type="search" autocomplete="off" spellcheck="false" maxlength="'+limit+'">'+
   '<button type="submit">Search</button><button type="button" hidden>Clear</button>';
  const input=form.querySelector('input');
  input.setAttribute('aria-label','Search '+(k?topics[k]:'all problems'));
  input.placeholder=k?'Search '+topics[k]:'Keyword, book, or problem ID';
  out.id='search-results';
  anchor.after(form);
  const original=[];
  for(let node=form.nextSibling;node;node=node.nextSibling)original.push(node);
  const origin=k?Math.min(Math.ceil(pages[k].length/size),p):1;
  const view=current={k,origin,form,out,original,url:''};
  let composing=false;
  function submit(){
   clearTimeout(pending);
   if(!form.isConnected||composing)return;
   const q=clean(input.value);
   const target=q?path(k,1,q,origin):k?topicURL(k,origin):'';
   if(!view.url&&!q||target===view.url)return;
   // Keep the input node and caret alive while typing, and a single history entry.
   try{
    if(view.url)history.replaceState(null,'','#'+target);
    else history.pushState(null,'','#'+target);
   }catch{location.hash=target;return}
   positions.delete(target);
   render(view,q,1);
  }
  function schedule(){
   clearTimeout(pending);
   if(!composing)pending=setTimeout(submit,180);
  }
  input.onfocus=warm;
  input.oncompositionstart=()=>{composing=true;clearTimeout(pending)};
  input.oncompositionend=()=>{composing=false;schedule()};
  input.oninput=schedule;
  form.onsubmit=e=>{e.preventDefault();submit()};
  form.querySelector('[type=button]').onclick=()=>{input.value='';submit();input.focus()};
 }
 function show(){
  const s=parse(location.hash.slice(1).split('/'));
  if(!s){index();return}
  if(s.k)list(s.k,s.origin);else index();
  current.form.querySelector('input').value=s.q;
  render(current,s.q,s.p);
 }
 function remember(){
  if(!current?.url||!current.form.isConnected||location.hash!=='#'+current.url)return;
  positions.set(current.url,window.scrollY);
  if(positions.size>20)positions.delete(positions.keys().next().value);
 }
 function restore(){
  if(!current?.form.isConnected){current=null;clearTimeout(pending);return}
  const y=positions.get(current.url);
  if(y)window.scrollTo(0,y);
 }
 window.addEventListener('scroll',remember,{passive:true});
 app.addEventListener('click',remember,true);
 return {mount,route:show,back,restore};
})();
