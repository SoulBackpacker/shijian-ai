import {StudyLink} from '../components/StudyReader';
import { areas, matches } from '../research/catalog';
import { SubjectOptions, SubjectLinks } from '../research/Subjects';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Bookmark, CalendarDays, Check, ChevronDown, ChevronLeft,
  ChevronRight, ChevronUp, Circle, Sparkles, Languages, List, ListFilter, Play,
  AlignLeft, X, RotateCcw
} from 'lucide-react';
import { formatShortDate, formatDateTime } from '../api';
import { CreatorAvatar } from '../components/CreatorAvatar';
import { Observatory } from '../components/Observatory';
import { PlatformBadge } from '../components/PlatformBadge';
import { PostDetailView } from '../components/PostDetailView';
import { parsePlayableVideo } from '../utils/video';
import type { CreatorUpdate, OverviewResponse } from '../types';

interface OverviewPageProps {
  data: OverviewResponse | null;
  allUpdates: CreatorUpdate[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onPlayVideo: (update: CreatorUpdate) => void;
  onTranslate: (update: CreatorUpdate, opts?: { force?: boolean; includeTranscript?: boolean }) => Promise<void>;
  onBatchTranslate: () => Promise<void>;
  onToggleRead: (update: CreatorUpdate) => Promise<void>;
  onToggleStar: (update: CreatorUpdate) => Promise<void>;
  onSaveNote: (update: CreatorUpdate, note: string) => Promise<void>;
}

const kinds = ['全部','文章','视频','开源'];
const kindOf = (u: CreatorUpdate) => u.platform==='github'?'开源':parsePlayableVideo(u.url)?'视频':'文章';
function headline(u: CreatorUpdate) {
  const title=(u.translation?.titleZh || u.analysis?.displayTitle || u.title).replace(/^\[AINews\]\s*/i,'');
  return u.platform==='github' ? title.replace(/\s*\(\s*#\d+\s*\)\s*$/, '') : title;
}
const summary = (u: CreatorUpdate) => (u.translation?.summaryZh || u.analysis?.oneLiner || '').replace(/^\d{4}年\d+月\d+日\s*[—-]+\s*/,'');

function groupReleases(items: CreatorUpdate[]) {
  const groups = new Map<string, CreatorUpdate[]>();
  for (const item of items) {
    const key = item.platform==='github' ? 'project:'+item.creatorSlug : item.id;
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key)!.push(item);
  }
  return [...groups.values()];
}

export function OverviewPage(props:OverviewPageProps) {
  const {data,allUpdates,loading,error,onRetry,onPlayVideo,onTranslate,onBatchTranslate,onToggleRead,onToggleStar,onSaveNote}=props;
  const [params,setParams]=useSearchParams();
  const today=formatShortDate(new Date().toISOString());
  const days=useMemo(()=>{
    const result=new Map<string,CreatorUpdate[]>();
    for(const item of allUpdates) {
      const day=formatShortDate(item.publishedAt);
      if(!result.has(day)) result.set(day,[]);
      result.get(day)!.push(item);
    }
    return result;
  },[allUpdates]);
  const dates=Array.from(days.keys()).sort().reverse();
  const requested=params.get('day')||'';
  const day=days.has(requested)?requested:dates[0]||today;
  const dayIndex=dates.indexOf(day);
  const list=days.get(day)||[];
  const kind=params.get('kind')||'全部';
  const unread=params.get('unread')==='1';
  const topic=params.get('topic');
  const category=params.get('category');
  const platform=params.get('platform');
  const query=params.get('q')?.trim().toLowerCase();
  const [compact,setCompact]=useState(()=>localStorage.getItem('radar-compact')==='1');
  const [expanded,setExpanded]=useState<string[]>([]);
  const [batch,setBatch]=useState(false);
  const [message,setMessage]=useState('');
  const [queue,setQueue]=useState<string[]>([]);
  const [index,setIndex]=useState(0);
  const [last,setLast]=useState(()=>localStorage.getItem('radar-last'));
  const [busy,setBusy]=useState<Set<string>>(new Set());
  const dialog=useRef<HTMLDivElement>(null);
  const backdrop=useRef<HTMLDivElement>(null);
  const origin=useRef<HTMLElement|null>(null);
  const creators=useMemo(()=>new Map(data?.creators.map(c=>[c.slug,c])),[data]);
  const byId=useMemo(()=>new Map(allUpdates.map(u=>[u.id,u])),[allUpdates]);
  const active=byId.get(queue[index]);
  const topics=new Map<string,number>();
  for(const u of list) for(const name of new Set(u.analysis?.keyEntities||[])) topics.set(name,(topics.get(name)||0)+1);
  const ranked=[...topics].sort((a,b)=>b[1]-a[1]).slice(0,6);
  const base=list.filter(u=>(!unread||!u.isRead)&&(!topic||u.analysis?.keyEntities.includes(topic))&&
    (!category||matches(u,category))&&(!platform||u.platform===platform)&&
    (!query||[headline(u),u.title,summary(u),u.userNote,creators.get(u.creatorSlug)?.name].join(' ').toLowerCase().includes(query)));
  const filtered=base.filter(u=>kind==='全部'||kindOf(u)===kind);
  const groups=groupReleases(filtered);
  // Read the visible stories first, then the releases collapsed beneath them.
  const sequence=[
    ...groups.flatMap(group=>expanded.includes(group[0].id)?group:[group[0]]),
    ...groups.flatMap(group=>expanded.includes(group[0].id)?[]:group.slice(1))
  ];
  const firstUnread=sequence.find(u=>!u.isRead);
  const readCount=list.filter(u=>u.isRead).length;
  const lastPost=last?list.find(u=>u.id===last):undefined;

  function filter(key:string,value?:string) {
    const next=new URLSearchParams(params);
    if(value) next.set(key,value); else next.delete(key);
    setParams(next,{replace:true});
    if(window.scrollY>260)document.querySelector('.news-bar')?.scrollIntoView({block:'start'});
  }
  function reset(date=day) {
    setParams(date===dates[0]?{}:{day:date},{replace:true});
    setExpanded([]);
    window.scrollTo(0,0);
  }
  async function act(u:CreatorUpdate,action:'read'|'star'|'translate') {
    const key=u.id+action;
    if(busy.has(key))return;
    setBusy(prev=>new Set(prev).add(key));
    try {
      if(action==='read') await onToggleRead(u);
      if(action==='star') {
        await onToggleStar(u);
        setMessage(u.isStarred?'已取消收藏':'已加入收藏');
      }
      if(action==='translate') await onTranslate(u);
    } catch(e) {
      setMessage(e instanceof Error?e.message:'操作失败，请重试');
    } finally {
      setBusy(prev=>{const next=new Set(prev);next.delete(key);return next});
    }
  }
  function select(u:CreatorUpdate) {
    if(!u.isRead) void act(u,'read');
    setLast(u.id); localStorage.setItem('radar-last',u.id);
  }
  function open(u:CreatorUpdate,items=sequence) {
    origin.current=document.activeElement as HTMLElement;
    const order=items.map(x=>x.id);
    setQueue(order);setIndex(order.indexOf(u.id));select(u);
  }
  function move(step:number) {
    const next=byId.get(queue[index+step]);
    if(next){setIndex(index+step);select(next)}
  }
  function close() {
    setQueue([]);
    requestAnimationFrame(()=>origin.current?.focus({preventScroll:true}));
  }
  useEffect(()=>{
    if(!message)return;
    const timer=window.setTimeout(()=>setMessage(''),3000);
    return ()=>clearTimeout(timer);
  },[message]);
  useEffect(()=>{
    if(!active)return;
    dialog.current?.scrollTo(0,0);
    backdrop.current?.focus({preventScroll:true});
  },[active?.id]);

  if(!data)return <div className="empty-state">{loading?'正在打开简报…':error}
    {error&&<button className="btn" onClick={onRetry}>重新加载</button>}</div>;

  function row(u:CreatorUpdate,rest:CreatorUpdate[]=[]) {
    const author=creators.get(u.creatorSlug);
    const revealed=expanded.includes(u.id);
    const playable=parsePlayableVideo(u.url);
    const blurb=summary(u);
    return <li key={u.id} className={'story'+(u.isRead?' read':'')}>
      <div className="story-meta">
        <Link className="byline" to={'/creators/'+u.creatorSlug}><CreatorAvatar creator={author} size="sm"/><span>{author?.name||u.creatorSlug}</span></Link>
        <PlatformBadge platform={u.platform}/>
        <span className="brief-subject"><SubjectLinks item={u} limit={1}/></span>
        <time title={formatDateTime(u.publishedAt)}>{formatDateTime(u.publishedAt).slice(-5)}</time>
        <div className="story-tools">
          {playable&&<button className="tool" title="播放视频" aria-label="播放视频" onClick={()=>onPlayVideo(u)}><Play size={16} fill="currentColor"/></button>}
          {!u.translation&&<button className="tool extra" disabled={busy.has(u.id+'translate')} title="翻译成中文" aria-label="翻译成中文" onClick={()=>act(u,'translate')}><Languages size={17}/></button>}
          <StudyLink id={"post:"+u.id} className="tool extra" label="站内阅读与 AI 助学"><Sparkles size={16}/></StudyLink>
          <button className="tool" disabled={busy.has(u.id+'read')} aria-label={u.isRead?'标为未读':'标为已读'} title={u.isRead?'标为未读':'标为已读'} onClick={()=>act(u,'read')}>{u.isRead?<Check size={17}/>:<Circle size={14}/>}</button>
          <button className="tool save" aria-pressed={u.isStarred} disabled={busy.has(u.id+'star')} aria-label={u.isStarred?'取消收藏':'收藏'} title={u.isStarred?'取消收藏':'收藏'} onClick={()=>act(u,'star')}><Bookmark size={18} fill={u.isStarred?'currentColor':'none'}/></button>
        </div>
      </div>
      <button className="story-link" onClick={()=>open(u)}>
        <strong>{headline(u)}</strong>
        {!compact&&blurb&&blurb!==headline(u)&&<span>{blurb}</span>}
      </button>
      {rest.length>0&&<>
        <button className="releases" aria-expanded={revealed} onClick={()=>setExpanded(v=>revealed?v.filter(id=>id!==u.id):[...v,u.id])}>
          {revealed?'收起版本记录':`另有 ${rest.length} 个版本`}{revealed?<ChevronUp size={14}/>:<ChevronDown size={14}/>}
        </button>
        {revealed&&<ul className="release-list">{rest.map(item=>row(item))}</ul>}
      </>}
    </li>
  }
  return <>
    <section className="edition-cover">
      <Observatory/>
      <div className="cover-copy">
        <div className="date-pager">
          <button disabled={!dates[dayIndex+1]} aria-label="上一期" onClick={()=>reset(dates[dayIndex+1])}><ChevronLeft size={17}/></button>
          <label><CalendarDays size={15}/>{new Date(day+'T12:00:00').toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'})}
            <select aria-label="选择简报日期" value={day} onChange={e=>reset(e.target.value)}>{dates.map(d=><option key={d} value={d}>{d}</option>)}</select>
          </label>
          <button disabled={dayIndex<=0} aria-label="下一期" onClick={()=>reset(dates[dayIndex-1])}><ChevronRight size={17}/></button>
          {dayIndex>0&&<button onClick={()=>reset(dates[0])}>回到最新</button>}
        </div>
        <h1>{day===today?'今日简报':'每日简报'}</h1>
        <div className="cover-actions">
          <button className="start" disabled={!filtered.length} onClick={()=>open(firstUnread||sequence[0])}>
            {!filtered.length?'暂无动态':firstUnread?(readCount?'继续阅读':'开始阅读'):'重新阅读'} <ArrowRight size={17}/>
          </button>
          <small>{readCount} / {list.length} 已读</small>
          <span>{new Set(list.map(u=>u.creatorSlug)).size} 位博主，{list.length} 条动态</span>
        </div>
      </div>
    </section>

    <nav className="research-shortcuts" aria-label="专题直达">
      <Link to="/learn">学习地图</Link><Link to="/research/library">精选资料</Link>
      {['training','agents','industry','models','knowledge','media'].map(id=>{
        const a=areas.find(x=>x.id===id)!;
        return <Link key={id} to={'/research/'+id}>{a.name}</Link>;
      })}
      <Link to="/research">全部专题 <ArrowRight size={14}/></Link>
    </nav>
    <div className="brief-grid">
      <section className="news-column" aria-label="当日动态">
        <div className="news-bar">
          <div className="kind-tabs">{kinds.map(k=><button key={k} aria-pressed={k===kind} onClick={()=>filter('kind',k==='全部'?undefined:k)}>
            {k}<small>{k==='全部'?base.length:base.filter(u=>kindOf(u)===k).length}</small></button>)}</div>
          <div className="news-options">
            <button className="only-new" aria-pressed={unread} onClick={()=>filter('unread',unread?undefined:'1')}><span/>未读</button>
            <label className="tool" title="筛选议题"><ListFilter size={18}/><select value={category||''} aria-label="筛选议题" onChange={e=>filter('category',e.target.value)}>
              <option value="">全部议题</option><SubjectOptions items={list}/>
            </select></label>
            <button className="tool density" title={compact?'显示摘要':'紧凑列表'} aria-label={compact?'显示摘要':'紧凑列表'} onClick={()=>{setCompact(!compact);localStorage.setItem('radar-compact',compact?'0':'1')}}>{compact?<AlignLeft size={18}/>:<List size={18}/>}</button>
          </div>
        </div>
        <div className="mobile-topics">{ranked.map(([t])=><button key={t} aria-pressed={topic===t} onClick={()=>filter('topic',topic===t?undefined:t)}>{t}</button>)}</div>
        {(topic||category||query||platform)&&<div className="applied">{[topic,category,query,platform].filter(Boolean).join(' / ')} · {filtered.length} 条<button onClick={()=>reset()}>清空筛选 <X size={14}/></button></div>}
        <ul className={'stories'+(compact?' dense':'')}>{groups.map(([first,...others])=>row(first,others))}</ul>
        {!groups.length&&<div className="empty-state"><p>{list.length?'没有符合当前筛选的动态':'暂无动态'}</p><button className="btn" onClick={()=>reset(dates[0])}><RotateCcw size={14}/>返回最新简报</button></div>}
        <Link className="archive-link" to="/feed">浏览全部 {allUpdates.length} 条动态 <ArrowRight size={16}/></Link>
      </section>

      <aside className="brief-rail">
        <section className="reading-status">
          <div><h2>阅读进度</h2><span><b>{readCount}</b> / {list.length}</span></div>
          <progress max={list.length||1} value={readCount}/>
          {lastPost&&<button className="last-read" onClick={()=>open(lastPost,list)}>上次读到 · {headline(lastPost)}</button>}
        </section>
        {ranked.length>0&&<section><h2>热门话题</h2>
          <div className="topic-ranks">{ranked.map(([t,count],i)=><button key={t} aria-pressed={topic===t} onClick={()=>{filter('topic',topic===t?undefined:t);window.scrollTo(0,0)}}>
            <i>{String(i+1).padStart(2,'0')}</i><b>{t}</b><span>{count} 条</span><ArrowUpRight size={15}/>
          </button>)}</div>
        </section>}
        <section className="edition-authors"><h2>本期博主</h2>
          {[...new Set(list.map(u=>u.creatorSlug))].slice(0,6).map(slug=>
            <Link key={slug} to={'/creators/'+slug}><CreatorAvatar creator={creators.get(slug)} size="sm"/>{creators.get(slug)?.name||slug}<span>{list.filter(u=>u.creatorSlug===slug).length} 条</span></Link>)}
        </section>
        <button className="btn" disabled={batch} onClick={async()=>{setBatch(true);try{await onBatchTranslate()}catch{setMessage('批量翻译失败，请重试')}finally{setBatch(false)}}}><Languages size={16}/>{batch?'翻译中…':'批量翻译最新动态'}</button>
      </aside>
    </div>
    {active&&<div className="reading-backdrop" ref={backdrop} tabIndex={-1} role="dialog" aria-modal="true" aria-label="连续阅读"
      onClick={e=>{if(e.target===e.currentTarget)close()}}
      onKeyDown={e=>{
        if(document.querySelector('.player-backdrop, .cmd-backdrop'))return;
        if(e.key==='Escape'){close();return}
        if(e.key==='Tab'){
          const controls=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),textarea')).filter(el=>el.getClientRects().length);
          const first=controls[0], end=controls[controls.length-1];
          if(e.shiftKey && (e.target===first||e.target===e.currentTarget)){e.preventDefault();end?.focus()}
          else if(!e.shiftKey && e.target===end){e.preventDefault();first?.focus()}
        }
        if(e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey)return;
        if(['ArrowRight','j','ArrowLeft','k','s'].includes(e.key)) {
          e.preventDefault();
          if(e.key==='s')void act(active,'star');else move(['ArrowRight','j'].includes(e.key)?1:-1);
        }
      }}>
      <div className="reading-paper" ref={dialog}>
        <div className="read-nav">
          <button onClick={close}><X size={18}/>返回简报</button>
          <span>{index+1} / {queue.length}</span>
          <button onClick={()=>move(-1)} disabled={!index} title="上一条 (K)"><ChevronLeft size={16}/>上一条</button>
          <button onClick={()=>move(1)} disabled={index===queue.length-1} title="下一条 (J)">下一条<ChevronRight size={16}/></button>
          <button className="save" aria-label={active.isStarred?'取消收藏':'收藏'} aria-pressed={active.isStarred} onClick={()=>act(active,'star')} title="收藏 (S)"><Bookmark size={18} fill={active.isStarred?'currentColor':'none'}/></button>
        </div>
        <PostDetailView key={active.id} update={active} creator={creators.get(active.creatorSlug)}
          onPlayVideo={onPlayVideo} onTranslate={onTranslate} onToggleRead={u=>act(u,'read')} onToggleStar={u=>act(u,'star')}
          onSaveNote={onSaveNote} onSelectEntity={t=>{close();setParams({day,topic:t},{replace:true});window.scrollTo(0,0)}}/>
      </div>
    </div>}
    {message&&<div className="edition-toast" role="status">{message}</div>}
  </>
}
