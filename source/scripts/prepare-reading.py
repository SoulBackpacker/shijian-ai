"""Generate plain, non-executable reader blocks from publicly available sources.
Offline build dependencies: pymupdf, beautifulsoup4. No runtime credentials required.
Inputs are the library index, a files/ directory of public HTML/PDF and subs/*.vtt.
"""
from pathlib import Path
from bs4 import BeautifulSoup
import json, re, sys, html, pymupdf, gzip
from urllib.parse import urlparse
root=Path(sys.argv[1])
out=Path('server/reading')
out.mkdir(exist_ok=True)
def norm(t):return re.sub(r'\s+',' ',t).strip()
def vtt(file):
 blocks=[];prev='';words=[];start=0
 for cue in re.split(r'\n\s*\n',file.read_text()):
  match=re.search(r'(?m)^(\d+):(\d+):(\d+)\.\d+ --> [^\n]+\n',cue)
  if not match:continue
  h,m,s=map(int,match.groups());sec=h*3600+m*60+s
  for line in cue[match.end():].splitlines():
   line=norm(html.unescape(re.sub('<[^>]+>','',line)))
   if not line or line==prev:continue
   if not words:start=sec
   words.append(line);prev=line
   if len(' '.join(words))>=380 or sec-start>=45:
    blocks.append(dict(at=start,text=' '.join(words)));words=[]
 if words:blocks.append(dict(at=start,text=' '.join(words)))
 return blocks
def pdf(f):
 blocks=[]
 with pymupdf.open(stream=f.read_bytes(),filetype='pdf') as doc:
  for i,page in enumerate(doc):
   parts=[]
   for x in page.get_text('blocks'):
    if x[6]!=0:continue
    s=norm(re.sub(r'(?<=[a-z])-\n(?=[a-z])','',x[4]))
    if len(s)<2 or s.isdigit() or s.startswith('arXiv:'):continue
    parts.append(s)
   if parts:blocks.append(dict(page=i+1,text='\n\n'.join(parts)))
 return blocks
def article(f):
 soup=BeautifulSoup(f.read_text(),'html.parser')
 main=soup.select_one('article') or soup.select_one('main') or soup.body
 for node in main.select('nav,footer,button,svg,script,style,noscript,form,aside,[aria-hidden=true]'):node.decompose()
 blocks=[];seen=set()
 for el in main.select('h1,h2,h3,h4,h5,p,li,pre,tr,figcaption,blockquote'):
  if el.find_parent(['li','pre','tr','blockquote']) and main.name not in ('li','pre','tr','blockquote'):continue
  t=norm(el.get_text(' ',strip=True).replace('(opens in a new window)','').replace('\u2060',''))
  if el.name=='pre':t=el.get_text().strip()
  if el.name=='tr':t='  ·  '.join(norm(x.get_text(' ',strip=True)) for x in el.select('th,td'))
  if el.name.startswith('h') and t.lower() in ('keep reading','related content','related articles','thanks','more from openai','more to explore'):break
  if not t or t in seen or t in ('Share','Research','Product','Engineering','Listen to article','Announcements') or re.match('^0[1-9] ',t) and not blocks:continue
  if re.match(r'^https?://\S+$',t) or len(t)<2:continue
  seen.add(t)
  blocks.append(dict(text=t,style='title' if el.name.startswith('h') else 'code' if el.name=='pre' else 'text'))
 return blocks
for r in json.loads((root/'index.json').read_text()):
 id=r['id'];url=r['url'];f=root/'files'/id
 obj={k:r.get(k,'') for k in ('title','kind','why','publisher','year','url')}
 obj['publisher']=obj['publisher'] or 'arXiv'
 if 'youtube.com/' in url:
  sub=root/'subs'/(id+'.en.vtt')
  blocks=vtt(sub) if sub.exists() else []
  obj.update(video=id,scope='英文字幕 · 可能含自动识别错误' if blocks else '视频导读 · 暂无公开字幕')
  if not blocks and id=='XDYilxy1dn8' and (out/'oedu.json.gz').exists():
   companion=json.loads(gzip.decompress((out/'oedu.json.gz').read_bytes()))
   obj['scope']='配套文章 · OpenAI 学习模式介绍，非视频字幕'
   blocks=companion['blocks']
  if not blocks:blocks=[dict(text=r['why'])]
 elif not f.exists():print('MISSING',id);continue
 elif 'arxiv.org' in url:
  blocks=pdf(f);obj.update(paper=url.split('/')[-1],scope='论文正文 · 公式和图表请切换原版 PDF')
 else:
  blocks=article(f)
  if 'anthropic.com' in url or 'openai.com' in url:
   first=next((i for i,b in enumerate(blocks[:14]) if len(b['text'])>68 and b['style']!='title'),0)
   if first:blocks=blocks[first:]
  if blocks and id in ('attn','gd','gpt') and blocks[0]['style']=='title':blocks=blocks[1:]
  obj['scope']='公开正文 · 文字版'
  if id in ('gpt','attn','gd'):obj.update(video={'gpt':'wjZofJX0v4M','attn':'eMlx5fFNoYc','gd':'IHZwWFHWa-w'}[id],scope='配套讲义 · 非逐字字幕')
  if 'github.com' in url:obj['scope']='项目说明 · README'
 obj['blocks']=blocks
 size=sum(len(b['text']) for b in blocks)
 if not blocks:print('EMPTY',id);continue
 print(id,len(blocks),size,blocks[0]['text'][:45])
 (out/(id+'.json.gz')).write_bytes(gzip.compress(json.dumps(obj,ensure_ascii=False).encode(),mtime=0))
