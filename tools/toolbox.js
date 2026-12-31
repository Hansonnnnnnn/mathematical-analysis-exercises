// The editor, mouse palette and command suggestions all use these templates.
// «…» denotes an editable range; none of these markers enter saved content.
const Toolbox=(()=>{
 const items=[],groups=[],t=String.raw;
 function group(name){groups.push(name)}
 function add(key,name,tex,command,preview,span=1,tags='',display=false){
  const id=({pow:'power',sub:'subscript'})[key]||key;
  if(command===undefined&&/^\\[a-zA-Z]+$/.test(tex))command=tex;
  const mode=key==='inline'||key==='display'?key:undefined;
  items.push({id,name,group:groups[groups.length-1],key,tex,command,preview,span,tags,display,mode});
 }
 function symbol(key,name,code,tags=''){add(key,name,'\\'+code,undefined,undefined,1,tags)}

 group('Common');
 add('ff','Fraction',t`\frac{«»}{«»}`,t`\frac`,t`\frac{a}{b}`,1,'division numerator 分数');
 add('pow','Power','«x»^{«n»}',null,null,1,'exponent superscript 上标');
 add('sub','Subscript','«x»_{«n»}',null,null,1,'index 下标');
 add('sqrt','Square root',t`\sqrt{«»}`,t`\sqrt`,t`\sqrt{x}`,1,'radical √ 根号');
 add('abs','Absolute value',t`\lvert «» \rvert`,t`\lvert`,t`|x|`,1,'absolute bars modulus 绝对值');
 add('norm','Norm',t`\lVert «» \rVert`,t`\lVert`,t`\lVert x\rVert`,1,'length 范数');
 add('root','Nth root',t`\sqrt[«n»]{«x»}`,null,null,1,'radical 根式');
 symbol('infy','Infinity','infty','∞ infinite 无穷');
 symbol('le','Less than or equal','leq','≤ <= 小于等于');
 symbol('ge','Greater than or equal','geq','≥ >= 大于等于');
 symbol('ne','Not equal','neq','≠ != 不等于');
 symbol('approx','Approximately equal','approx','≈ 约等于');
 symbol('pm','Plus or minus','pm','± +- 正负');
 symbol('times','Times','times','× multiply cross product 乘');
 symbol('dotp','Dot product','cdot','· multiply 乘');
 symbol('equiv','Equivalent','equiv','≡ identical congruent 等价');
 symbol('cdots','Centered dots','cdots','ellipsis … ⋯ 省略号');
 symbol('dots','Low dots','ldots','ellipsis … 省略号');
 symbol('circ','Composition','circ','∘ ring 复合');
 symbol('qed','End of proof','Box','□ q.e.d. 证毕');
 add('inline','Inline math','«»',null,t`\$x\$`,2,'dollars $ 行内公式');
 add('display','Display math','«»',null,t`\$\$x\$\$`,2,'block dollars $$ 独立公式',true);

 group('Greek Letters');
 for(const [name,glyph] of [
  ['alpha','α'],['beta','β'],['gamma','γ'],['delta','δ'],['varepsilon','ε'],['epsilon','ϵ'],
  ['zeta','ζ'],['eta','η'],['theta','θ'],['iota','ι'],['kappa','κ'],
  ['lambda','λ'],['mu','μ'],['nu','ν'],['xi','ξ'],['pi','π'],['rho','ρ'],
  ['sigma','σ'],['tau','τ'],['upsilon','υ'],['phi','ϕ'],['varphi','φ'],['chi','χ'],
  ['psi','ψ'],['omega','ω'],['Gamma','Γ'],['Delta','Δ'],['Theta','Θ'],['Lambda','Λ'],
  ['Xi','Ξ'],['Pi','Π'],['Sigma','Σ'],['Upsilon','Υ'],['Phi','Φ'],['Psi','Ψ'],['Omega','Ω']
 ]){
  const upper=name[0]===name[0].toUpperCase();
  const title=(upper?'Capital ':'')+name.toLowerCase().replace(/^var/,'variant ');
  symbol(({varepsilon:'eps',delta:'del'})[name]||name,title[0].toUpperCase()+title.slice(1),name,glyph+' 希腊字母');
 }

 group('Logic');
 symbol('fa','For all','forall','∀ every 任意');
 symbol('ex','There exists','exists','∃ 存在');
 symbol('nex','Does not exist','nexists','∄ 不存在');
 add('unique','Unique existence',t`\exists!`,null,null,1,'∃! 存在唯一');
 symbol('and','Logical and','land','∧ 且');
 symbol('or','Logical or','lor','∨ 或');
 symbol('neg','Negation','neg','¬ not 非');
 symbol('therefore','Therefore','therefore','∴ 所以');
 symbol('to','Right arrow','to','→ tends maps rightarrow 趋于 箭头');
 symbol('left','Left arrow','leftarrow','← 箭头');
 symbol('mapsto','Maps to','mapsto','↦ 映射');
 symbol('because','Because','because','∵ 因为');
 symbol('implies','Implies','implies','⇒ ⟹ Rightarrow 推出');
 symbol('iff','If and only if','iff','⇔ ⟺ Leftrightarrow 等价 当且仅当');
 symbol('impliedby','Implied by','impliedby','⇐ ⟸ Leftarrow 推出');
 symbol('both','Two-way arrow','leftrightarrow','↔ 双向');

 group('Sets');
 for(const [letter,name,glyph,cn] of [
  ['N','Natural numbers','ℕ','自然数'],['Z','Integers','ℤ','整数'],['Q','Rational numbers','ℚ','有理数'],
  ['R','Real numbers','ℝ','实数'],['C','Complex numbers','ℂ','复数']
 ])add(letter+letter,name,t`\mathbb{${letter}}`,'\\'+letter,null,1,glyph+' '+cn+' mathbb');
 add('pset','Power set',t`\mathcal{P}(«A»)`,null,null,2,'subsets 幂集');
 symbol('emp','Empty set','emptyset','∅ 空集');
 symbol('in','Element of','in','∈ belongs 属于');
 symbol('notin','Not an element of','notin','∉ 不属于');
 symbol('subset','Subset','subset','⊂ 包含 子集');
 symbol('subeq','Subset or equal','subseteq','⊆ 包含 子集');
 symbol('cup','Union','cup','∪ 并集');
 symbol('cap','Intersection','cap','∩ 交集');
 symbol('diff','Set difference','setminus','∖ 差集');
 add('comp','Complement','«A»^{c}',null,null,1,'补集');
 symbol('empty','Alternate empty set','varnothing','∅ 空集');
 symbol('supset','Superset','supset','⊃ 超集');
 symbol('supeq','Superset or equal','supseteq','⊇ 超集');
 symbol('proper','Proper subset','subsetneq','⊊ 真子集');
 add('bcu','Indexed union',t`\bigcup_{«i=1»}^{«n»} «A_i»`,t`\bigcup`,null,2,'并集');
 add('bca','Indexed intersection',t`\bigcap_{«i=1»}^{«n»} «A_i»`,t`\bigcap`,null,2,'交集');
 add('set','Set builder',t`\left\{«x» \mid «P(x)»\right\}`,null,null,4,'集合');

 group('Limits');
 add('limn','Sequence limit',t`\lim_{«n»\to «\infty»}`,t`\lim`,null,2,'极限 无穷');
 add('limx','Function limit',t`\lim_{«x»\to «a»}`,null,null,2,'极限 函数');
 add('limr','Right-hand limit',t`\lim_{«x»\to «a»^{+}}`,null,null,2,'右极限');
 add('liml','Left-hand limit',t`\lim_{«x»\to «a»^{-}}`,null,null,2,'左极限');
 add('limsup','Limit superior',t`\limsup_{«n»\to «\infty»}`,t`\limsup`,null,2,'上极限');
 add('liminf','Limit inferior',t`\liminf_{«n»\to «\infty»}`,t`\liminf`,null,2,'下极限');
 add('seq','Sequence',t`(«x_n»)_{«n=1»}^{«\infty»}`,null,null,2,'数列');
 add('subseq','Subsequence',t`(«x_{n_k}»)_{«k=1»}^{«\infty»}`,null,null,2,'子列');
 add('conv','Converges to',t`«x_n» \to «x»`,null,null,2,'收敛');
 add('nconv','Does not converge to',t`«x_n» \not\to «x»`,null,null,2,'发散 不收敛');
 add('up','Increases to',t`«x_n» \uparrow «x»`,t`\uparrow`,null,2,'↑ 递增');
 add('down','Decreases to',t`«x_n» \downarrow «x»`,t`\downarrow`,null,2,'↓ 递减');
 add('sup','Supremum',t`\sup «A»`,t`\sup`,null,2,'上确界');
 add('inf','Infimum',t`\inf «A»`,t`\inf`,null,2,'下确界');
 add('min','Minimum',t`\min «A»`,t`\min`,null,2,'最小值');
 add('max','Maximum',t`\max «A»`,t`\max`,null,2,'最大值');

 group('Differentiation');
 add('der','First derivative',"«f»'(«x»)",null,null,2,'prime 导数');
 add('dder','Second derivative',"«f»''(«x»)",null,null,2,'二阶导数');
 add('nder','Nth derivative','«f»^{(«n»)}(«x»)',null,null,2,'高阶导数');
 add('ddx','Differentiation operator',t`\frac{d}{d«x»}`,null,null,2,'derivative 求导');
 add('dydx','Derivative',t`\frac{d«y»}{d«x»}`,null,null,2,'微分 导数');
 add('ddy','Second order derivative',t`\frac{d^2«y»}{d«x»^2}`,null,null,2,'二阶导数');
 add('pd','Partial derivative',t`\frac{\partial «f»}{\partial «x»}`,null,null,2,'偏导');
 add('pdd','Mixed partial derivative',t`\frac{\partial^2 «f»}{\partial «x»\partial «y»}`,null,null,2,'混合偏导');
 symbol('partial','Partial','partial','∂ 偏导');
 symbol('grad','Gradient','nabla','∇ grad 梯度');
 add('lap','Laplacian',t`\Delta «f»`,null,null,2,'拉普拉斯');
 add('df','Total derivative','D«f»(«x»)',null,null,2,'全微分');
 add('hess','Hessian','D^2«f»(«x»)',null,null,2,'海森矩阵');

 group('Integration');
 symbol('int','Integral','int','∫ 积分');
 symbol('iint','Double integral','iint','∬ 二重积分');
 symbol('iiint','Triple integral','iiint','∭ 三重积分');
 symbol('oint','Contour integral','oint','∮ 曲线积分');
 add('intab','Definite integral',t`\int_{«a»}^{«b»} «f(x)»\,d«x»`,null,null,4,'积分');
 add('intinf','Improper integral',t`\int_{«0»}^{«\infty»} «f(x)»\,d«x»`,null,null,4,'反常积分');
 add('intr','Integral over the real line',t`\int_{-\infty}^{\infty} «f(x)»\,d«x»`,null,null,4,'积分');
 add('intmu','Measure integral',t`\int_{«X»} «f»\,d«\mu»`,null,null,2,'Lebesgue 测度 积分');
 add('intdg','Stieltjes integral',t`\int_{«a»}^{«b»} «f»\,d«g»`,null,null,2,'积分');
 add('eval','Evaluate at bounds',t`\left.«F(x)»\right|_{«a»}^{«b»}`,null,null,2,'endpoint 积分');
 add('dx','Differential',t`\,d«x»`,null,null,2,'微分');

 group('Series');
 symbol('sum','Sum','sum','∑ 求和');
 symbol('prod','Product','prod','∏ 连乘');
 add('binom','Binomial coefficient',t`\binom{«n»}{«k»}`,t`\binom`,null,2,'组合');
 add('sumn','Infinite sum',t`\sum_{«n=1»}^{«\infty»}`,null,null,2,'级数 求和');
 add('sumk','Finite sum',t`\sum_{«k=0»}^{«n»}`,null,null,2,'级数 求和');
 add('prodn','Infinite product',t`\prod_{«n=1»}^{«\infty»}`,null,null,2,'连乘积');
 add('prodk','Finite product',t`\prod_{«k=1»}^{«n»}`,null,null,2,'连乘积');
 add('bigO','Big O','O(«x^n»)',null,null,2,'渐近');
 add('littleo','Little o','o(«x^n»)',null,null,2,'渐近');
 add('pows','Power series',t`\sum_{«n=0»}^{«\infty»} «a_n» «x»^n`,null,null,4,'幂级数');
 add('taylor','Taylor polynomial',t`\sum_{k=0}^{«n»} \frac{«f»^{(k)}(«a»)}{k!}(«x-a»)^k`,null,null,4,'泰勒 多项式');

 group('Topology');
 add('closure','Closure',t`\overline{«A»}`,t`\overline`,null,1,'bar 闭包');
 add('interior','Interior',t`«A»^{\circ}`,null,null,1,'内部');
 add('boundary','Boundary',t`\partial «A»`,null,null,1,'边界');
 add('derived','Derived set',"«A»'",null,null,1,'导集');
 add('ball','Open ball','B_{«r»}(«x»)',null,null,2,'开球');
 add('cball','Closed ball',t`\overline{B}_{«r»}(«x»)`,null,null,2,'闭球');
 add('dist','Distance','d(«x»,«y»)',null,null,2,'metric 距离 度量');
 add('diam','Diameter',t`\operatorname{diam}(«A»)`,null,null,2,'直径');
 add('cl','Closure operator',t`\operatorname{cl}(«A»)`,null,null,2,'闭包');
 add('intop','Interior operator',t`\operatorname{int}(«A»)`,null,null,2,'内部');
 for(const [letter,name] of [['U','Open cover'],['T','Topology'],['B','Basis'],['F','Family']])
  add('cal'+letter,name,t`\mathcal{${letter}}`,null,null,1,'拓扑');

 group('Functions');
 add('fn','Function between sets',t`«f»\colon «X» \to «Y»`,null,null,4,'函数 映射');
 add('maps','Function rule',t`«x» \mapsto «f(x)»`,null,null,4,'映射');
 add('pre','Preimage','«f»^{-1}(«A»)',null,null,2,'inverse image 原像');
 add('compose','Composite function',t`«f» \circ «g»`,null,null,2,'复合函数');
 add('cab','Continuous functions','C([«a»,«b»])',null,null,2,'连续函数');
 add('ck','Differentiable functions',t`C^{«k»}(«\Omega»)`,null,null,2,'可微函数');
 add('lp','Lp space','L^{«p»}(«X»)',null,null,2,'可积函数');
 add('norminf','Supremum norm',t`\lVert «f» \rVert_{\infty}`,null,null,2,'范数');
 add('uc','Uniform convergence',t`«f_n» \rightrightarrows «f»`,t`\rightrightarrows`,null,2,'一致收敛');
 add('inner','Inner product',t`\langle «f», «g»\rangle`,t`\langle`,null,2,'内积');
 add('restriction','Restriction',t`\left.«f»\right|_{«A»}`,null,null,2,'限制');
 add('indicator','Indicator function',t`\mathbf{1}_{«A»}`,null,null,2,'characteristic 示性函数');

 group('Matrices');
 add('vec','Vector',t`\vec{«v»}`,t`\vec`,null,1,'向量');
 add('trans','Transpose',t`«A»^{\mathsf T}`,null,null,1,'转置');
 add('inv','Inverse','«A»^{-1}',null,null,1,'逆矩阵');
 add('det','Determinant',t`\det «A»`,t`\det`,null,1,'行列式');
 add('matrix','Matrix 2 × 2',t`\begin{pmatrix}«a» & «b» \\ «c» & «d»\end{pmatrix}`,null,null,2,'matrix pmatrix 矩阵');
 add('bmat','Bracket matrix',t`\begin{bmatrix}«a» & «b» \\ «c» & «d»\end{bmatrix}`,null,null,2,'矩阵');
 add('mat3','Matrix 3 × 3',t`\begin{pmatrix}«a» & «b» & «c» \\ «d» & «e» & «f» \\ «g» & «h» & «i»\end{pmatrix}`,null,null,4,'矩阵');
 add('col','Column vector',t`\begin{pmatrix}«x» \\ «y»\end{pmatrix}`,null,null,2,'列向量');
 add('row','Row vector',t`\begin{pmatrix}«x» & «y»\end{pmatrix}`,null,null,2,'行向量');
 add('jac','Jacobian','J_{«f»}(«x»)',null,null,2,'雅可比');
 add('vmat','Determinant 2 × 2',t`\begin{vmatrix}«a» & «b» \\ «c» & «d»\end{vmatrix}`,null,null,2,'行列式');

 group('Structures');
 add('paren','Parentheses',t`\left(«x»\right)`,t`\left`,null,2,'round brackets 小括号');
 add('bracket','Square brackets',t`\left[«x»\right]`,null,null,2,'中括号');
 add('brace','Braces',t`\left\{«x»\right\}`,null,null,2,'curly brackets 大括号');
 add('floor','Floor',t`\lfloor «x» \rfloor`,t`\lfloor`,null,1,'取整 下取整');
 add('ceil','Ceiling',t`\lceil «x» \rceil`,t`\lceil`,null,1,'上取整');
 add('overbr','Overbrace',t`\overbrace{«a+\cdots+a»}^{«n»}`,t`\overbrace`,null,2,'上括号');
 add('underbr','Underbrace',t`\underbrace{«a+\cdots+a»}_{«n»}`,t`\underbrace`,null,2,'下括号');
 add('txt','Text in math',t`\text{«text»}`,t`\text`,null,2,'文字');
 add('bf','Bold',t`\mathbf{«x»}`,t`\mathbf`,null,1,'粗体');
 add('bb','Blackboard bold',t`\mathbb{«A»}`,t`\mathbb`,null,1,'双线体');
 add('cal','Calligraphic',t`\mathcal{«A»}`,t`\mathcal`,null,1,'花体');
 add('hat','Hat',t`\hat{«x»}`,t`\hat`,null,1,'帽');
 add('tilde','Tilde',t`\tilde{«x»}`,t`\tilde`,null,1,'波浪号');
 add('bar','Bar',t`\bar{«x»}`,t`\bar`,null,1,'上划线');
 add('cases','Piecewise function',t`\begin{cases}«a», & «x\ge 0» \\ «b», & «x<0»\end{cases}`,null,null,4,'cases 分段函数',true);
 add('align','Aligned equations',t`\begin{aligned}«A» &= «B» \\ &= «C»\end{aligned}`,null,null,4,'align 多行 对齐',true);

 // MathML Core browsers may ignore mathvariant on a single letter. Mirror
 // the public corpus renderer, including the legacy letterlike code points.
 const legacy={
  'double-struck':{C:'ℂ',H:'ℍ',N:'ℕ',P:'ℙ',Q:'ℚ',R:'ℝ',Z:'ℤ'},
  script:{B:'ℬ',E:'ℰ',F:'ℱ',H:'ℋ',I:'ℐ',L:'ℒ',M:'ℳ',R:'ℛ',e:'ℯ',g:'ℊ',o:'ℴ'},
  bold:{}
 };
 const start={'double-struck':0x1d538,script:0x1d49c,bold:0x1d400};
 const macros={};
 for(const c of 'RNZQC')macros['\\'+c]=t`\mathbb{${c}}`;
 function math(tex,options={}){
  return katex.renderToString(tex,{
   displayMode:!!options.displayMode,output:'mathml',trust:false,strict:'ignore',
   throwOnError:true,maxSize:20,maxExpand:500,macros:{...macros}
  }).replace(/<(mi|mn) mathvariant="(double-struck|script|bold)">([A-Za-z0-9])<\/\1>/g,
   (original,tag,variant,c)=>{
    const code=c.charCodeAt(0);
    if(code<65&&variant==='script')return original;
    const point=code<65?(variant==='bold'?0x1d7ce:0x1d7d8)+code-48:start[variant]+(code>=97?code-97+26:code-65);
    const letter=legacy[variant][c]||String.fromCodePoint(point);
    return '<'+tag+' mathvariant="normal">'+letter+'</'+tag+'>';
   });
 }
 const previews=new WeakMap();
 function label(item){
  if(!previews.has(item))previews.set(item,math(item.preview||item.tex.replace(/[«»]/g,'')));
  return previews.get(item);
 }

 const map=new Map(items.map(item=>[item.id,item]));
 const values=item=>item.tex.replace(/[«»]/g,'');
 const index=items.map(item=>({
  item,exact:[item.key,item.command?.slice(1),item.name,item.tags.split(' ')[0]],
  commands:values(item).match(/\\[A-Za-z]+/g)||[],
  terms:[item.name,item.tags,item.key,item.command?.slice(1),item.group,values(item)]
   .filter(Boolean).join(' ').replace(/\\/g,' ').toLowerCase()
 }));
 function search(query){
  const q=query.trim().replace(/^\\/,'');
  if(!q)return items;
  const parts=q.toLowerCase().split(/[\\\s]+/).filter(Boolean);
  const command='\\'+q,hasSlash=query.startsWith('\\');
  const literal=[],exact=[],templates=[],prefix=[],first=[],rest=[];
  for(const {item,terms,exact:keys,commands} of index){
   // A search for \int should surface definite integrals before "integers".
   if(query===item.command||query===values(item))literal.push(item);
   else if(keys.includes(q))exact.push(item);
   else if(commands.includes(command))templates.push(item);
   else if(item.command?.startsWith(command))prefix.push(item);
   else if(parts.every(part=>terms.includes(part))){
    (terms.split(' ').some(word=>word.startsWith(parts[0]))?first:rest).push(item);
   }
  }
  return hasSlash?[...literal,...templates,...prefix,...exact,...first,...rest]:
    [...literal,...exact,...templates,...prefix,...first,...rest];
 }

 const storageKey='analysis.math-tools.v1';
 const filter=rows=>Array.isArray(rows)?[...new Set(rows.filter(id=>map.has(id)))]:[];
 function read(){
  try{
   const data=JSON.parse(localStorage.getItem(storageKey)||'{}');
   return {favorites:filter(data?.favorites),recent:filter(data?.recent).slice(0,12)};
  }catch{return {favorites:[],recent:[]}}
 }
 function write(favorites,recent){
  try{localStorage.setItem(storageKey,JSON.stringify({favorites,recent}));return true}
  catch{return false}
 }
 function record(item,recent){
  if(!map.has(item.id)||recent[0]===item.id)return recent;
  return [item.id,...recent.filter(id=>id!==item.id)].slice(0,12);
 }
 // Also track keyboard insertions made before the palette first opens.
 function remember(item){
  const {favorites,recent}=read(),updated=record(item,recent);
  if(updated!==recent)write(favorites,updated);
 }
 const bookmark='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M10 1.8l2.55 5.3 5.84.78-4.25 4.06 1.05 5.8L10 15l-5.19 2.74 1.05-5.8-4.25-4.06 5.84-.78z"/></svg>';
 const clock='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="10" cy="10" r="8"/><path d="M10 5v5l3 2"/></svg>';
 function mount(container,insert){
  const scope=new AbortController(), opts={signal:scope.signal};
  const root=document.createElement('div');root.className='tb-palette';
  root.innerHTML='<div class="tb-search"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="8" cy="8" r="6"/><path d="m13 13 5 5"/></svg>'+
   '<input type="search" aria-label="Find symbol" placeholder="Find a symbol" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="100">'+
   '<button type="button" class="tb-close" aria-label="Close toolbox" title="Close toolbox"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'+
   '<div class="tb-nav"><select aria-label="Symbol category"></select>'+
   '<button type="button" aria-label="Favorites" title="Favorites" aria-pressed="false">'+bookmark+'</button>'+
   '<button type="button" aria-label="Recent" title="Recently used" aria-pressed="false">'+clock+'</button></div>'+
   '<div class="tb-scroll"><div class="tb-grid" role="group" aria-label="Math symbols"></div><div class="tb-blank" hidden></div></div>'+
   '<div class="tb-info"><div class="tb-hint"></div><button class="tb-edit" type="button" aria-label="Edit favorites" aria-pressed="false">'+bookmark+'<span>Edit favorites</span></button></div>'+
   '<span class="tb-live" role="status"></span>';
  container.replaceChildren(root);
  const get=s=>root.querySelector(s),find=get('input'),select=get('select');
  const [fav,rec]=root.querySelectorAll('.tb-nav button');
  const grid=get('.tb-grid'),blank=get('.tb-blank'),scroll=get('.tb-scroll'),hint=get('.tb-hint'),edit=get('.tb-edit'),message=get('.tb-live');
  for(const group of [...groups,'Favorites','Recent'])select.add(new Option(group,group));
  let {favorites,recent}=read(),editing=false,previous='Common',blocked=false,composing=false;
  function rememberHere(item){
   const updated=record(item,recent);
   if(updated===recent)return;
   recent=updated;blocked=!write(favorites,recent);
   // Keep the grid stable under the pointer. Reorder Recent on next open.
  }
  const shortcutFor=(item,tab)=>item.mode?(item.display?'$$':'$'):item.key+tab;
  function describe(item){
   hint.replaceChildren();
   if(!item){
    hint.textContent=editing?'Select symbols to add or remove.':blocked?'Preferences are temporary.':
     matchMedia('(hover:hover)').matches?'Hover for LaTeX and shortcuts.\nShift + click to favorite.':
     'Tap to insert at the cursor.\nChoose a category above.';
    return;
   }
   const name=document.createElement('span'),cmd=document.createElement('code');
   name.textContent=item.name;
   const code=item.preview&&item.mode?item.preview.replace(/\\/g,''):values(item);
   cmd.textContent=code;
   cmd.title=code;
   const shortcut=document.createElement('kbd');shortcut.textContent=shortcutFor(item,' ⇥');
   hint.append(name,shortcut,cmd);
  }
  function stylePin(b,item){
   const pinned=favorites.includes(item.id);
   b.classList.toggle('tb-pinned',pinned);
   if(editing)b.setAttribute('aria-pressed',String(pinned));
   else b.removeAttribute('aria-pressed');
   b.title=item.name+' · '+(editing?(pinned?'Remove from favorites':'Add to favorites'):shortcutFor(item,' + Tab'));
  }
  function togglePin(b,item){
   const was=favorites.includes(item.id);
   if(was)favorites=favorites.filter(id=>id!==item.id);else favorites.push(item.id);
   blocked=!write(favorites,recent);stylePin(b,item);
   message.textContent=item.name+(was?' removed from favorites.':' added to favorites.');
   if(!editing&&select.value==='Favorites'&&!find.value.trim())draw(true);
  }
  function choose(b){
   const item=map.get(b.dataset.id);
   if(editing){togglePin(b,item);return}
   insert(item);
  }
  function draw(keepScroll=false){
   const stored=keepScroll?scroll.scrollTop:0;
   const term=find.value.trim(),category=select.value;
   const list=term?search(term):category==='Favorites'?favorites.map(k=>map.get(k)):
    category==='Recent'?recent.map(k=>map.get(k)):items.filter(item=>item.group===category);
   fav.setAttribute('aria-pressed',String(!term&&category==='Favorites'));
   rec.setAttribute('aria-pressed',String(!term&&category==='Recent'));
   if(term){
    if(!select.querySelector('option[value=""]'))select.prepend(new Option('All categories',''));
    select.value='';
   }else select.querySelector('option[value=""]')?.remove();
   grid.classList.toggle('tb-pinning',editing);
   grid.replaceChildren();blank.hidden=!!list.length;
   blank.textContent=term?'No matches. Try a name, symbol or command.':
     category==='Favorites'?'Choose Edit favorites to save symbols here.':'Symbols you insert will appear here.';
   const fragment=document.createDocumentFragment();
   for(const item of list){
    const b=document.createElement('button');
    b.type='button';b.dataset.id=item.id;b.dataset.key=item.key;
    b.className='tb-symbol tb-span'+item.span;b.tabIndex=fragment.childElementCount?-1:0;
    b.setAttribute('aria-label',item.name);
    try{b.innerHTML=label(item)}
    catch{b.textContent=item.key}
    stylePin(b,item);fragment.append(b);
   }
   grid.append(fragment);scroll.scrollTop=stored;
   if(term)message.textContent=list.length===1?'1 match':list.length+' matches';
   else if(!keepScroll)message.textContent='';
   describe(null);
  }
  let category=groups[0];
  function open(name){
   if(groups.includes(name))previous=name;
   find.value='';category=name;select.value=name;draw();
  }
  function pinMode(on){
   editing=on;
   edit.setAttribute('aria-pressed',String(on));
   edit.querySelector('span').textContent=on?'Done':'Edit favorites';
   if(on&&!find.value.trim()&&category==='Favorites'&&!favorites.length)open(previous);
   else draw(true);
  }
  function focusSymbol(button){
   if(!button)return;
   const old=grid.querySelector('[tabindex="0"]');
   if(old)old.tabIndex=-1;
   button.tabIndex=0;button.focus({preventScroll:true});
   const top=button.offsetTop;
   if(top<scroll.scrollTop)scroll.scrollTop=top;
   else if(top+button.offsetHeight>scroll.scrollTop+scroll.clientHeight)
    scroll.scrollTop=top+button.offsetHeight-scroll.clientHeight;
  }
  grid.addEventListener('keydown',e=>{
   const b=e.target.closest('.tb-symbol');
   if(!b||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
   e.preventDefault();let next;
   if(e.key==='ArrowLeft')next=b.previousElementSibling;
   else if(e.key==='ArrowRight')next=b.nextElementSibling;
   else if(e.key==='Home')next=grid.firstElementChild;
   else if(e.key==='End')next=grid.lastElementChild;
   else{
    const dir=e.key==='ArrowUp'?-1:1,x=b.offsetLeft+b.offsetWidth/2;
    const candidates=[...grid.children].filter(el=>dir*(el.offsetTop-b.offsetTop)>0);
    const score=el=>Math.abs(el.offsetTop-b.offsetTop)*1000+Math.abs(el.offsetLeft+el.offsetWidth/2-x);
    next=candidates.sort((a,b)=>score(a)-score(b))[0];
    if(!next&&dir===-1)find.focus();
   }
   focusSymbol(next);
  });
  grid.addEventListener('mousedown',e=>{if(e.target.closest('.tb-symbol'))e.preventDefault()});
  grid.addEventListener('click',e=>{
   const b=e.target.closest('.tb-symbol');if(!b)return;
   if(e.shiftKey&&!editing)togglePin(b,map.get(b.dataset.id));
   else choose(b);
  });
  for(const event of ['pointerover','focusin'])grid.addEventListener(event,e=>{
   const b=e.target.closest('.tb-symbol');if(b)describe(map.get(b.dataset.id));
  });
  select.onchange=()=>open(select.value||category);
  get('.tb-close').onclick=()=>document.getElementById('toggle-toolbox')?.click();
  fav.onclick=()=>open(category==='Favorites'&&!find.value.trim()?previous:'Favorites');
  rec.onclick=()=>open(category==='Recent'&&!find.value.trim()?previous:'Recent');
  edit.onclick=()=>pinMode(!editing);
  find.oncompositionstart=()=>{composing=true};
  find.oncompositionend=()=>{composing=false;refresh()};
  function refresh(){if(!composing){if(!find.value.trim())select.value=category;draw()}}
  find.oninput=refresh;
  find.onkeydown=e=>{
   if(e.isComposing||composing||e.keyCode===229)return;
   if(e.key==='ArrowDown'){e.preventDefault();focusSymbol(grid.firstElementChild)}
   if(e.key==='Enter'&&find.value.trim()){
    e.preventDefault();
    if(grid.firstElementChild)choose(grid.firstElementChild);
   }
  };
  root.addEventListener('keydown',e=>{
   if(e.key!=='Escape'||composing||e.isComposing)return;
   if(find.value){open(category);find.focus()}
   else if(editing)pinMode(false);
   else return;
   e.preventDefault();e.stopPropagation();
  });
  window.addEventListener('storage',e=>{
   if(e.key!==storageKey&&e.key!==null)return;
   ({favorites,recent}=read());
   if(!editing&&!find.value.trim()&&(category==='Favorites'||category==='Recent')){draw(true);return}
   for(const b of grid.children)stylePin(b,map.get(b.dataset.id));
  },opts);
  draw();
  function destroy(){scope.abort();root.remove()}
  return {destroy,remember:rememberHere};
 }
 return {items,groups,mount,math,label,remember};
})();

