// Exercise the plain textarea engine in an isolated page, without the notebook.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let chromium;
try{({chromium}=require('playwright'))}catch{
 ({chromium}=require(path.join(require('os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')));
}
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
async function run(){
 const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
 const b=await chromium.launch({headless:true,executablePath:process.env.EDGE||(fs.existsSync(chrome)?chrome:undefined)});
 try{
  const p=await b.newPage({viewport:{width:390,height:760},hasTouch:true});
  p.setDefaultTimeout(3500);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.setContent('<textarea maxlength="200000" style="width:300px;height:185px;font:16px/1.5 monospace"></textarea><button>Save</button>');
  await p.addStyleTag({content:read('writing.css')});
  const toolbox=read('toolbox.js');
  await p.addScriptTag({content:toolbox});
  await p.addScriptTag({content:read('writing.js')});
  await p.evaluate(()=>{
   const input=document.querySelector('textarea');
   window.used=[];window.alerts=[];window.changes=[];
   input.addEventListener('input',()=>changes.push(input.value));
   window.writer=Writing.mount(input,{items:Toolbox.items,onUse:x=>used.push(x.key),onNotice:m=>alerts.push(m)});
   input.focus();
  });
  const el=p.locator('textarea');
  const type=s=>p.keyboard.type(s),key=k=>p.keyboard.press(k);
  const locate=async(a,b=a)=>el.evaluate((x,[i,j])=>{x.focus();x.setSelectionRange(i,j)},[a,b]);
  const init=async(s='',a=s.length,b=a)=>{await el.fill(s);await locate(a,b)};
  const insert=key=>p.evaluate(key=>writer.insert(Toolbox.items.find(x=>x.key===key)),key);
  const value=()=>el.inputValue();
  const expect=async(s,a=s.length,b=a)=>{
   const answer=await el.evaluate(e=>[e.value,e.selectionStart,e.selectionEnd]);
   assert.deepEqual(answer,[s,a,b]);
  };
  const menu=p.locator('#writing-suggestions');
  await type('For all ');await insert('eps');await expect('For all $\\varepsilon$');
  await key('Control+z');await expect('For all ');
  await key('Control+Shift+z');await expect('For all $\\varepsilon$');
  await insert('ge');await insert('del');await expect('For all $\\varepsilon\\geq\\delta$');
  await key('Control+z');await expect('For all $\\varepsilon\\geq$');
  await insert('ff');await type('x');await key('Tab');await type('n');await key('Tab');
  await expect('For all $\\varepsilon\\geq\\frac{x}{n}$');
  await init('$x+1$',1,4);await insert('eps');await expect('$x+1\\varepsilon$',15);
  await key('Control+z');await expect('$x+1$',1,4);
  await locate(0,5);await insert('eps');await expect('$x+1\\varepsilon$');
  await init('$x+1$',1,2);await insert('del');await expect('$\\delta+1$',7);
  await init('x+1',0,3);await insert('ff');await expect('$\\frac{x+1}{}$',12);
  await key('Control+z');await expect('x+1',0,3);
  await insert('pow');await expect('$\\left(x+1\\right)^{n}$',19,20);
  await init('$x+1$',0,5);await insert('sqrt');await expect('$\\sqrt{x+1}$');
  await init('\\(x+1\\)',0,7);await insert('root');await expect('\\(\\sqrt[n]{x+1}\\)',8,9);
  await init('$x$',2);await insert('sub');await expect('$x_{n}$',4,5);
  await init('$x$ and $y$',1,10);assert(!await insert('ff'));await expect('$x$ and $y$',1,10);
  console.log('Selected expressions, wrappers, undo and redo passed.');

  await init();await type('$ff');await key('Tab');await expect('$\\frac{}{}$',7);
  await type('ff');await key('Tab');await expect('$\\frac{\\frac{}{}}{}$',13);
  await key('Control+z');await expect('$\\frac{ff}{}$',9);
  await key('Control+y');await expect('$\\frac{\\frac{}{}}{}$',13);
  await type('1');await key('Tab');await type('2');
  await key('Tab');await key('Tab');await type('3');
  await key('Tab');await type('$');await expect('$\\frac{\\frac{1}{2}}{3}$');
  await init();await type('$$x$$');await expect('$$x$$');
  await init();await type('$$');await key('Backspace');await expect('');
  await type('$([{');await expect('$([{}])$',4);
  await type('x}])$');await expect('$([{x}])$');
  await init();await type('Cost \\$5 ff');assert(!await menu.isVisible());await expect('Cost \\$5 ff');
  await init();await type('$ff');await key('Escape');await key('Tab');assert(!await el.evaluate(e=>e===document.activeElement));
  await init();await type('$\\text{in');assert(!await menu.isVisible());await expect('$\\text{in}$',9);
  await init();await type('$ff');await key('Tab');await type('1');await key('Tab');await type('2');await key('Tab');
  await type('$ for x in');assert(!await menu.isVisible());await expect('$\\frac{1}{2}$ for x in');
  await init();await type('$x');await key('Enter');await key('Enter');await type('ff');assert(!await menu.isVisible());
  console.log('Nested editing, balanced input and keyboard escape passed.');

  await init('\\(x+\\)',4);await type('ff');await key('Tab');await expect('\\(x+\\frac{}{}\\)',10);
  await init('\\[\\]',2);await insert('ff');await expect('\\[\\frac{}{}\\]',8);
  await init();await type('\\eps');await key('Tab');await expect('$\\epsilon$');
  await init();await type('$\\fr');await menu.getByRole('option').first().tap();await expect('$\\frac{}{}$',7);
  await init();await type('$\\sub');await key('ArrowDown');await key('Tab');await expect('$\\subseteq$',10);
  await type('A');await expect('$\\subseteq A$',12);
  await p.evaluate(()=>writer.setOperators(true));
  await init();await type('$x<=y->z<=>a$');await expect('$x\\leq y\\to z\\Leftrightarrow a$');
  await init();await type('$x<=');await key('Control+z');await expect('$x<=$',4);
  await key('Control+y');await expect('$x\\leq$',6);
  await type('>');await key('Control+z');await expect('$x<=>$',5);
  await key('Control+y');await expect('$x\\Leftrightarrow$',17);
  await init();await type('x<=y');await expect('x<=y');
  await p.evaluate(()=>writer.setSmart(false));
  await init();await type('$ff(');await expect('$ff(');assert(!await menu.isVisible());
  await p.evaluate(()=>writer.setSmart(true));
  await init('x'.repeat(199999));assert(!await insert('ff'));assert.equal((await value()).length,199999);
  await p.evaluate(()=>writer.destroy());
  assert.equal(await menu.count(),0);assert.deepEqual(errors,[]);
  console.log('Math modes, suggestions, touch, operators and limits passed.');
 }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
