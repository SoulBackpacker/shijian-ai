import {writeFileSync} from 'node:fs';
import {resources} from '../src/research/resources.ts';
import {studies,guides} from '../src/research/essays.ts';
const rows=[...resources];
for(const [title,id] of [...studies.flatMap(s=>s.papers),...Object.values(guides).map(x=>x.slice(2))]){
  if(!rows.find(r=>r.url.endsWith('/'+id)))rows.push({title,id,kind:'论文',url:'https://arxiv.org/abs/'+id});
}
writeFileSync(process.argv[2]+'/index.json', JSON.stringify(rows));
const local={};
for(const s of studies)local['study:'+s.topic]={title:s.title,kind:'深度研究',publisher:'识见',scope:'站内研究全文',blocks:[s.takeaway,'论文发现',s.experiment,'结论的边界',s.caveat,'可以怎样验证',s.design].map((text,i)=>({text,style:i%2?'title':'text'}))};
for(const [key,[title,text,ref]] of Object.entries(guides))local['guide:'+key]={title,kind:'专题导读',publisher:'识见',scope:'站内导读',blocks:[{text},{text:'参考研究 · '+ref}]};
writeFileSync('server/guides.json',JSON.stringify(local));
