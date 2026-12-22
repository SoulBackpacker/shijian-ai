import { Link } from 'react-router-dom';
import { areas, subjects } from './catalog';
import type { CreatorUpdate } from '../types';

export function subjectUrl(label:string){
  const area=areas.find(a=>a.topics.some(([t])=>t===label));
  return area?'/research/'+area.id+'?topic='+encodeURIComponent(label):'/feed?category='+encodeURIComponent(label);
}

export function SubjectOptions({items,manual=false}:{items?:CreatorUpdate[];manual?:boolean}){
  const present=items?new Set(items.flatMap(subjects)):null;
  return <>{areas.map(a=>{
    const topics=a.topics.filter(([label])=>!present||present.has(label));
    return topics.length?<optgroup key={a.id} label={a.name}>
      {!manual&&<option value={a.name}>{a.name} · 全部</option>}
      {topics.map(([t])=><option key={t} value={t}>{t}</option>)}
    </optgroup>:null;
  })}</>;
}

export function SubjectLinks({item,limit=4}:{item:CreatorUpdate;limit?:number}){
  return <>{subjects(item).slice(0,limit).map(name=><Link className="subject-link" key={name} to={subjectUrl(name)}>{name}</Link>)}</>;
}
