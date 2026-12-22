import {StudyLink,paperId} from '../components/StudyReader';
import {Sparkles} from 'lucide-react';
import {Library} from '../research/Library';
import {resources} from '../research/resources';
import {useEffect,useState,useMemo} from 'react';
import {Link,useParams,useSearchParams} from 'react-router-dom';
import {ArrowUpRight,ArrowRight,BookOpen,ChevronDown,Layers3,Search,ChevronUp,Bookmark,Database,Network,Blocks,ScanEye,Cpu,Terminal,Briefcase,ShieldCheck,ChartNoAxesCombined,GraduationCap,Newspaper} from 'lucide-react';
import {areas,subjects,matches} from '../research/catalog';
import {studies,guides} from '../research/essays';
import {formatShortDate} from '../api';
import type {CreatorUpdate,OverviewResponse} from '../types';
import {PlatformBadge} from '../components/PlatformBadge';
import {PostDrawer} from '../components/PostDetailView';
import {CreatorAvatar} from '../components/CreatorAvatar';

const symbols=[Layers3,Network,Blocks,Database,ScanEye,Cpu,Terminal,Briefcase,ShieldCheck,ChartNoAxesCombined,GraduationCap,Newspaper];

interface Props {
  data:OverviewResponse|null;
  allUpdates:CreatorUpdate[];
  error:string|null;
  onPlayVideo:(item:CreatorUpdate)=>void;
  onSaveNote:(item:CreatorUpdate,note:string)=>Promise<void>;
  onToggleRead:(item:CreatorUpdate)=>Promise<void>;
  onToggleStar:(item:CreatorUpdate)=>Promise<void>;
  onTranslate:(item:CreatorUpdate,options?:{force?:boolean;includeTranscript?:boolean})=>Promise<void>;
}

function Weave({offset}:{offset:number}) {
  return <svg viewBox="0 0 250 150" className="weave" aria-hidden="true">
    <circle cx="154" cy="74" r="58" fill="#f15b35"/>
    {Array.from({length:23},(_,i)=><ellipse key={i} cx={119+i*2} cy="75" rx="90" ry={16+i*.6}
      transform={`rotate(${-42+i*3.3+offset*9} ${119+i*2} 75)`} fill="none" stroke="#192635" strokeWidth="1.1"/>)}
    <circle cx="126" cy="72" r="5" fill="#fcfbf8" stroke="#18212b" strokeWidth="2"/>
  </svg>;
}

function StudyReader({topic,onPick}:{topic:string;onPick:(name:string)=>void}){
  const study=studies.find(s=>s.topic===topic)||studies[0];
  const [expanded,setExpanded]=useState(true);
  const next=studies[studies.indexOf(study)+1];
  return <article className="study">
    <div className="study-tag"><BookOpen size={16}/>深度研究 <span>{study.topic}</span>
      <small>{studies.indexOf(study)+1} / {studies.length}</small></div>
    <h2><button onClick={()=>setExpanded(!expanded)} aria-expanded={expanded}>{study.title}{expanded?<ChevronUp/>:<ChevronDown/>}</button></h2>
    <p>{study.takeaway}</p>
    {expanded&&<div className="study-body">
      <h3>论文发现</h3><p>{study.experiment}</p>
      <h3>结论的边界</h3><p>{study.caveat}</p>
      <h3>可以怎样验证</h3><p>{study.design}</p>
    </div>}
    <div className="paper-links"><StudyLink className="open-tutor" id={"study:"+topic}><Sparkles size={14}/>AI 助学</StudyLink>{study.papers.map(([name,id])=><StudyLink key={id} id={paperId(id)}>{name}<ArrowUpRight size={14}/></StudyLink>)}</div>
    {expanded&&next&&<button className="next-study" onClick={()=>onPick(next.topic)}>下一篇　{next.topic} <ArrowRight size={15}/></button>}
  </article>;
}

