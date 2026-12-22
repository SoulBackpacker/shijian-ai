from pathlib import Path
from urllib.parse import urljoin,urlparse
import json,requests,time,re,concurrent.futures,bs4
import sys
root=Path(sys.argv[1])
(root/'files').mkdir(exist_ok=True)
items=json.loads((root/'index.json').read_text())
def fetch(r):
 id=r['id'];url=r['url'];dest=root/'files'/id
 if dest.exists():return
 try:
  pdf='arxiv.org' in url
  if pdf:url=url.replace('/abs/','/pdf/')
  if 'youtube.com/' in url: return
  res=requests.get(url,timeout=40,headers={'User-Agent':'Mozilla/5.0'})
  res.raise_for_status()
  if pdf:
   if b'%PDF-' not in res.content[:1024]:raise Exception('bad PDF')
   dest.write_bytes(res.content)
  else:
   s=bs4.BeautifulSoup(res.content,'html.parser')
   if '3blue1brown' in url:
    print(id,'embedded', [t.get("src") for t in s.select('iframe')][:2],re.findall(r'(?:youtu.be/|embed/|watch\?v=)([A-Za-z0-9_-]{11})',res.text)[:2],flush=True)
   dest.write_text(res.text)
  print(id,len(res.content),flush=True)
 except Exception as e: print(id,'FAIL',str(e)[:120],flush=True)
def papers():
 for r in items:
  if 'arxiv.org' in r['url']:fetch(r);time.sleep(3.1)
with concurrent.futures.ThreadPoolExecutor(5) as ex:
 task=ex.submit(papers)
 list(ex.map(fetch,[r for r in items if 'arxiv.org' not in r['url']]))
 task.result()
