// Node 24+. Build an original reading guide for every entry without downloading third-party text.
import fs from 'node:fs';
import {lessons} from '../src/research/lessons.ts';
import {studies,guides} from '../src/research/essays.ts';
import {resources} from '../src/research/resources.ts';
const entries=[...resources];
for(const [title,id] of [...studies.flatMap(x=>x.papers),...Object.values(guides).map(g=>g.slice(2))]){
 if(!entries.some(x=>x.url.endsWith('/'+id)))entries.push({id,title,url:'https://arxiv.org/abs/'+id,publisher:'arXiv',kind:'论文'});
}
const docs={};
for(const {id,title,url,publisher,kind,why,year,topics} of entries){
 const unit=lessons.find(l=>l.ids[0]===id)||lessons.find(l=>l.topic===topics?.[0]);
 const study=studies.find(s=>s.papers.some(p=>url.endsWith('/'+p[1])));
 const guide=Object.values(guides).find(g=>url.endsWith('/'+g[3]));
 const blocks=[why,study?.takeaway,guide?.[1],unit?.title,unit?.ids[0]===id&&unit.focus,unit?.task,study?.caveat].filter(Boolean).map(text=>({text}));
 const paper=url.startsWith('https://arxiv.org/abs/')?url.split('/').pop():undefined;
 const video=kind==='视频'?({attn:'eMlx5fFNoYc',gd:'IHZwWFHWa-w',gpt:'wjZofJX0v4M'}[id]||id):undefined;
 docs[id]={title,kind,publisher,year,blocks,scope:'站内导读与练习',paper,video};
 if(!blocks.length)throw Error(id);
}
fs.writeFileSync('server/library.json',JSON.stringify(docs)+'\n');
