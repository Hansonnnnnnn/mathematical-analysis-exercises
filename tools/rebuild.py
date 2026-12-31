# Standalone offline rebuild of the edited analysis archive.
from pathlib import Path
import argparse, base64, json, re, subprocess, unicodedata as ud, zlib
D=Path('data')
O=Path('outputs')
A=Path('Analysis')
C=Path('cache')
T=Path('tools')
TOPICS=['','Foundations','Topology','Limits','Continuity','Differentiation','Integration','Series']
def read(p):return p.read_text(encoding='utf-8-sig')
def write(p,s):p.write_text(s,encoding='utf-8',newline='\n')
def j(obj):return json.dumps(obj,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
def bundle(data):
 # Only the immutable, generated corpus is compressed. The decoder never
 # touches imported user files. Keep the public build synchronous and offline.
 raw=j(data).encode('utf-8')
 packed=base64.b64encode(zlib.compress(raw,9)[2:-4]).decode('ascii')
 decoder=read(T/'tiny-inflate.js')
 return '''const {catalog,books,edited,supplement,sourceNotes,searchText}=(()=>{
 const module={};
 '''+decoder+'''
 const packed=atob("'''+packed+'''");
 const input=new Uint8Array(packed.length);
 for(let i=0;i<packed.length;i++)input[i]=packed.charCodeAt(i);
 const raw=module.exports(input,new Uint8Array('''+str(len(raw))+'''));
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
})();
'''
def preserve_alphabets(html):
    # MathML Core implementations may ignore mathvariant on a single letter.
    def glyph(variant,c):
        name={'script':'SCRIPT','bold':'BOLD','double-struck':'DOUBLE-STRUCK'}[variant]
        if c.isascii() and c.isalpha():
            label=name+(' CAPITAL ' if c.isupper() else ' SMALL ')+c.upper()
        elif c.isascii() and c.isdigit():label=name+' '+ud.name(c)
        else:return c
        for prefix in ['MATHEMATICAL ','']:
            try:return ud.lookup(prefix+label)
            except KeyError:pass
        return c
    def replace(m):
        tag,variant,token=m.groups()
        chars=''.join(glyph(variant,c) for c in token)
        return f'<{tag} mathvariant="normal">{chars}</{tag}>' if token!=chars else m[0]
    return re.sub(r'<(mi|mn) mathvariant="(double-struck|script|bold)">([a-zA-Z0-9]+)</\1>',replace,html)

def generate(db):
 C.mkdir(exist_ok=True)
 books=[l.split('|')for l in read(D/'books.txt').splitlines()if l]
 assert [r['id'] for r in db]==list(range(1,len(db)+1))
 issued=json.loads(read(Path('complete-ids.json')))
 keys={f"{r['book']}|{r['chapter']}|{r['number']}":r['id'] for r in db}
 if len(keys)!=len(db) or any(keys.get(k)!=n for k,n in issued.items()):
    raise ValueError('A published exercise is missing or has been renumbered')
 catalog=[[r['id'],TOPICS.index(r['topic']),r['book'],r['chapter'],r['number'],r['title'],r['difficulty']]for r in db]
 notes={r['id']:r['source_note']for r in db if r.get('source_note')}
 write(C/'edition-formulas.json',j({r['id']:r['statement']for r in db}))
 subprocess.run(['node',str(T/'edition_math.mjs')],check=True)
 errors=json.loads(read(C/'edition-errors.json'));assert not errors,errors
 html={n:preserve_alphabets(h)for n,h in json.loads(read(C/'edition-rendered.json')).items()}
 assert set(map(int,html))==set(range(1,len(db)+1))
 styles='\n'.join(read(T/f) for f in ['m3.css','search.css','solutions.css','studio.css','toolbox.css','writing.css'])
 head=read(T/'layout.html').replace('</style>',styles+'\n</style>')
 modules='\n'.join(read(T/f) for f in ['search.js','notebook.js','backup.js','toolbox.js','writing.js','proof.js','studio.js','solutions.js'])
 script=read(T/'complete.js').replace('__MAX_ID__',str(len(db))).replace('/* APP_MODULES */',modules)
 assert not any('katex-error' in item for item in html.values())
 data=bundle(dict(catalog=catalog,books=books,edited=html,supplement={},sourceNotes=notes,searchText=[r['statement'] for r in db]))
 math='/*\n'+read(T/'KaTeX-LICENSE.txt')+'\n*/\n'+read(C/'katex-browser.js')
 page=head+'<script>\n'+math+'\n</script>\n<script>\n"use strict";\n'+data+script+'\n</script></body></html>'
 assert '\ufffd' not in page and page.lower().count('</script')==2
 return page,sum(h.count('<math ') for h in html.values())
if __name__=='__main__':
 cli=argparse.ArgumentParser()
 cli.add_argument('--release',action='store_true',help='Also refresh both public HTML files')
 opts=cli.parse_args()
 p=Path('Analysis-Complete.jsonl')
 db=[json.loads(l)for l in read(p if p.exists() else O/p).splitlines() if l.strip()]
 page,count=generate(db)
 write(C/'rebuilt-complete.html',page)
 if opts.release:
    for name in ['Analysis-Complete.html','index.html']:write(Path(name),page)
 print(len(db),'problems and',count,'formulas rebuilt.')
