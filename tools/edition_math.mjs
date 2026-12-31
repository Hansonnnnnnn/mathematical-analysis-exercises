import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import path from 'node:path';
import os from 'node:os';
const dir=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/chunks');
let tex,browser;
try{
  tex=await import('katex');
  const dist=path.dirname(createRequire(import.meta.url).resolve('katex'));
  browser=fs.readFileSync(path.join(dist,'katex.min.js'),'utf8');
}catch(err){
  if(!fs.existsSync(dir))throw err;
  const file=path.join(dir,fs.readdirSync(dir).find(f=>/^katex-.*\.mjs$/.test(f)));
  tex=await import(pathToFileURL(file));
  // The fallback build ships the same KaTeX module as a bundled ESM chunk.
  const js=fs.readFileSync(file,'utf8'), end=js.lastIndexOf('export{');
  const name=js.slice(end).match(/(\w+) as default/)[1];
  const body=js.slice(0,end).replace(/^import .*?;\s*const require = .*?;\s*import"[^"]+";/,'');
  if(end<0||body.includes('import.meta'))throw Error('Install the katex npm package');
  browser='window.katex=(()=>{'+body+'\nreturn '+name+'})();';
}
fs.writeFileSync('cache/katex-browser.js',browser);
const inp=JSON.parse(fs.readFileSync('cache/edition-formulas.json','utf8'));
const result={},failed={};
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\n','<br>');
for(const [id,v] of Object.entries(inp)){
 try{
  let m,at=0,html='',re=/(\$\$?)([\s\S]*?)\1/g;
  while((m=re.exec(v))){
   const a=v.slice(at,m.index);if(a.includes('$'))throw Error('Unmatched delimiter');
   const display=m[1].length===2;
   html+=escape(a)+'<span class="'+(display?'display':'inline')+'">'+tex.renderToString(m[2],{output:'mathml',displayMode:m[1].length===2,throwOnError:true,trust:false,strict:'ignore',macros:{'\\R':'\\mathbb{R}','\\N':'\\mathbb{N}','\\Z':'\\mathbb{Z}','\\Q':'\\mathbb{Q}','\\C':'\\mathbb{C}'}})+'</span>';at=re.lastIndex;
  }
  if(v.slice(at).includes('$'))throw Error('Incomplete math');
  result[id]=html+escape(v.slice(at));
 }catch(e){failed[id]=e.message;}
}
fs.writeFileSync("cache/edition-rendered.json",JSON.stringify(result));fs.writeFileSync("cache/edition-errors.json",JSON.stringify(failed,null,2));console.log(Object.keys(result).length,'rendered',Object.keys(failed).length,'errors');
