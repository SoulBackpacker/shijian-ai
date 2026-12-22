'use strict';
const {fields,paths,lessons,resources}=catalog;
const $=s=>document.querySelector(s);
const main=$('main'), dialog=$('dialog');
const all=fields.flatMap(a=>a.steps);
const lesson=t=>lessons.find(l=>l.topic===t);
const area=t=>fields.find(a=>a.steps.includes(t));
const byId=id=>resources.find(r=>r.id===id);
const num=i=>String(i+1).padStart(2,'0');
const escapeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const mapLink=t=>'#map?topic='+encodeURIComponent(t);
const guideLink=id=>'#read/'+encodeURIComponent(id);
const list=(items,fn)=>items.map(fn).join('');
const meta=r=>`<span class="ref-line"><b>${r.kind}</b> ${escapeText(r.publisher)} · ${r.year}</span>`;
const bands=['模型原理','构建应用','工程交付','实践与趋势'];
const key='shijian.public.v1';
let state={},failed=false;
try{state=JSON.parse(localStorage.getItem(key))||{}}catch{failed=true}
const done=new Set(all.filter(t=>Array.isArray(state.done)&&state.done.includes(t)));
const count=steps=>steps.filter(t=>done.has(t)).length;
const first=steps=>steps.find(t=>!done.has(t))||steps[0];
let route=paths.find(p=>p.id===state.path);
let topic=state.topic;
function save(){
  try{localStorage.setItem(key,JSON.stringify({topic,path:route?.id,done:[...done]}))}catch{failed=true}
}
function go(t,path,scroll=true){
  topic=t;
  route=path;
  const params=new URLSearchParams({topic:t});
  if(path)params.set('path',path.id);
  history.pushState(null,'','#map?'+params);
  previous=location.hash;
  renderMap(scroll);
}
function renderMap(scroll){
  const course=route?.steps||all;
  if(!course.includes(topic))topic=first(course);
  save();
  const a=area(topic),l=lesson(topic),rail=route?.steps||a.steps;
  const [r,...more]=l.ids.map(byId);
  const next=course[course.indexOf(topic)+1]||course.find(t=>t!==topic&&!done.has(t));
  const completed=done.has(topic);
  main.innerHTML=`<div class="learn">
    <header class="atlas-title"><div><h1>大模型学习地图</h1><p>选一个领域，或按目标跟学。每一站都有首选资料、阅读重点和练习。</p></div></header>
    <div class="paths"><button aria-pressed="${!route}">全景地图</button>${list(paths,p=>`<button aria-pressed="${p===route}">${p.name}</button>`)}</div>
    ${route?`<div class="path-goal"><b>${route.name} · ${course.length} 站</b><span>${route.goal}</span></div>`:
    `<div class="atlas"><div class="field-map">${list(bands,(band,i)=>`<div class="band tint${i}">
      <h2><i></i>${band}</h2>${list(fields.slice(3*i,3*i+3),(f,j)=>`<button aria-pressed="${a===f}"><span>${num(3*i+j)}</span><b>${f.name}</b><small>${count(f.steps)}/${f.steps.length}</small></button>`)}</div>`)}</div></div>`}
    <div class="learn-progress"><span>${route?'本路线':'全图'}已完成 <strong>${count(course)} / ${course.length}</strong></span>
      <progress aria-label="完成进度" value="${count(course)}" max="${course.length}"></progress><small role="status">${failed?'浏览器未能保存进度':'进度保存在当前浏览器'}</small>
      <label><input type="search" placeholder="查知识点，如 GRPO" aria-label="搜索知识点"></label></div>
    <div class="learn-results"></div>
    <div class="learn-body">
      <div class="learn-rail"><h2>${route?.name||a.name}<small>${count(rail)} / ${rail.length}</small></h2>
        <ol>${list(rail,(t,i)=>`<li><button ${t===topic?'aria-current="step"':''} class="${done.has(t)?'is-done':''}"><i>${done.has(t)?'✓':num(i)}</i>${t}</button></li>`)}</ol>
        <select aria-label="选择学习站点">${list(rail,(t,i)=>`<option ${t===topic?'selected':''}>${done.has(t)?'✓':num(i)}　${t}</option>`)}</select>
      </div>
      <article class="lesson">
        <div class="lesson-kicker"><span>${a.name}　/　${topic}</span><a href="#library?field=${a.id}">本领域导读 →</a></div>
        <h2>${l.title}</h2><p class="concepts">${l.concepts}</p>
        <a class="primary-ref" href="${guideLink(r.id)}"><div><strong>首选</strong>${meta(r)}</div><h3>${escapeText(r.title)}</h3><p>${l.focus}</p></a>
        ${more.length?`<div class="further"><b>继续深入</b><div>${list(more,x=>`<a href="${guideLink(x.id)}"><small>${x.kind} · ${escapeText(x.publisher)}</small>${escapeText(x.title)} →</a>`)}</div></div>`:''}
        <div class="exercise"><h3>动手检验</h3><p>${l.task}</p></div>
        <footer><button class="complete-step" aria-pressed="${completed}">${completed?'✓ 已完成 · 撤销':'标记学完'}</button>
        ${next?`<button class="next-lesson">下一站 · ${next} →</button>`:'<span>已到最后一站</span>'}</footer>
      </article></div></div>`;
  document.querySelectorAll('.paths button').forEach((b,i)=>b.onclick=()=>go(i?first(paths[i-1].steps):topic,paths[i-1],false));
  document.querySelectorAll('.band button').forEach((b,i)=>b.onclick=()=>go(fields[i]===a?topic:first(fields[i].steps)));
  document.querySelectorAll('.learn-rail button').forEach((b,i)=>b.onclick=()=>go(rail[i],route));
  $('.learn-rail select').onchange=e=>go(rail[e.target.selectedIndex],route);
  $('.complete-step').onclick=()=>{
    completed?done.delete(topic):done.add(topic);
    renderMap(false);
    $('.complete-step').focus({preventScroll:true});
  };
  if(next)$('.next-lesson').onclick=()=>go(next,route);
  $('.learn-progress input').oninput=e=>{
    const q=e.target.value.trim().toLowerCase();
    const results=lessons.filter(x=>[x.topic,x.concepts,x.title,x.focus,...x.ids.map(id=>byId(id).title)].join(' ').toLowerCase().includes(q));
    $('.learn-results').innerHTML=!q?'':list(results,x=>`<button>${x.topic} →</button>`)||'没找到相关知识点，试试「检索」或「注意力」。';
    document.querySelectorAll('.learn-results button').forEach((b,i)=>b.onclick=()=>go(results[i].topic));
  };
  if(scroll)$('.learn-body').scrollIntoView();
}
function renderLibrary(field){
  const options=items=>list([...new Set(items)],v=>`<option>${escapeText(v)}</option>`);
  main.innerHTML=`<section class="all-refs"><h1>精选导读</h1><p>按领域、机构和类型挑选材料。打开导读，查看阅读重点、相关知识点与练习。</p>
    <div class="ref-filter"><input type="search" aria-label="搜索导读" placeholder="搜标题、知识点或作者">
    <select aria-label="领域"><option value="">全部领域</option>${list(fields,a=>`<option value="${a.id}" ${field===a.id?'selected':''}>${a.name}</option>`)}</select>
    <select aria-label="相关机构或作者"><option value="">全部机构与作者</option>${options(resources.map(r=>r.org))}</select>
    <select aria-label="资料类型"><option value="">全部类型</option>${options(resources.map(r=>r.kind))}</select></div>
    <div class="ref-head"><span role="status"></span><button>清除筛选</button></div><div class="ref-grid"></div></section>`;
  const [input,category,org,kind]=document.querySelectorAll('.ref-filter>*');
  function filter(){
    const q=input.value.trim().toLowerCase();
    const found=resources.filter(r=>(!org.value||org.value===r.org)&&(!kind.value||kind.value===r.kind)&&
      (!category.value||r.topics.some(t=>area(t).id===category.value))&&
      [r.title,r.why,r.org,r.publisher,...r.topics].join(' ').toLowerCase().includes(q));
    $('.ref-head span').textContent=found.length?`${found.length} 条导读`:'未找到导读，请换个关键词或清除筛选。';
    $('.ref-grid').innerHTML=list(found,r=>`<article class="ref"><a href="${guideLink(r.id)}">${meta(r)}<h3>${escapeText(r.title)}</h3><p>${escapeText(r.why)}</p></a>
      <div>${list(r.topics,t=>`<a href="${mapLink(t)}">${t}</a>`)}</div></article>`);
  }
  $('.ref-filter').oninput=filter;
  $('.ref-head button').onclick=()=>{input.value=category.value=org.value=kind.value='';filter()};
  filter();
}
function openGuide(r){
  const fromMap=!!$('.learn');
  const l=fromMap&&lesson(topic).ids.includes(r.id)?lesson(topic):lesson(r.topics.find(t=>lesson(t).ids[0]===r.id)||r.topics[0]);
  const [title,body,caveat]=l.guide||area(l.topic).guide;
  $('dialog article').innerHTML=`${meta(r)}<h2 id="guide-title">${escapeText(r.title)}</h2><p>${escapeText(r.why)}</p>
    ${l.ids[0]===r.id?`<h3>阅读重点</h3><p>${l.focus}</p>`:''}
    <aside><span class="ref-line">延伸思考 · ${area(l.topic).name}</span><h3>${title}</h3><p>${body}</p>${caveat?`<p>${caveat}</p>`:''}</aside>
    <h3>练习 · ${l.topic}</h3><p>${l.task}</p>
    <h3>回到地图学习</h3>${list([...new Set([l.topic,...r.topics])],t=>`<a href="${mapLink(t)}">${t} →</a>`)}`;
  dialog.showModal();
  dialog.scrollTop=0;
}
let previous='';
function render(){
  let hash=location.hash;
  if(hash.startsWith('#read/')){
    const r=resources.find(x=>guideLink(x.id)===hash);
    if(r){
      if(!previous){previous='#library';renderLibrary();$('nav a[href="#library"]').setAttribute('aria-current','page')}
      openGuide(r);
      return;
    }
  }
  if(dialog.open)dialog.close();
  if((hash||'#map')===previous&&main.querySelector('section, .learn'))return;
  previous=hash||'#map';
  const [page,query]=hash.split('?'),params=new URLSearchParams(query);
  const lib=page==='#library';
  document.querySelectorAll('nav a:not(.logo)').forEach(a=>{
    if(a.hash===(lib?'#library':'#map'))a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  window.scrollTo(0,0);
  if(lib)renderLibrary(params.get('field'));
  else{
    if(params.has('topic')){route=paths.find(p=>p.id===params.get('path'));topic=params.get('topic')}
    renderMap(params.has('topic'));
  }
}
dialog.onclose=()=>{
  if(location.hash.startsWith('#read/'))history.replaceState(null,'',previous);
};
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
window.addEventListener('hashchange',render);
render();
