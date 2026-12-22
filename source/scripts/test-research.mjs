// Run with Node 24 or later: node scripts/test-research.mjs
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {areas,labels,subjects,matches} from '../src/research/catalog.ts';
import {studies,guides} from '../src/research/essays.ts';
const updates=JSON.parse(readFileSync(new URL('../public/dispatches.json',import.meta.url)));
assert.equal(labels.length,new Set(labels).size);
assert.equal(areas.length,new Set(areas.map(a=>a.id)).size);
assert.deepEqual(studies.map(x=>x.topic),areas[0].topics.map(([name])=>name));
for(const a of areas.slice(1))assert(guides[a.id]);
for(const study of studies)assert(study.papers.length>=2&&study.caveat&&study.design);
for(const [title,expected] of [
  ['Multi-agent reinforcement learning with GRPO',['模型训练','Agent 架构','多智能体协作']],
  ['Agent 架构与工具调用',['规划与执行','工具调用与 MCP']],
  ['用 DPO 做偏好优化',['偏好对齐']],
  ['QLoRA 微调模型',['高效微调']],
  ['教育行业的知识库与检索增强',['教育与学习','检索增强与知识库']],
  ['高效电商 AI 智能体解剖指南',['行业应用','Agent 架构']],
  ['Distributed training with FSDP',['分布式训练']],
  ['长上下文的评测',['长上下文','评测与基准']],
  ['OCR and document parsing',['文档与数据解析']],
  ['Agent memory for browser use',['记忆与状态','浏览器与电脑操作']],
  ['SFT and knowledge distillation',['监督微调','蒸馏与后训练']],
  ['RAG retrieval and vector search',['检索增强与知识库','向量与搜索']],
]){
  for(const label of expected)assert(matches({title},label),title+' missing '+label);
}
for(const title of ['WebGPU: enumerate compatible adapters','Storage for world data','Datasette database','Adversarial attacks on LLMs']){
  assert(!matches({title},'模型训练'));assert(!matches({title},'检索增强与知识库'));
}
assert.equal(subjects({title:'GPT-4',sourceType:'manual_clip',analysis:{category:'教育与学习'}})[0],'教育与学习');
for(const u of updates){
  const mapped=subjects(u);
  assert(mapped.length&&mapped.length===new Set(mapped).size);
  assert(areas.some(a=>matches(u,a.name)));
  if(u.sourceType!=='manual_clip')assert(mapped.every(t=>labels.includes(t)));
}
console.log({areas:areas.length,topics:labels.length,studies:studies.length,papers:new Set(studies.flatMap(s=>s.papers.map(p=>p[1]))).size,updates:updates.length,training:updates.filter(u=>matches(u,'模型训练')).length});
import {resources,byId} from '../src/research/resources.ts';
import {lessons,paths,sequence} from '../src/research/lessons.ts';
assert.equal(byId.size,resources.length);
assert.equal(new Set(resources.map(r=>r.url)).size,resources.length);
for(const r of resources){
  assert(r.url.startsWith('https://')&&r.publisher&&r.title&&r.why);
  for(const t of r.topics)assert(labels.includes(t),t);
}
assert.deepEqual([...sequence].sort(),areas.map(a=>a.id).sort());
assert.deepEqual(lessons.map(l=>l.topic).sort(),labels.filter(t=>t!=='其他动态').sort());
for(const l of lessons){
 assert(l.ids.length&&l.focus&&l.concepts&&l.task);
 for(const id of l.ids)assert(byId.get(id)?.topics.includes(l.topic),l.topic+' '+id);
}
for(const p of paths){
 assert(p.steps.every(t=>lessons.some(l=>l.topic===t)));
 assert.equal(p.steps.length,new Set(p.steps).size);
}
console.log({lessons:lessons.length,paths:paths.length,items:resources.length,formats:Object.fromEntries([...new Set(resources.map(r=>r.kind))].map(k=>[k,resources.filter(r=>r.kind===k).length])),orgs:['Anthropic','OpenAI','DeepSeek'].map(org=>[org,resources.filter(r=>r.org===org).length])})