export function ResearchPage(props:Props){
  const {data,allUpdates,error,onToggleStar,onToggleRead}=props;
  const {areaId}=useParams();
  const [params,setParams]=useSearchParams();
  const area=areas.find(a=>a.id===areaId)||areas[0];
  const library=areaId==='library';
  const training=area.id==='training';
  const topic=area.topics.find(([t])=>t===params.get('topic'))?.[0]||'';
  const [selected,setSelected]=useState('');
  useEffect(()=>{setSelected('');setDirectory(false)},[areaId,topic]);
  const [notice,setNotice]=useState('');
  const q=params.get('q')||'';
  const unread=params.get('unread')==='1';
  const [size,setSize]=useState(20);
  const [directory,setDirectory]=useState(false);
  const authors=useMemo(()=>new Map(data?.creators.map(c=>[c.slug,c])),[data]);
  const index=useMemo(()=>new Map(areas.map(a=>[a.id,allUpdates.filter(u=>matches(u,a.name))])),[allUpdates]);
  const items=index.get(area.id)!;
  const filtered=items.filter(u=>(!topic||subjects(u).includes(topic))&&(!unread||!u.isRead)&&
    (!q||[u.title,u.analysis?.displayTitle,u.translation?.titleZh,u.analysis?.oneLiner,u.userNote,authors.get(u.creatorSlug)?.name,...subjects(u)].join(' ').toLowerCase().includes(q.trim().toLowerCase())));
  const active=allUpdates.find(u=>u.id===selected)||null;
  const guide=guides[area.id];
  const showGuide=!topic||['教育与学习','长上下文','规划与执行','检索增强与知识库','推理加速与服务','AI 编程','评测与基准','多模态理解'].includes(topic);
  function change(key:string,value:string){
    const next=new URLSearchParams(params);
    if(value)next.set(key,value);else next.delete(key);
    setParams(next,{replace:key==='q'});setSize(20);
  }
  function pick(name:string){
    change('topic',name);
    if(window.scrollY>220)window.scrollTo(0,0);
  }
  function open(u:CreatorUpdate){
    setSelected(u.id);
    if(!u.isRead)onToggleRead(u).catch(()=>setNotice('已读状态保存失败，请重试'));
  }
  const nav=<nav aria-label="研究方向">
    <Link to="/research/library" aria-current={library?'page':undefined} onClick={()=>setDirectory(false)}><BookOpen size={17}/>精选资料<small>{resources.length}</small></Link>
    {areas.map((a,i)=>{
    const Icon=symbols[i];
    return <Link key={a.id} to={'/research/'+a.id} aria-current={!library&&area===a?'page':undefined}
      onClick={()=>{setDirectory(false);setSize(20);window.scrollTo(0,0)}}><Icon size={17}/>{a.name}<small>{index.get(a.id)?.length}</small></Link>
  })}</nav>;
  return <div className="research">
    <aside className="field-directory"><h2>研究方向</h2>{nav}<p>方向旁的数字为动态数。按标题和摘要自动归类。跨领域动态可出现在多个方向，每个方向内只计一次。</p></aside>
    <section className="field-view">
      <button className="field-switch" onClick={()=>setDirectory(v=>!v)} aria-expanded={directory}>精选资料与 {areas.length} 个研究方向 {directory?<ChevronUp size={17}/>:<ChevronDown size={17}/>}</button>
      {directory&&<div className="field-mobile">{nav}</div>}
      {library?<Library key="all"/>:<><header className="field-header">
        <div><h1>{area.name}</h1><p>{area.description}</p></div>
        <Weave offset={areas.indexOf(area)}/>
      </header>
      <div className="field-topics" aria-label="细分议题">
        <button aria-pressed={!topic} onClick={()=>pick('')}>全部 <small>{items.length}</small></button>
        {area.topics.map(([t])=><button key={t} aria-pressed={t===topic} onClick={()=>pick(t)}>{t} <small>{items.filter(u=>subjects(u).includes(t)).length}</small></button>)}
      </div>
      {training&&!topic&&<div className="study-index">
        <h2><BookOpen size={18}/>模型训练深度研究 <small>8 篇</small></h2>
        <div>{studies.map((s,i)=><button key={s.topic} onClick={()=>pick(s.topic)}>
          <span>0{i+1}</span><b>{s.title}</b>
        </button>)}</div>
      </div>}
      {training?(topic&&<StudyReader key={topic} topic={topic} onPick={pick}/>):showGuide&&guide&&
        <article className="study guide">
          <div className="study-tag"><BookOpen size={16}/>{area.name}导读</div>
          <h2>{guide[0]}</h2><p>{guide[1]}</p>
          <div className="paper-links"><StudyLink className="open-tutor" id={"guide:"+area.id}><Sparkles size={14}/>AI 助学</StudyLink><StudyLink id={paperId(guide[3])}>{guide[2]}<ArrowUpRight size={14}/></StudyLink></div>
        </article>}
      <Library key={area.id+topic} areaId={area.id} topic={topic}/><div className="field-tools">
        <h2>相关动态 <small>{filtered.length}</small></h2>
        <label><Search size={15}/><input aria-label="在本方向搜索" type="search" value={q} onChange={e=>change('q',e.target.value)} placeholder="搜标题、作者或批注"/></label>
        <button className="only-new" aria-pressed={unread} onClick={()=>change('unread',unread?'':'1')}><span/>未读</button>
      </div>
      {notice&&<p role="alert">{notice}</p>}
      {!data?<div className="empty-state">{error||'正在整理动态…'}</div>:
        !filtered.length?<div className="empty-state"><p>{unread||q?'当前筛选没有匹配的动态。':'已收录的动态暂未覆盖这个议题。'}</p>
          {(topic||q||unread)&&<button className="btn" onClick={()=>setParams({})}>查看本方向全部动态</button>}</div>:
        <ul className="field-list">{filtered.slice(0,size).map(u=>{
          const author=authors.get(u.creatorSlug);
          const tags=subjects(u).filter(t=>area.topics.some(([name])=>name===t));
          return <li key={u.id} className={u.isRead?'read':''}>
            <div className="field-meta">
              <Link className="byline" to={'/creators/'+u.creatorSlug}><CreatorAvatar creator={author} size="xs"/><span>{author?.name||u.creatorSlug}</span></Link>
              <PlatformBadge platform={u.platform}/>
              <time dateTime={u.publishedAt}>{formatShortDate(u.publishedAt)}</time>
              <button className="tool save" aria-pressed={u.isStarred} aria-label={u.isStarred?'取消收藏':'收藏'} onClick={()=>onToggleStar(u).catch(()=>setNotice('收藏失败，请重试'))}><Bookmark size={17} fill={u.isStarred?'currentColor':'none'}/></button>
            </div>
            <button className="field-story" onClick={()=>open(u)}>{u.translation?.titleZh||u.analysis?.displayTitle||u.title}</button>
            <div className="field-tags">{tags.map(t=><button key={t} onClick={()=>pick(t)}>{t}</button>)}</div>
          </li>
        })}</ul>}
      {filtered.length>size&&<button className="btn more-results" onClick={()=>setSize(size+20)}>再看 {Math.min(20,filtered.length-size)} 条</button>}
    </>}
    </section>
    <PostDrawer key={area.id+topic} {...props} update={active} creator={active?authors.get(active.creatorSlug):undefined} onClose={()=>setSelected('')}/>
  </div>
}
