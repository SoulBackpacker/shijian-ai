import {StudyLink} from '../components/StudyReader';
import {useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {ArrowUpRight,ArrowRight,BookMarked,Map} from 'lucide-react';
import {areas} from './catalog';
import {resources,includesTerm,type Resource} from './resources';
import {learnUrl,lessons} from './lessons';

export function Source({item:r}:{item:Resource}){
  return <span className="ref-line"><b>{r.kind}</b>{r.publisher}{r.org!==r.publisher?' · '+r.org+' 相关':''}{r.year&&' · '+r.year}</span>;
}
function Entry({item:r,full}:{item:Resource;full:boolean}){
  return <article className="ref">
    <StudyLink id={"lib:"+r.id}>
      <Source item={r}/><h3>{r.title} <ArrowUpRight size={15}/></h3>
      <p>{r.why}</p>
    </StudyLink>
    {full&&<div>{r.topics.map(t=><Link key={t} to={learnUrl(t)}>{t}</Link>)}</div>}
  </article>
}
export function Library({areaId='',topic=''}:{areaId?:string;topic?:string}){
  const [params,set]=useSearchParams();
  const full=!areaId;
  const [expanded,expand]=useState(false);
  const scope=full?params.get('area')||'':areaId;
  const area=areas.find(a=>a.id===scope);
  const org=full?params.get('org')||'':'';
  const kind=full?params.get('kind')||'':'';
  const term=full?params.get('q')||'':'';
  const group=resources.filter(r=>(topic?r.topics.includes(topic):!area||area.topics.some(([t])=>r.topics.includes(t)))&&(!org||org===r.org)&&(!kind||kind===r.kind)&&includesTerm(r,term));
  function filter(key:string,value:string){
    const next=new URLSearchParams(params);
    if(value)next.set(key,value);else next.delete(key);
    set(next,{replace:key==='q'});
  }
  if(!full&&!group.length)return null;
  const picks=new Set<Resource>();
  for(const type of ['论文','文章','视频']){
    const r=group.find(r=>r.kind===type);
    if(r)picks.add(r);
  }
  const sorted=[...new Set([...picks,...group])];
  const start=lessons.find(l=>l.topic===topic||!topic&&area?.topics.some(([t])=>t===l.topic));
  return <section className={'refs'+(full?' all-refs':'')}>
    {full?<><h1>精选资料</h1>
      <p>优先收录原始研究与工程实践。按相关机构筛选时，第三方解读会标明实际发布者。</p>
      <div className="ref-filter">
        <input type="search" placeholder="搜资料、主题或机构" aria-label="搜索精选资料" value={term} onChange={e=>filter('q',e.target.value)}/>
        <select value={scope} aria-label="研究方向" onChange={e=>filter('area',e.target.value)}><option value="">全部方向</option>{areas.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select>
        <select value={org} aria-label="相关机构" onChange={e=>filter('org',e.target.value)}><option value="">全部机构</option>{['Anthropic','OpenAI','DeepSeek',...new Set(resources.filter(r=>!['Anthropic','OpenAI','DeepSeek'].includes(r.org)).map(r=>r.org))].map(o=><option key={o}>{o}</option>)}</select>
        <select value={kind} aria-label="资料类型" onChange={e=>filter('kind',e.target.value)}><option value="">全部类型</option>{['论文','文章','视频','开源','课程'].map(k=><option key={k}>{k}</option>)}</select>
      </div>
      <div className="ref-head"><span role="status">共 {group.length} 条资料</span>{(org||scope||kind||term)&&<button onClick={()=>set({})}>清除筛选</button>}</div>
    </>:<div className="ref-head"><h2><BookMarked size={17}/>精选资料 <small>{group.length}</small></h2>
      {start&&<Link to={learnUrl(start.topic)}><Map size={15}/>去学习地图</Link>}
    </div>}
    <div className="ref-grid">{(full||expanded?sorted:sorted.slice(0,3)).map(r=><Entry key={r.id} item={r} full={full}/>)}</div>
    {!group.length&&<p className="empty-state">没有符合条件的资料，请调整筛选。</p>}
    {!full&&<div className="ref-foot">{group.length>3&&<button onClick={()=>expand(!expanded)} aria-expanded={expanded}>{expanded?'收起资料':'展开其余 '+(group.length-3)+' 条'}</button>}
      <Link to={'/research/library?area='+scope}>在资料库筛选 <ArrowRight size={14}/></Link></div>}
  </section>
}
