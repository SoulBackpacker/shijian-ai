import {SEED_CREATORS} from '../server/seed-creators.mjs';
import {analyzeUpdateLocally,buildCreatorAnalytics} from '../server/analyzer.mjs';
import {material,translate,answer} from './reading';
const storage='shijian.v2.browser';
const empty={changes:{},deleted:[],added:[],profiles:{},removed:[],logs:[],settings:{maxItemsPerCreator:12,rsshubBaseUrl:'',dailyBriefingHour:'08:30'}};
let state=empty;
try{state=JSON.parse(localStorage.getItem(storage))||empty}catch{}
const now=()=>new Date().toISOString();
let creators,updates,loading;
function save(){
  try{localStorage.setItem(storage,JSON.stringify(state))}
  catch{throw Error('浏览器存储已满或被限制，本次修改无法持久保存。')}
}
function hydrate(row){
  const author=creators.find(c=>c.slug===row.creatorSlug);
  const analysis=analyzeUpdateLocally({title:row.title,excerpt:row.rawExcerpt,platform:row.platform,creatorName:author?.name||row.creatorSlug});
  if(row.category)analysis.category=row.category;
  const video=row.platform==='youtube'&&row.url.match(/[?&]v=([\w-]{11})/);
  return {isRead:false,isStarred:false,userNote:'',fetchedAt:row.publishedAt,thumbnail:video?'https://i.ytimg.com/vi/'+video[1]+'/mqdefault.jpg':'',...row,analysis,...state.changes[row.id]};
}
async function boot(){
  creators=[...SEED_CREATORS,...Object.values(state.profiles).filter(c=>c.custom)].filter(c=>!state.removed.includes(c.slug)).map(c=>({...c,...state.profiles[c.slug]}));
  const res=await fetch('./dispatches.json');
  if(!res.ok)throw Error('读取动态索引失败');
  const rows=await res.json();
  const seen=new Set();
  updates=[...state.added,...rows].filter(r=>{
    if(seen.has(r.url||r.id)||state.deleted.includes(r.id)||state.removed.includes(r.creatorSlug))return false;
    seen.add(r.url||r.id);return true;
  }).map(hydrate).sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt));
}
function enrich(c){
  const rows=updates.filter(u=>u.creatorSlug===c.slug);
  return {...c,analytics:buildCreatorAnalytics(c,rows),latestUpdate:rows[0]||null};
}
function overview(){
  const platformCounts={x:0,youtube:0,github:0,substack:0},cats=new Map();
  for(const c of creators)platformCounts[c.platform]++;
  for(const u of updates)cats.set(u.analysis.category,(cats.get(u.analysis.category)||0)+1);
  const count=fn=>updates.filter(fn).length;
  return {stats:{creatorCount:creators.length,updateCount:updates.length,recent7dCount:count(u=>Date.now()-Date.parse(u.publishedAt)<604800000),unreadCount:count(u=>!u.isRead),starredCount:count(u=>u.isStarred),autoSyncCount:creators.filter(c=>c.syncSource.feedUrl).length,platformCounts},categoryBreakdown:[...cats].map(([category,count])=>({category,count})).sort((a,b)=>b.count-a.count),latestSync:state.logs[0]||null,syncHistory:state.logs,creators:creators.map(enrich),recentUpdates:updates.slice(0,30),settings:state.settings};
}
function change(u,patch){
  state.changes[u.id]={...state.changes[u.id],...patch};
  Object.assign(u,patch);save();return {update:u};
}
async function translateItem(u,force=false){
  if(!force&&u.translation)return {update:u,cached:true};
  const titleZh=await translate(u.title),descriptionZh=await translate(u.rawExcerpt);
  return {...change(u,{translation:{titleZh,descriptionZh,summaryZh:descriptionZh,transcriptZh:'',hasTranscript:false,provider:'MyMemory',translatedAt:now()}}),cached:false};
}
function add(c,row){
  const item={...row,id:crypto.randomUUID(),platform:c.platform,creatorSlug:c.slug};
  state.added.unshift(item);
  const u=hydrate(item);
  updates.unshift(u);
  return u;
}
function https(s){
  if(!s)return '';
  const u=new URL(s);
  if(u.protocol!=='https:'||u.username||u.password)throw Error('请填写公开的 HTTPS 地址。');
  return u.href;
}
async function sync(list){
  const startedAt=now(),results=[],pending=[...list],limit=Math.min(30,state.settings.maxItemsPerCreator);
  async function worker(){
    while(pending.length){
      const c=pending.shift(),{name,platform,slug}=c;
      const result={name,platform,slug,status:'manual_only',added:0,message:'未设置订阅源'};
      results.push(result);
      try{
        const src=c.syncSource;
        let url=src.feedUrl||(src.rsshubRoute&&state.settings.rsshubBaseUrl?state.settings.rsshubBaseUrl.replace(/\/$/,'')+'/'+src.rsshubRoute.replace(/^\//,''):'');
        const repo=platform==='github'&&(c.profileUrl||url).match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)/);
        if(repo)url='https://api.github.com/repos/'+repo[1]+'/releases?per_page='+limit;
        if(!url)continue;
        const res=await fetch(https(url),{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(5800)});
        if(!res.ok)throw Error();
        let rows;
        if(repo)rows=(await res.json()).map(x=>({title:x.name||x.tag_name,url:x.html_url,rawExcerpt:(x.body||'').slice(0,550),publishedAt:x.published_at||x.created_at}));
        else{
          const xml=new DOMParser().parseFromString(await res.text(),'application/xml');
          if(!xml.querySelector('rss,feed,channel'))throw Error();
          rows=[...xml.querySelectorAll('item,entry')].slice(0,limit).map(el=>{
            const text=sel=>el.querySelector(sel)?.textContent.trim()||'';
            return {title:text('title'),url:el.querySelector('link[rel="alternate"],link[href]')?.getAttribute('href')||text('link'),rawExcerpt:text('description,summary,content').replace(/<[^>]+>/g,' ').slice(0,550),publishedAt:text('pubDate,published,updated')};
          });
        }
        result.fetched=rows.length;
        for(const r of rows){
          if(!r.title||!r.url?.startsWith('https://')||updates.some(u=>u.url===r.url)||state.added.some(u=>u.url===r.url))continue;
          add(c,{...r,publishedAt:isNaN(Date.parse(r.publishedAt))?now():new Date(r.publishedAt).toISOString(),sourceType:src.type});result.added++;
        }
        result.status='ok';result.message=`检查 ${rows.length} 条，新增 ${result.added} 条`;
      }catch{result.status='error';result.message='来源限制跨域读取、请求限流或网络不可达，已保留历史记录。'}
    }
  }
  await Promise.all(Array.from({length:6},worker));
  updates.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt));
  const count=s=>results.filter(r=>r.status===s).length;
  const summary={id:crypto.randomUUID(),startedAt,finishedAt:now(),scope:list.length===1?list[0].slug:'all',checkedCount:list.length,okCount:count('ok'),manualCount:count('manual_only'),errorCount:count('error'),addedTotal:results.reduce((v,r)=>v+r.added,0),results};
  state.logs=[summary,...state.logs].slice(0,4);save();return summary;
}
async function route(path,init){
  loading??=boot().catch(e=>{loading=null;throw e});await loading;
  const parsed=new URL(path,location.origin),[,,name,encoded,action]=parsed.pathname.split('/'),id=decodeURIComponent(encoded||''),method=init.method||'GET',body=JSON.parse(init.body||'{}');
  if(name==='overview')return overview();
  if(name==='reading'){
    const doc=await material(parsed.searchParams.get('id'),updates,init.signal);
    if(id==='ask')return answer(doc,body,init.signal);
    if(id==='translate'){
      const block=doc.blocks[body.index];
      return {text:body.index===-1?await translate(doc.title):block.style==='code'?block.text:await translate(block.text)};
    }
    return doc;
  }
  if(name==='sync')return sync(creators);
  if(name==='settings'){Object.assign(state.settings,body);save();return {settings:state.settings}}
  if(name==='translate-batch'){
    const rows=updates.filter(u=>!u.translation&&u.sourceType!=='manual_clip'&&(!body.creatorSlug||u.creatorSlug===body.creatorSlug)).slice(0,body.limit||10);
    let translatedCount=0;
    for(const u of rows){try{await translateItem(u);translatedCount++}catch{if(!translatedCount)throw Error('翻译服务暂不可用。');break}}
    return {translatedCount,total:rows.length};
  }
  if(name==='updates'){
    if(!id)return {updates};
    const u=updates.find(x=>x.id===id);
    if(!u)throw Error('没有这条动态');
    if(action==='translate')return translateItem(u,body.force);
    if(method==='DELETE'){state.deleted.push(id);updates=updates.filter(x=>x!==u);delete state.changes[id];save();return {deleted:id}}
    if(method==='PATCH')return change(u,body);
  }
  if(name==='resolve-youtube'){
    const channelId=body.input.match(/UC[\w-]{22}/)?.[0];
    if(!channelId)throw Error('请填写包含 UC 频道 ID 的地址。浏览器无法自动解析 @用户名。');
    return {channelId,feedUrl:'https://www.youtube.com/feeds/videos.xml?channel_id='+channelId,profileUrl:'https://www.youtube.com/channel/'+channelId};
  }
  if(name==='creators'){
    if(!id&&method==='POST'){
      const slug=crypto.randomUUID();
      const c={...body,slug,custom:true,profileUrl:https(body.profileUrl),englishName:'',notes:'',language:'',signatureStyle:'',bestFor:'',contentPillars:[],secondaryLinks:[],watchPoints:[],representativeWorks:[],syncSource:{feedUrl:https(body.feedUrl),rsshubRoute:body.rsshubRoute,type:'rss',sourceLabel:'个人订阅'}};
      creators.push(c);state.profiles[slug]=c;save();
      return {creator:c,syncResult:await sync([c])};
    }
    const c=creators.find(x=>x.slug===id);
    if(!c)throw Error('没有找到该博主');
    if(action==='sync')return sync([c]);
    if(action==='updates'){
      const update=add(c,{title:body.title||body.url||'收藏',rawExcerpt:body.excerpt||'',url:https(body.url),userNote:body.userNote||'',category:body.category,publishedAt:body.publishedAt||now(),sourceType:'manual_clip'});
      save();return {update};
    }
    if(method==='DELETE'){
      state.removed.push(id);creators=creators.filter(x=>x!==c);
      updates=updates.filter(x=>x.creatorSlug!==id);save();return {deleted:id};
    }
    if(method==='PATCH'){Object.assign(c,body);state.profiles[id]={...state.profiles[id],...body};save()}
    return {creator:enrich(c),updates:updates.filter(u=>u.creatorSlug===id)};
  }
  throw Error('此操作需要自部署服务。');
}
export async function dispatch(path,init={}){
  try{return Response.json(await route(path,init))}
  catch(e){return Response.json({error:e.message==='Failed to fetch'?'无法访问服务，请检查网络和跨域设置。':e.message},{status:400})}
}
