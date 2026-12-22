import {translateBlock} from './read-translation.mjs';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {parse} from 'node-html-parser';
import {getUpdates} from './store.mjs';
import {model,configured,issue,ask,validateQuestion} from './tutor.mjs';

const guides=JSON.parse(readFileSync(new URL('./guides.json',import.meta.url)));
const library=JSON.parse(readFileSync(new URL('./library.json',import.meta.url)));
const corpora=new Map(),stored=new Map();
const domains=new Set(('latent.space github.com simonwillison.net magazine.sebastianraschka.com lennysnewsletter.com oneusefulthing.org huggingface.co thealgorithmicbridge.com transformernews.ai openai.com exponentialview.co stratechery.com nlp.elvissaravia.com blog.bytebytego.com interconnects.ai levels.io understandingai.org aitidbits.ai therundownai.beehiiv.com newsletter.pragmaticengineer.com hamel.dev deepmind.google ai-supremacy.com ghuntley.com eugeneyan.com normaltech.ai baoyu.io lilianweng.github.io blog.samaltman.com steipete.me semianalysis.com anthropic.com claude.com arxiv.org research.google ai.meta.com').split(' '));
function resource(id){
  if(!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,70}$/.test(id))throw issue(404,'没有找到这份资料。');
  if(!corpora.has(id)){
    try{
      const doc=JSON.parse(gunzipSync(readFileSync(new URL('./reading/'+id+'.json.gz',import.meta.url))));
      delete doc.url;
      corpora.set(id,doc);
    }catch{if(Object.hasOwn(library,id))return library[id];throw issue(404,'资料暂未收录，请稍后再试。')}
  }
  return corpora.get(id);
}
function allowed(url){
  const host=url.hostname.replace(/^www\./,'');
  return url.protocol==='https:'&&!url.port&&!url.username&&!url.password&&
    (domains.has(host)||/^[a-z0-9-]+\.substack\.com$/.test(host));
}
async function publicText(url){
  const signal=AbortSignal.timeout(7200);
  for(let hop=0;hop<4;hop++){
    if(!allowed(url))return [];
    const res=await fetch(url,{redirect:'manual',signal,headers:{'User-Agent':'Mozilla/5.0 (compatible; ShijianReader/1.0)','Accept':'text/html'}});
    if(res.status>=300&&res.status<400&&res.headers.has('location')){
      await res.body?.cancel();url=new URL(res.headers.get('location'),url);continue;
    }
    if(!res.ok||!res.headers.get('content-type')?.includes('text/html')){await res.body?.cancel();return []}
    const content=[];let size=0;
    for await(const chunk of res.body){
      size+=chunk.length;if(size>4500000)return [];
      content.push(chunk);
    }
    const root=parse(Buffer.concat(content).toString('utf8'));
    for(const el of root.querySelectorAll('script,style,nav,footer,button,aside,noscript,svg,form,iframe,[hidden],.comments,.paywall,.subscribe-widget,.post-footer'))el.remove();
    const main=['.body.markup','.available-content','.release-main-section .markdown-body','article .markdown-body','article','.entry','main','.post-content','.markdown-body'].map(q=>root.querySelector(q)).find(Boolean);
    if(!main)return [];
    const blocks=[];let length=0;
    for(const p of main.querySelectorAll('h2,h3,p,pre,li,blockquote,tr')){
      if(p.querySelector('li,p,pre')&&!p.rawTagName?.startsWith('h'))continue;
      const text=p.text.replace(/\s+/g,' ').trim().slice(0,4500);
      if(text.length<4||text===blocks.at(-1)?.text)continue;
      if(/^(?:this post is for (?:paid )?subscribers|subscribe (?:now|to keep reading)|sign in to continue|share this post)/i.test(text))break;
      length+=text.length;
      blocks.push({text,style:p.rawTagName?.startsWith('h')?'title':p.rawTagName==='pre'?'code':'text'});
      if(blocks.length>=500||length>145000)break;
    }
    if(/just a moment|security check|enable javascript and cookies|verify you are human/i.test(blocks[0]?.text||''))return [];
    return blocks;
  }
  return [];
}
function videoInfo(url){
  if(!url)return {};
  const host=url.hostname.replace(/^(www|m)\./,'');
  let video='';
  if(host==='youtube.com')video=url.searchParams.get('v')||url.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)/)?.[1];
  if(host==='youtu.be')video=url.pathname.split('/')[1];
  if(video&&/^[\w-]{11}$/.test(video))return {video};
  if(host==='bilibili.com'&&/^\/video\/BV\w+/.test(url.pathname))return {bili:url.pathname.split('/')[2]};
  if(url.protocol==='https:'&&/\.(mp4|mov|webm)$/i.test(url.pathname))return {direct:url.href};
  return {};
}
function lines(text){
  return String(text||'').split(/\n+/).map(t=>t.trim()).filter(Boolean).slice(0,450).map(text=>({text:text.slice(0,9000)}));
}
async function post(item,ref){
  let url;try{url=new URL(ref?.url||item.url)}catch{}
  const media=videoInfo(url);
  const video=!!(media.video||media.bili||media.direct);
  if(media.video)try{return resource(media.video)}catch{}
  const title=ref?ref.label:item.translation?.titleZh||item.analysis?.displayTitle||item.title;
  const publisher=url?.hostname||item.platform;
  const kind=video?'视频':ref?'参考资料':item.analysis?.contentKind||'帖子';
  const transcript=ref?'':item.translation?.transcriptZh;
  const preview=ref?'':item.rawExcerpt||item.analysis?.cleanExcerpt||item.analysis?.oneLiner||'';
  let scope=transcript?'已收录字幕译文 · 可能为节选':video?'视频简介 · 未获取字幕':ref?'引用信息 · 未取得参考正文':'已收录原文节选';
  let blocks=lines(transcript||preview);
  if(!video&&url&&allowed(url)){
    const text=await publicText(url).catch(()=>[]);
    if(text.length&&text.reduce((n,p)=>n+p.text.length,0)>Math.max(120,preview.length*.72)){
      blocks=text;scope='公开内容 · 可能为节选';
    }
  }
  if(!blocks.length){scope=video?'视频标题 · 未取得字幕或简介':'仅有标题 · 暂未取得正文';blocks=[{text:title||'未命名资料'}]}
  return {kind,publisher,title,blocks,scope,...media};
}
async function rawDocument(key){
  if(typeof key!=='string'||key.length>200)throw issue(400,'无效的资料编号。');
  if(Object.hasOwn(guides,key))return guides[key];
  if(key.startsWith('lib:'))return resource(key.slice(4));
  const match=/^post:([a-zA-Z0-9_-]{1,120})(?::(\d{1,3}))?$/.exec(key);
  if(!match)throw issue(404,'未找到材料。');
  const item=getUpdates().find(i=>i.id===match[1]);
  if(!item)throw issue(404,'这条动态已不在归档中。');
  const ref=match[2]==null?null:item.analysis?.refLinks?.[Number(match[2])];
  if(match[2]!=null&&!ref)throw issue(404,'这条引用不存在。');
  const cached=stored.get(key);
  if(cached&&cached.until>Date.now()&&cached.version===item.fetchedAt+String(item.translation?.transcriptZh?.length))return cached.doc;
  if(stored.size>=100)stored.delete(stored.keys().next().value);
  const doc=post(item,ref);
  stored.set(key,{until:Date.now()+900000,doc,version:item.fetchedAt+String(item.translation?.transcriptZh?.length)});
  return doc;
}
// Keep paragraph IDs identical for reading, translation and grounded answers.
export async function documentFor(key){
  const doc=await rawDocument(key);
  const blocks=[];
  for(const block of doc.blocks){
    let text=block.text;
    while(text.length>1250){
      const head=text.slice(0,1250);
      let cut=head.lastIndexOf('\n\n');
      if(cut<560)cut=head.lastIndexOf('. ')+1;
      if(cut<500)cut=head.lastIndexOf(' ');
      if(cut<400)cut=1250;
      blocks.push({...block,text:text.slice(0,cut).trim()});
      text=text.slice(cut).trim();
    }
    if(text)blocks.push({...block,text});
  }
  return {...doc,blocks};
}
async function paper(req,res,key){
  if(!key.startsWith('lib:'))throw issue(400,'论文编号无效。');
  const {paper}=resource(key.slice(4));
  if(!/^\d{4}\.\d{4,5}(?:v\d+)?$/.test(paper))throw issue(404,'未找到 PDF。');
  const range=req.headers.range;
  const upstream=await fetch('https://arxiv.org/pdf/'+paper,{redirect:'error',signal:AbortSignal.timeout(100000),headers:range&&/^bytes=\d+-\d*$/.test(range)?{range}:{}});
  if(!upstream.ok||!upstream.headers.get('content-type')?.includes('application/pdf'))throw issue(502,'原版 PDF 暂不可用，请使用正文。');
  const headers={'Content-Type':'application/pdf','Content-Disposition':'inline','X-Content-Type-Options':'nosniff','Cache-Control':'private, max-age=86400'};
  for(const k of ['content-range','accept-ranges','content-length'])if(upstream.headers.has(k)&&!upstream.headers.has('content-encoding'))headers[k]=upstream.headers.get(k);
  res.writeHead(upstream.status,headers);
  await pipeline(Readable.fromWeb(upstream.body),res);
}
export async function readerRoute(req,res,route,params,sendJson){
  try{
    const key=params.get('id');
    if(route==='/api/reading'&&req.method==='GET')return sendJson(res,200,{...await documentFor(key),model,ready:configured()});
    if(route==='/api/reading/pdf'&&req.method==='GET')return await paper(req,res,key||'');
    if((route==='/api/reading/ask'||route==='/api/reading/translate')&&req.method==='POST'){
      if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')||['cross-site','same-site'].includes(req.headers['sec-fetch-site'])||req.headers['x-radar-study']!=='1')throw issue(403,'请从识见站内提问。');
      const parts=[];let length=0;
      for await(const chunk of req){
        length+=chunk.length;if(length>90000)throw issue(413,'问题或历史消息太长。');
        parts.push(chunk);
      }
      let body;try{body=JSON.parse(Buffer.concat(parts).toString())}catch{throw issue(400,'请求格式错误。')}
      if(route==='/api/reading/translate'){
        const doc=await documentFor(key);
        return sendJson(res,200,await translateBlock(doc,body?.index));
      }
      validateQuestion(body);
      const controller=new AbortController();
      res.once('close',()=>controller.abort());
      const doc=await documentFor(key);
      if(res.destroyed)return;
      return sendJson(res,200,await ask(doc,body,controller.signal));
    }
    throw issue(404,'未找到阅读功能。');
  }catch(e){
    if(res.headersSent||res.destroyed){res.destroy();return}
    return sendJson(res,e.status||502,{error:e.status?e.message:'内容加载失败，请稍后重试。'});
  }
}
