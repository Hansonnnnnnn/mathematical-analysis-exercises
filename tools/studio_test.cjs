// Exercise a release build offline, using isolated profiles and no real clipboard.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require(path.join(require('os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))); }

const url = pathToFileURL(path.resolve(__dirname, '../index.html')).href;
const field = '#solution-text', view = '#preview-content', tools = '#math-toolbox';
const menu = '#writing-suggestions', errors = [];
const symbol = key => tools + ' button[data-key="' + key + '"]';
const value = p => p.inputValue(field);
const type = (p, text) => p.locator(field).pressSequentially(text);
const cursor = p => p.locator(field).evaluate(e => [e.selectionStart, e.selectionEnd]);
async function shot(p, name) {
  if(process.env.STUDIO_SHOTS === '1') {
    const folder=path.resolve(__dirname,'../cache');
    fs.mkdirSync(folder,{recursive:true});
    await p.screenshot({path:path.join(folder,'studio-'+name+'.png'),fullPage:true});
  }
}
const select = (p, a, b = a) => p.locator(field).evaluate((e, [a,b]) => {
  e.focus(); e.setSelectionRange(a,b);
}, [a,b]);
async function preview(p, count, part = '') {
  await p.waitForFunction(([sel, n, text]) => {
    const area = document.querySelector(sel);
    return area?.offsetWidth && area.querySelectorAll('math').length === n && area.textContent.includes(text);
  }, [view, count, part]);
}
async function fit(p) {
  const issues = await p.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page scrolls horizontally');
    for (const e of document.querySelectorAll('#editor button, #solution-text, #writing-suggestions, #preview-content')) {
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || e.closest('[hidden]')) continue;
      if (r.left < -1 || r.right > innerWidth + 1) out.push(e.id || e.getAttribute('aria-label'));
    }
    return out;
  });
  assert.deepEqual(issues, [], 'Overflow at ' + p.viewportSize().width + 'px: ' + issues.join(', '));
}
async function open(browser, mobile) {
  const p = await browser.newPage({ viewport:mobile ? {width:390,height:844} : {width:1600,height:960},
    hasTouch:mobile, isMobile:mobile });
  p.setDefaultTimeout(8000);
  p.on('pageerror', e => errors.push(e.message));
  p.on('request', r => { if (!/^(file|blob|data):/.test(r.url())) errors.push(r.url()); });
  await p.goto(url + '#problem/00872');
  assert(!await p.isVisible(tools));
  assert(!await p.isVisible(view));
  await p.click('#write-solution');
  await p.waitForSelector(field);
  return p;
}
async function live(p) {
  const proof = 'Price \\$5. Given $\\varepsilon>0$,\n$$\\lim_{n\\to\\infty}\\frac{1}{n}=0.$$';
  assert.equal(await p.getAttribute('#solution-preview','aria-pressed'), 'true');
  await p.fill(field, proof);
  await preview(p, 2, '$5');
  await shot(p,'proof');
  assert.equal(await p.locator(view + ' math[display="block"]').count(), 1);
  const first = await p.locator(view + ' math').evaluateAll(nodes => nodes.map(e => e.outerHTML));
  await p.locator(view + ' math').last().click();
  const [from,to] = await cursor(p);
  assert.equal(proof.slice(from,to), '\\lim_{n\\to\\infty}\\frac{1}{n}=0.');
  assert(await p.locator(field).evaluate(e=>document.activeElement===e));
  for (const tail of [' $\\frac{1}{', ' $\\notARealCommand{y}$', ' $$\\sqrt{x}']) {
    await p.fill(field, proof + tail);
    await preview(p, 2, tail.trim());
    assert.equal(await value(p), proof + tail);
  }
  await p.fill(field, proof);
  await preview(p, 2, '$5');
  await select(p, 3, 8);
  for (const toggle of ['#solution-preview', '#toggle-toolbox', '#toggle-focus']) {
    await p.click(toggle);
    if (toggle === '#solution-preview') assert(!await p.isVisible(view));
    if (toggle === '#toggle-focus') {
      await p.click('#reference-toggle');
      assert(await p.isVisible('#reference .statement'));
      await fit(p);
    }
    await p.click(toggle);
    assert.deepEqual(await cursor(p), [3,8]);
    assert.equal(await value(p), proof);
  }
  await p.locator(field).press('Control+Enter');
  await p.waitForSelector('#show-solutions');
  assert(!await p.isVisible('#history'));
  await p.click('#show-solutions');
  await p.waitForSelector('#history math');
  assert.deepEqual(await p.locator('#history math').evaluateAll(ns => ns.map(n => n.outerHTML)), first);
  await p.click('#history .edit-solution');
  assert.equal(await value(p), proof);
  await preview(p, 2, '$5');
  await p.click('#cancel-solution');
  await p.click('#write-solution');
  console.log('Live math, malformed input, preserved selection, save and reopen passed.');
}
async function keyboard(p) {
  const key = k => p.keyboard.press(k);
  await type(p,'Proof: ff');
  assert(!await p.isVisible(menu));
  await key('Tab');
  assert(!await p.locator(field).evaluate(e => document.activeElement === e), 'ordinary Tab was swallowed');
  assert.equal(await value(p), 'Proof: ff');
  await p.fill(field,'');
  await type(p,'Given \\varepsilon');
  await key('Tab');
  assert.equal(await value(p),'Given $\\varepsilon$');
  await p.fill(field,'');
  await type(p,'$\\s');
  const options=p.locator(menu+' [role=option]');
  await options.nth(1).waitFor();
  await key('ArrowDown');
  assert.equal(await options.nth(1).getAttribute('aria-selected'),'true');
  await key('ArrowUp');
  assert.equal(await options.first().getAttribute('aria-selected'),'true');
  await options.first().click();
  assert(!await p.isVisible(menu));
  assert(await p.locator(field).evaluate(e=>e===document.activeElement));
  await p.fill(field,'');
  await type(p,'$');
  assert.equal(await value(p),'$$');
  assert.deepEqual(await cursor(p),[1,1]);
  await type(p,'$');
  assert.equal(await value(p),'$$$$');
  assert.deepEqual(await cursor(p),[2,2]);
  await type(p,'n$$');
  assert.equal(await value(p),'$$n$$');
  assert.deepEqual(await cursor(p),[5,5]);
  await p.fill(field,'');
  await type(p,'$(');
  assert.equal(await value(p),'$()$');
  await key('Backspace');
  assert.equal(await value(p),'$$');
  await type(p,'ff');
  await key('Tab');
  assert.equal(await value(p),'$\\frac{}{}$');
  await key('Control+z');
  assert.equal(await value(p),'$ff$');
  await key('Control+y');
  assert.equal(await value(p),'$\\frac{}{}$');
  await p.fill(field,'');
  await type(p,'$ff');
  await key('Tab');
  await type(p,'1');
  await key('Tab');
  await type(p,'n');
  await key('Shift+Tab');
  const [a,b] = await cursor(p);
  assert(a >= 7 && b <= 8, 'Shift+Tab should return to the numerator');
  await key('Tab');
  await key('Tab');
  assert.deepEqual(await cursor(p),[12,12]);
  await type(p,'$');
  assert.equal(await value(p),'$\\frac{1}{n}$');
  await preview(p,1);
  await p.fill(field,'');
  await type(p,'$\\fr');
  await p.waitForSelector(menu + ' [role=option]');
  await fit(p);
  await shot(p,'suggestions');
  await key('Escape');
  assert(!await p.isVisible(menu));
  assert.equal(await value(p),'$\\fr$');
  await p.fill(field,'');
  await type(p,'$\\frac');
  await key('Tab');
  assert.equal(await value(p),'$\\frac{}{}$');
  await type(p,'ff');
  await key('Tab');
  assert.equal(await value(p),'$\\frac{\\frac{}{}}{}$');
  await type(p,'1'); await key('Tab'); await type(p,'2');
  await key('Tab'); await key('Tab'); await type(p,'3');
  assert.equal(await value(p),'$\\frac{\\frac{1}{2}}{3}$');
  console.log('Keyboard, undo, redo, menu, nested templates and Tab navigation passed.');
}
async function settings(p) {
  async function configure(smart,operators) {
    await p.click('#editor-options');
    await p.waitForSelector('#studio-settings');
    await p.locator('#smart-input').setChecked(smart);
    if(smart) await p.locator('#operator-input').setChecked(operators);
    else assert(await p.isDisabled('#operator-input'));
    await p.keyboard.press('Escape');
    await p.waitForSelector('#studio-settings',{state:'hidden'});
    await p.fill(field,'');
  }
  await configure(false,false);
  await type(p,'$ff(\\fr');
  assert.equal(await value(p),'$ff(\\fr');
  assert(!await p.isVisible(menu));
  await configure(true,false);
  await type(p,'$x<=y');
  assert.equal(await value(p),'$x<=y$');
  await configure(true,true);
  await type(p,'$x<=y');
  assert.match(await value(p),/^\$x\\leq? +y\$$/);
  await configure(true,false);
  await p.fill(field,'For x in R.');
  await select(p,4,5);
  await p.click('#insert-inline');
  assert.equal(await value(p),'For $x$ in R.');
  await p.fill(field,'x+1');
  await select(p,0,3);
  await p.click('#insert-display');
  assert.match(await value(p),/^\s*\$\$\s*x\+1\s*\$\$\s*$/);
  await p.fill(field,'Given \\(x\\),\n\\[f(x) = 1\\]');
  await preview(p,2,'Given');
  await select(p,8,9);
  await p.click(symbol('ff'));
  assert.equal(await value(p),'Given \\(\\frac{x}{}\\),\n\\[f(x) = 1\\]');
  console.log('Optional assistance, explicit delimiters and wrapping passed.');
}
async function composition(p) {
  await p.fill(field, '');
  const input = p.locator(field);
  await input.focus();
  // Exercise Chromium's composition path without depending on the OS keyboard layout.
  const ime = await p.context().newCDPSession(p);
  await ime.send('Input.imeSetComposition',{text:'$ff',selectionStart:3,selectionEnd:3});
  assert(!await p.isVisible(menu));
  assert.equal(await value(p),'$ff');
  await ime.send('Input.insertText',{text:'证明'});
  await ime.detach();
  assert.equal(await value(p),'证明');
  const clip = ' $ff$ $x<=y$ \\frac{a}{b} $$\\sum_{k=1}^n k$$';
  await input.evaluate((e,text) => {
    const data = new DataTransfer();
    data.setData('text/plain',text);
    const ok = e.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
    if (!ok) throw Error('Text paste prevented');
    e.setRangeText(text,e.selectionStart,e.selectionEnd,'end');
    e.dispatchEvent(new InputEvent('input',{inputType:'insertFromPaste',data:text,bubbles:true}));
  }, clip);
  assert(!await p.isVisible(menu));
  assert.equal(await value(p), '证明'+clip);
  await preview(p,3,'证明');
  console.log('Composition and plain text paste passed.');
}
async function toolbox(p) {
  const audit = await p.evaluate(() => {
    const {items} = Toolbox;
    const bad = [];
    for (const item of items) {
      try {
        if (!item.mode) {
          const tex=item.tex.replace(/«([^»]*)»/g,(_,slot)=>slot||'x');
          if (!Toolbox.math(tex,{displayMode:!!item.display}).includes('<math')) bad.push(item.id);
        }
      } catch(e) {bad.push(item.id + ' ' + e.message)}
    }
    return [items.length,new Set(items.map(i=>i.id)).size,new Set(items.map(i=>i.group)).size,bad];
  });
  assert(audit[0]>=150 && audit[0]===audit[1] && audit[2]>=12);
  assert.deepEqual(audit[3],[]);
  const search = p.locator(tools + ' input[type=search]');
  const tab = name => p.locator(tools).getByRole('button',{name,exact:true});
  if (!await p.isVisible(tools)) await p.click('#toggle-toolbox');
  await p.fill(field,'Given  and y.');
  await select(p,6);
  const searchStatus = p.locator(tools + ' .tb-live');
  await search.fill('integral');
  const integrals = await p.locator(tools + ' .tb-symbol').count();
  assert(integrals > 1);
  assert.equal(await searchStatus.textContent(),integrals + ' matches');
  await search.fill('nosuchsymbolxyz');
  assert.equal(await searchStatus.textContent(),'0 matches');
  await search.fill('');
  assert.equal(await searchStatus.textContent(),'');
  await search.fill('fraction');
  assert.equal(await searchStatus.textContent(),'1 match');
  await p.click(symbol('ff'));
  assert.equal(await value(p),'Given $\\frac{}{}$ and y.');
  assert(await p.locator(field).evaluate(e=>e===document.activeElement));
  await type(p,'a'); await p.keyboard.press('Tab'); await type(p,'b');
  assert.equal(await value(p),'Given $\\frac{a}{b}$ and y.');
  await tab('Recent').click();
  assert(await p.isVisible(symbol('ff')));
  await tab('Edit favorites').click();
  await p.click(symbol('ff'));
  await tab('Edit favorites').click();
  await tab('Favorites').click();
  assert(await p.isVisible(symbol('ff')));
  assert.equal(await value(p),'Given $\\frac{a}{b}$ and y.');
  await p.fill(field,'$x^2+1$');
  await select(p,1,6);
  await p.click(symbol('ff'));
  assert.equal(await value(p),'$\\frac{x^2+1}{}$');
  await type(p,'n');
  const text='$\\frac{x^2+1}{n}$';
  assert.equal(await value(p),text);
  await preview(p,1);
  await p.waitForFunction(async s=>(await Notebook.list(872)).some(r=>r.draft&&r.text===s),text);
  await p.reload();
  await p.click('.resume-draft');
  assert.equal(await value(p),text);
  await preview(p,1);
  if (!await p.isVisible(tools)) await p.click('#toggle-toolbox');
  await tab('Favorites').click();
  assert(await p.isVisible(symbol('ff')));
  console.log(audit[0]+' templates in '+audit[2]+' groups, insertion, selection, favorites and draft restore passed.');
}
async function guide(p){
  await p.fill(field,'Let x+1 be positive.');
  await select(p,4,7);
  await p.click('#keyboard-help');
  await p.fill('#guide-search','fraction');
  await p.locator('#guide-list button:visible').first().click();
  assert.equal(await value(p),'Let $\\frac{x+1}{}$ be positive.');
  assert(await p.locator(field).evaluate(e=>e===document.activeElement));
  await p.keyboard.press('Control+z');
  assert.equal(await value(p),'Let x+1 be positive.');
  assert.deepEqual(await cursor(p),[4,7]);
  await p.locator(field).press('Control+/');
  await p.waitForSelector('#shortcut-guide[open]');
  await p.keyboard.press('Escape');
  await p.waitForSelector('#shortcut-guide',{state:'hidden'});
  const raw='First \\(a+b\\) and then \\[\\frac{1}{2}\\].';
  await p.fill(field,raw);
  await preview(p,2,'First');
  assert.equal(await p.locator(view+' math[display=block]').count(),1);
  console.log('Shortcut lookup, insertion, undo and alternate delimiters passed.');
}
async function longProof(p) {
  const text=Array.from({length:240},(_,i)=>'Step '+i+' $$\\lim_{n\\to\\infty}\\frac{'+(i+1)+'}{n}=0.$$').join('\n');
  const start=Date.now();
  await p.fill(field,text);
  await preview(p,240,'Step 239');
  console.log('240 displays rendered in '+(Date.now()-start)+' ms, including debounce.');
  await p.locator(field).press('Control+Home');
  await p.waitForFunction(sel=>{
    const area=document.querySelector(sel);
    return area.querySelector('math').getBoundingClientRect().top>=area.getBoundingClientRect().top;
  },view);
  await p.locator(field).evaluate(e=>{e.scrollTop=(e.scrollHeight-e.clientHeight)/2});
  await p.waitForFunction(sel=>{
    const area=document.querySelector(sel);
    const line=area.querySelectorAll('math')[120].getBoundingClientRect();
    const frame=area.getBoundingClientRect();
    return line.top>=frame.top && line.bottom<=frame.bottom;
  },view);
  await p.locator(field).press('Control+End');
  await p.waitForFunction(sel=>{
    const area=document.querySelector(sel);
    return area.scrollTop>0 && area.scrollTop+area.clientHeight>=area.scrollHeight-2;
  },view);
  for(let i=0;i<5;i++) await p.fill(field,'Revision '+i+': $x_'+i+'$');
  await preview(p,1,'Revision 4');
  await p.locator(field).evaluate((e,s)=>{
    e.value=s;e.dispatchEvent(new Event('input',{bubbles:true}));location.hash='problem/01088';
  },text);
  await p.waitForSelector('h1:has-text("01088")');
  await p.click('#write-solution');
  await p.fill(field,'Other proof $f(x)$');
  await preview(p,1,'Other proof');
  await p.waitForFunction(async ()=>(await Notebook.list(1088)).some(r=>r.draft&&r.text==='Other proof $f(x)$'));
  assert.equal(await p.locator(view+' math').count(),1);
  assert.equal(await p.evaluate(async ()=>(await Notebook.list(872)).find(r=>r.draft).text),text);
  console.log('Latest preview wins, no cross-problem draft leakage.');
}
async function touch(p) {
  await p.setViewportSize({width:640,height:320});
  await p.tap('#toggle-toolbox');
  assert(await p.locator('.tb-scroll').evaluate(el=>el.clientHeight>=100));
  await p.tap('.tb-search button');
  assert(!await p.isVisible(tools));
  for(const width of [320,390,600,768,1024,1100,1280,1440,1920,390]) {
    await p.setViewportSize({width,height:825});
    await fit(p);
  }
  await p.tap(field);
  if(!await p.isVisible(tools)) await p.tap('#toggle-toolbox');
  await fit(p);
  await shot(p,'touch-toolbox');
  await p.getByRole('button',{name:'Close toolbox',exact:true}).tap();
  assert(!await p.isVisible(tools));
  await p.tap('#toggle-toolbox');
  await p.tap(symbol('ff'));
  await p.keyboard.insertText('1');
  await p.tap('#next-slot');
  await p.keyboard.insertText('n');
  assert.equal(await value(p),'$\\frac{1}{n}$');
  await preview(p,1);
  await fit(p);
  await shot(p,'touch-proof');
  await p.tap('#save-solution');
  await p.waitForSelector('#show-solutions');
  await p.tap('#show-solutions');
  await p.waitForSelector('#history math');
  console.log('Responsive layout and touch input without physical Tab passed.');
}
async function failure(p) {
  // Simulate a rendering failure after starting to edit. The preview must
  // fail locally, continue to save raw input and allow recovery in place.
  await p.locator(view).evaluate(area=>{
    area.replaceChildren=function(){
      delete this.replaceChildren;
      throw new Error('Simulated preview failure');
    };
  });
  const original='Proof $\\lim_{n\\to\\infty}x_n=L$.';
  await p.fill(field,original);
  await p.locator('#math-issue').filter({hasText:/retry/i}).waitFor();
  await p.waitForFunction(async s=>(await Notebook.list(1088)).some(r=>r.draft&&r.text===s),original);
  assert.equal(await value(p),original);
  assert.equal(await p.textContent(view),original);
  await p.click('#math-issue');
  await preview(p,1,'Proof');
  await p.click('#save-solution');
  await p.waitForSelector('#show-solutions');
  assert.deepEqual(await p.evaluate(async ()=>(await Notebook.list(1088)).map(r=>[r.text,r.draft])),[[original,false]]);
  console.log('Rendering fault, raw draft recovery and preview retry passed.');
}
(async()=>{
  const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser=await chromium.launch({headless:true,executablePath:process.env.EDGE||(fs.existsSync(chrome)?chrome:undefined),
    args:['--no-first-run','--disable-background-networking']});
  try {
    const p=await open(browser,false);
    for(const test of [live,keyboard,settings,composition,toolbox,guide,longProof,failure])await test(p);
    await touch(await open(browser,true));
    assert.deepEqual(errors,[]);
    console.log('Studio checks passed. Chromium '+browser.version());
  } finally {await browser.close()}
})().catch(e=>{console.error(e,errors);process.exitCode=1});
