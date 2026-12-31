import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import os from 'node:os';
const dir=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/chunks');
let tex;
try{tex=await import('katex')}catch{tex=await import(pathToFileURL(path.join(dir,fs.readdirSync(dir).find(f=>/^katex-.*\.mjs$/.test(f)))));}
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
