import {StudyLink} from '../components/StudyReader';
import {useEffect,useState,useRef} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {ArrowRight,ArrowUpRight,Check,ChevronRight,BookMarked,Map,Search} from 'lucide-react';
import {areas} from '../research/catalog';
import {lessons,paths,sequence} from '../research/lessons';
import {byId} from '../research/resources';
import {subjectUrl} from '../research/Subjects';
import {Source} from '../research/Library';

const fields=sequence.map(id=>{
  const area=areas.find(a=>a.id===id)!;
  return {...area,steps:lessons.filter(l=>area.topics.some(([t])=>t===l.topic)).map(l=>l.topic)};
});
const all=fields.flatMap(a=>a.steps);
const key='shijian.learn.v1.';
function read(name:string){
  try{return localStorage.getItem(key+name)||''}catch{return ''}
}
function initialDone():string[]{
  try{const list=JSON.parse(read('done'));return all.filter(t=>Array.isArray(list)&&list.includes(t))}catch{return []}
}
const bands=['模型原理','构建应用','工程交付','实践与趋势'];
const num=(n:number)=>String(n).padStart(2,'0');
export function LearnPage(){
  const [params,set]=useSearchParams();
  const [done,mark]=useState(initialDone);
  const [failed,fail]=useState(false);
  const [query,search]=useState('');
  const [last]=useState(()=>new URLSearchParams(read('location')));
  const body=useRef<HTMLDivElement>(null);
  const current=params.has('topic')||params.has('path')?params:last;
  const path=paths.find(p=>p.id===current.get('path'));
  const course=path?.steps||all;
  const unfinished=(arr:string[])=>arr.find(t=>!done.includes(t))||arr[0];
  const topic=course.find(t=>t===current.get('topic'))||unfinished(course);
  const area=fields.find(a=>a.steps.includes(topic))!;
  const rail=path?.steps||area.steps;
  const index=course.indexOf(topic);
  const next=course[index+1]||course.find(t=>!done.includes(t)&&t!==topic);
  const lesson=lessons.find(l=>l.topic===topic)!;
  const [main,...more]=lesson.ids.map(id=>byId.get(id)!);
  const completed=done.includes(topic);
  const count=(arr:string[])=>arr.filter(t=>done.includes(t)).length;
  const found=lessons.filter(l=>[l.topic,l.concepts,l.title,...l.ids.map(id=>byId.get(id)?.title)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const progress=count(course);
  function remember(name:string,v:string){try{localStorage.setItem(key+name,v)}catch{fail(true)}}
  useEffect(()=>{remember('location',new URLSearchParams({path:path?.id||'',topic}).toString())},[topic,path]);
  useEffect(()=>{
    if(params.has('topic')&&window.innerWidth<=760){
      const frame=requestAnimationFrame(()=>body.current?.scrollIntoView({block:'start'}));
      return ()=>cancelAnimationFrame(frame);
    }
  },[]);
  function go(to:string,route=path?.id||'',scroll=true){
    search('');
    set(route?{path:route,topic:to}:{topic:to});
    if(scroll)requestAnimationFrame(()=>body.current?.scrollIntoView({block:'start'}));
  }
  function toggle(){
    const result=completed?done.filter(t=>t!==topic):[...done,topic];
    mark(result);remember('done',JSON.stringify(result));
  }
  const nextArea=fields.find(a=>a.steps.includes(next||''));
  return <div className="learn">
    <header className="atlas-title">
      <div><h1>大模型学习地图</h1><p>从图中选一个方向，或按目标跟学。每一站都有首选资料、阅读重点和练习。</p></div>
      <Link to="/research/library"><BookMarked size={17}/>精选资料<ArrowRight size={15}/></Link>
    </header>
    <div className="paths" aria-label="学习路线">
      <button aria-pressed={!path} onClick={()=>go(topic,'',false)}><Map size={16}/>全景地图</button>
      {paths.map(p=><button key={p.id} aria-pressed={path===p} onClick={()=>go(unfinished(p.steps),p.id,false)}>{p.name}</button>)}
    </div>
    {!path?<div className="atlas">
      <div className="field-map">{bands.map((band,i)=><div key={band} className={'band tint'+i}>
        <h2><i/>{band}</h2>
        {fields.slice(i*3,i*3+3).map((a,j)=><button key={a.id} aria-pressed={a===area} onClick={()=>go(a===area?topic:unfinished(a.steps),'')}>
          <span>{num(3*i+j+1)}</span><b>{a.name}</b><small>{count(a.steps)}/{a.steps.length}</small>
        </button>)}
      </div>)}</div>
    </div>:<div className="path-goal"><b>{path.name} · {path.steps.length} 站</b><span>{path.goal}</span></div>}
    <div className="learn-progress"><span>{path?'本路线':'全图'}已完成 <strong>{progress} / {course.length}</strong></span>
      <progress value={progress} max={course.length}/><small role="status">{failed?'本次进度未能保存在浏览器中':'进度保存在当前浏览器'}</small>
      <label><Search size={15}/><input type="search" value={query} onChange={e=>search(e.target.value)} placeholder="查知识点，如 GRPO" aria-label="搜索知识点"/></label>
    </div>
    {query.trim()&&<div className="learn-results">{found.length?found.map(l=><button key={l.topic} onClick={()=>go(l.topic,'')}>{l.topic} <ChevronRight size={14}/></button>):'没找到相关知识点，试试「检索」或「注意力」。'}</div>}
    <div className="learn-body" ref={body}>
      <div className="learn-rail">
        <h2>{path?.name||area.name}<small>{count(rail)} / {rail.length}</small></h2>
        <ol>{rail.map((t,i)=><li key={t}><button aria-current={t===topic?'step':undefined} className={done.includes(t)?'is-done':''} onClick={()=>go(t)}>
          <i>{done.includes(t)?<Check size={14} aria-label="已完成"/>:num(i+1)}</i>{t}
        </button></li>)}</ol>
        <select aria-label="选择学习站点" value={topic} onChange={e=>go(e.target.value)}>{rail.map((t,i)=><option key={t} value={t}>{done.includes(t)?'✓ ':num(i+1)+'　'}{t}</option>)}</select>
      </div>
      <article className="lesson">
        <div className="lesson-kicker"><span>{area.name}　/　{topic}</span>
          <Link to={subjectUrl(topic)}>{area.id==='training'?'读深度研究':'看相关专题'} <ArrowRight size={14}/></Link></div>
        <h2>{lesson.title}</h2>
        <p className="concepts">{lesson.concepts}</p>
        <StudyLink id={"lib:"+main.id} className="primary-ref">
          <div><strong>首选</strong><Source item={main}/></div>
          <h3>{main.title} <ArrowUpRight size={18}/></h3>
          <p>{lesson.focus}</p>
        </StudyLink>
        {more.length>0&&<div className="further"><b>继续深入</b><div>{more.map(r=><StudyLink key={r.id} id={"lib:"+r.id}>
          <small>{r.kind} · {r.publisher}</small>{r.title}<ArrowUpRight size={14}/></StudyLink>)}</div></div>}
        <div className="exercise"><h3>动手检验</h3><p>{lesson.task}</p></div>
        <footer><button className="complete-step" onClick={toggle} aria-pressed={completed}><Check size={16}/>{completed?'已完成 · 撤销':'标记学完'}</button>
          {next?<button className="next-lesson" onClick={()=>go(next)}>{nextArea!==area?nextArea?.name:'下一站'} · {next} <ArrowRight size={16}/></button>:completed?<span>全部学完了</span>:null}</footer>
      </article>
    </div>
  </div>
}
