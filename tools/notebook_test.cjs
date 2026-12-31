// Browser-level notebook tests. Use throwaway profiles, a loopback server and a local copy.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require(path.join(require('os').homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))); }

const entry = path.resolve(__dirname, '../index.html');
const file = pathToFileURL(entry).href;
const progress = {
  format: 'analysis-marks-v1', flags: { '872': 3, '1088': 5 },
  session: { ids: [872, 1088, 17], pos: 0, key: 'qatest', topic: 0, pool: 0, lo: 1, hi: 7, exclude: false, include: false }
};
const proof = String.raw`Let $\varepsilon>0$.
$$\lim_{n\to\infty}\frac{1}{n}=0.$$`;
const draft = 'A second attempt on the next problem';
const title = 'Proof <img src=x onerror=alert(1)> & "notes"';
const errors = [];

async function open(context, url) {
  const p = await context.newPage();
  p.setDefaultTimeout(10000);
  p.on('dialog', d => {
    if (d.type() !== 'confirm') errors.push(d.message());
    d.accept();
  });
  p.on('pageerror', err => errors.push(String(err)));
  p.on('request', r => {
    if (/^https?:/.test(r.url()) && !url.startsWith(r.url())) errors.push('Unexpected request ' + r.url());
  });
  await p.goto(url);
  return p;
}
async function waitRecords(p, n, expected) {
  await p.waitForFunction(async ([n, expected]) => {
    const rows = await Notebook.list(n);
    return rows.length === expected.length &&
      expected.every(([text, draft = false]) => rows.some(r => r.problem === n && r.draft === draft && r.text === text));
  }, [n, expected]);
}
async function state(p) {
  return p.evaluate(async () => {
    const { records, blobs } = await Notebook.snapshot();
    const files = {};
    for (const [key, blob] of blobs) {
      files[key] = btoa(Array.from(new Uint8Array(await blob.arrayBuffer()), b => String.fromCharCode(b)).join(''));
    }
    return {
      progress: JSON.parse(localStorage.getItem('analysis.archive.v1')),
      records: records.sort((a, b) => a.id.localeCompare(b.id)), files
    };
  });
}
async function create(p) {
  // A real handwritten-PDF substitute and a valid image, generated entirely offline.
  const fixture = await p.context().newPage();
  await fixture.setContent('<p>Convergence proof</p>');
  const pdf = await fixture.pdf({format: 'A6'});
  const png = await fixture.screenshot({clip: {x: 0, y: 0, width: 190, height: 45}});
  await fixture.close();

  await p.setInputFiles('#file', { name: 'progress.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(progress)) });
  await p.waitForFunction(() => document.querySelector('#import-note').textContent.includes('imported'));
  await p.locator('a[href="#set/qatest/1"]').first().click();
  await p.click('#write-solution');
  await p.fill('#solution-title', title);
  await p.fill('#solution-text', proof);
  await p.setInputFiles('#solution-files', [
    {name: '手写证明 ε.pdf', mimeType: 'application/pdf', buffer: pdf},
    {name: 'proof.png', mimeType: 'image/png', buffer: png}
  ]);
  await p.waitForFunction(async () => (await Notebook.list(872)).some(r => r.draft && r.files.length === 2 && r.text === document.querySelector('#solution-text').value));
  await p.waitForSelector('#preview-content math');
  assert.equal(await p.locator('#preview-content math').count(), 2);
  await p.click('#save-solution');
  await waitRecords(p, 872, [[proof]]);
  await p.reload();
  assert(!await p.isVisible('#history'));
  await p.click('#show-solutions');
  await p.waitForSelector('#history math');
  assert((await p.innerText('#history')).includes(title));
  assert.equal(await p.locator('#history img[src="x"]').count(), 0);
  assert.equal(await p.locator('#history math').count(), 2);
  await p.setViewportSize({ width: 320, height: 720 });
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

  // Submit another solution with no text and a pasted image.
  await p.click('#write-solution');
  await p.locator('#solution-text').evaluate((field, base64) => {
    const items = new DataTransfer();
    const bytes = Uint8Array.from(atob(base64), ch => ch.charCodeAt(0));
    items.items.add(new File([bytes], 'pasted.png', {type:'image/png'}));
    field.focus();
    field.dispatchEvent(new ClipboardEvent('paste', {clipboardData: items, bubbles: true, cancelable: true}));
  }, png.toString('base64'));
  await p.waitForFunction(async () => (await Notebook.list(872)).some(r => r.draft && r.files.length === 1));
  await p.click('#save-solution');
  await waitRecords(p, 872, [[proof], ['']]);

  // Navigate in the same event loop turn as the edit, before the debounce can fire.
  await p.getByRole('link', {name:'Next', exact:true}).click();
  await p.waitForSelector('h1:has-text("01088")');
  await p.click('#write-solution');
  await p.locator('#solution-text').evaluate((field, text) => {
    field.value = text;
    field.dispatchEvent(new Event('input', {bubbles:true}));
    document.querySelector('.controls a[href$="/3"]').click();
  }, draft);
  await p.waitForSelector('h1:has-text("00017")');
  await waitRecords(p, 1088, [[draft, true]]);
  await waitRecords(p, 17, []);
  const before = await state(p);
  assert.deepEqual(before.progress, {...progress, session: {...progress.session, pos:2}});
  assert.equal(before.records.length, 3);
  for (const r of before.records) for (const f of r.files) {
    const original = f.type === 'application/pdf' ? pdf : png;
    assert.equal(f.size, original.length);
    assert(original.equals(Buffer.from(before.files[f.id], 'base64')), f.name);
  }
  await p.getByRole('link', {name:'My Problems', exact:true}).click();
  await p.getByRole('link', {name:/My Solutions/}).click();
  await p.waitForSelector('.list a[href^="#problem/00872"]');
  const download = p.waitForEvent('download');
  await p.click('#export-all');
  const zip = fs.readFileSync(await (await download).path());
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  return {zip, before};
}

async function restore(p, {zip, before}) {
  const upload = async (buffer, valid) => {
    await p.locator('#import-note').evaluate(note => { note.textContent = ''; });
    await p.setInputFiles('#all-file', {name:'notebook.zip', mimeType:'application/zip', buffer});
    await p.waitForFunction(valid => {
      const msg = document.querySelector('#import-note').textContent;
      return valid ? /imported|restored|merged/i.test(msg) : /invalid|failed|corrupt|could not|damaged|not a valid/i.test(msg);
    }, valid);
  };
  for (const buffer of [zip, zip, zip.subarray(0, Math.floor(zip.length / 2))]) {
    await upload(buffer, buffer === zip);
    assert.deepEqual(await state(p), before);
  }
  await p.reload();
  assert.deepEqual(await state(p), before);
  await p.goto(file + '#problem/01088');
  await p.click('.resume-draft');
  assert.equal(await p.inputValue('#solution-text'), draft);
  await p.click('#cancel-solution');
  await waitRecords(p, 1088, [[draft, true]]);
  await p.goto(file + '#problem/00872');
  await p.click('#show-solutions');
  await p.waitForSelector('#history math');
  const img = p.locator('#history img').first();
  await img.scrollIntoViewIfNeeded();
  await p.waitForFunction(() => document.querySelector('#history img').naturalWidth > 0);
  await p.locator('#history .delete-solution').first().click();
  await waitRecords(p, 872, [[proof]]);
  assert.equal((await state(p)).records.length, 2);
}

async function conflict(p, url) {
  await p.goto(url + '#problem/00872');
  const q = await open(p.context(), p.url());
  for (const tab of [p, q]) {
    await tab.click('#show-solutions');
    await tab.locator('#history .edit-solution').last().click();
    assert.equal(await tab.inputValue('#solution-text'), proof);
  }
  await p.fill('#solution-text', 'Tab One');
  await p.click('#save-solution');
  await waitRecords(p, 872, [['Tab One'], ['']]);
  await q.fill('#solution-text', 'Tab Two');
  await q.click('#save-solution');
  await waitRecords(q, 872, [['Tab One'], ['Tab Two'], ['']]);
  const snap = await state(q);
  for (const rec of snap.records.filter(r => r.text.startsWith('Tab '))) {
    assert.equal(rec.files.length, 2);
    assert(rec.files.every(f => snap.files[f.id]));
  }
  await q.close();
}

async function failures(context, url) {
  await context.addInitScript(() => {
    if (location.hash === '#problem/00010') {
      IDBFactory.prototype.open = () => {throw new DOMException('Storage disabled', 'SecurityError');};
    }
    for (const name of ['put','add']) {
      const original = IDBObjectStore.prototype[name];
      IDBObjectStore.prototype[name] = function (...args) {
        if (window.simulateFull) throw new DOMException('Storage full', 'QuotaExceededError');
        return original.apply(this, args);
      };
    }
  });
  const p = await open(context, url + '#problem/00010');
  await p.click('[data-mark="1"]');
  await p.reload();
  await p.waitForSelector('[data-mark="1"][aria-pressed="true"]');
  await p.goto(url + '#practice/all/0/1/7');
  await p.click('#generate');
  await p.waitForSelector('.controls');
  await p.close();

  const q = await open(context, url + '#problem/00011');
  await q.click('#write-solution');
  await q.evaluate(() => { window.simulateFull = true; });
  const text = '<img src=x onerror=alert(1)> $\\href{https://example.invalid}{Link}$ $\\frac{$';
  await q.fill('#solution-text', text);
  await q.waitForFunction(() => /failed|could not|not saved|unsaved|full/i.test(document.querySelector('#solution-status').textContent));
  assert.equal(await q.inputValue('#solution-text'), text);
  await waitRecords(q, 11, []);
  await q.waitForSelector('#preview-content');
  await q.locator('#preview-content').filter({hasText:'<img src=x onerror=alert(1)>'}).waitFor();
  assert.equal(await q.locator('#preview-content img, #preview-content a, #preview-content script').count(), 0);
  await q.evaluate(() => { window.simulateFull = false; });
  await q.click('#save-solution');
  await waitRecords(q, 11, [[text]]);
}

async function run() {
  const body = fs.readFileSync(entry);
  const server = http.createServer((req, res) => {
    if (req.url !== '/') return res.writeHead(204).end();
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}).end(body);
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  let browser;
  try {
    const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    browser = await chromium.launch({headless:true, executablePath:process.env.EDGE || (fs.existsSync(chrome) ? chrome : undefined),
      args:['--no-first-run','--disable-background-networking']});
    const source = await browser.newContext();
    const p = await open(source, url + '#my');
    const archive = await create(p);
    console.log('Passed legacy progress, LaTeX, attachments, paste, rapid navigation and ZIP export');
    const dest = await browser.newContext();
    await restore(await open(dest, file + '#my'), archive);
    console.log('Passed HTTP to file restore, exact bytes, duplicate and corrupt imports, draft recovery and deletion');
    await conflict(p, url);
    console.log('Passed concurrent edit preservation');
    await failures(await browser.newContext(), url);
    assert.deepEqual(errors, []);
    console.log('Passed unavailable storage, quota errors and malformed user content in Chromium', browser.version());
  } finally {
    await browser?.close();
    server.close();
  }
}
run().catch(err => {console.error(err, errors); process.exitCode = 1;});
