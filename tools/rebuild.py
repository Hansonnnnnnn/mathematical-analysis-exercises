# Standalone offline rebuild of the edited analysis archive.
from pathlib import Path
import json, re, subprocess, unicodedata as ud
D=Path('data')
O=Path('outputs')
A=Path('Analysis')
C=Path('cache')
T=Path('tools')
TOPICS=['','Foundations','Topology','Limits','Continuity','Differentiation','Integration','Series']
def read(p):return p.read_text(encoding='utf-8-sig')
def write(p,s):p.write_text(s,encoding='utf-8',newline='\n')
def j(obj):return json.dumps(obj,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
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
 catalog=[[r['id'],TOPICS.index(r['topic']),r['book'],r['chapter'],r['number'],r['title'],r['difficulty']]for r in db]
 notes={r['id']:r['source_note']for r in db if r.get('source_note')}
 write(C/'edition-formulas.json',j({r['id']:r['statement']for r in db}))
 subprocess.run(['node',str(T/'edition_math.mjs')],check=True)
 errors=json.loads(read(C/'edition-errors.json'));assert not errors,errors
 html={n:preserve_alphabets(h)for n,h in json.loads(read(C/'edition-rendered.json')).items()}
 assert set(map(int,html))==set(range(1,len(db)+1))
 head=read(T/'layout.html').split('<script>')[0].replace('</style>',read(T/'m3.css')+'\n</style>')
 script=read(T/'complete.js').replace('__MAX_ID__',str(len(db)))
 data=''.join('const '+k+'='+j(v)+';\n' for k,v in [('catalog',catalog),('books',books),('edited',html),('supplement',{}),('sourceNotes',notes)])
 page=head+'<script>\n"use strict";\n'+data+script+'\n</script></body></html>'
 assert '\ufffd' not in page and 'katex-error' not in page and page.count('</script>')==1
 return page,sum(h.count('<math ') for h in html.values())
if __name__=='__main__':
 p=Path('Analysis-Complete.jsonl')
 db=[json.loads(l)for l in read(p if p.exists() else O/p).splitlines() if l.strip()]
 page,count=generate(db)
 write(C/'rebuilt-complete.html',page)
 print(len(db),'problems and',count,'formulas rebuilt.')
