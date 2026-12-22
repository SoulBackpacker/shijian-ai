import {useEffect,useState,useRef,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import {ArrowLeft,ArrowUp,BookOpen,Languages,LoaderCircle,Quote,RotateCcw,Sparkles,Square,X} from 'lucide-react';
import {AssistantSettings,modelConfig} from './AssistantSettings';
import {apiUrl,apiFetch} from '../api';
import {resources} from '../research/resources';
import {parsePlayableVideo} from '../utils/video';
import './study-reader.css';

interface Block {text:string;style?:string;at?:number;page?:number}
interface Material {title:string;why?:string;kind:string;publisher:string;scope:string;year?:string;blocks:Block[];paper?:string;video?:string;direct?:string;bili?:string;frame?:string;ready:boolean}
interface Turn {model?:string;question:string;answer:string;sections:number[];quote?:string;truncated?:boolean}
const room=new Map<string,Turn[]>();
const time=(v:number)=>Math.floor(v/60)+':'+String(v%60).padStart(2,'0');
export const paperId=(id:string)=>'lib:'+(resources.find(x=>x.url.endsWith('/'+id))?.id||id);
export function StudyLink({id,children,className,label,onOpen}:{id:string;children:ReactNode;className?:string;label?:string;onOpen?:()=>void}){
  const {pathname,search}=useLocation();
  return <Link to={{pathname,search,hash:'#read='+encodeURIComponent(id)}} state={{study:true}} className={className}
    title={label} aria-label={label} onClick={()=>onOpen?.()}>{children}</Link>
}
export function StudyReader(){
  const {hash}=useLocation();
  let id='';
  if(hash.startsWith('#read='))try{id=decodeURIComponent(hash.slice(6))}catch{}
  return id?createPortal(<Reader key={id} id={id}/>,document.body):null;
}
function Reader({id}:{id:string}){
  const navigate=useNavigate(),{pathname,search,state}=useLocation();
  const dialog=useRef<HTMLDialogElement>(null);
  const [doc,setDoc]=useState<Material|null>(null);
  const [loadError,loadFail]=useState('');
  const [attempt,retry]=useState(0);
  function close(){
    if(!state?.study){navigate({pathname,search},{replace:true});return}
    const from=window.location.href;
    navigate(-1);
    // An embedded player or PDF can add its own entry to the tab's history.
    setTimeout(()=>{if(dialog.current?.open&&location.href===from)navigate({pathname,search},{replace:true})},280);
  }
  useEffect(()=>{
    const el=dialog.current!,before=document.body.style.overflow;
    document.body.style.overflow='hidden';el.showModal();
    function keys(e:KeyboardEvent){
      if(dialog.current?.querySelector('dialog[open]'))return;
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close()}
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key==='j'||e.key==='k'||((e.ctrlKey||e.metaKey)&&e.key==='k'))e.stopPropagation();
    }
    window.addEventListener('keydown',keys,true);
    return ()=>{el.close();document.body.style.overflow=before;window.removeEventListener('keydown',keys,true)}
  },[]);
  useEffect(()=>{
    const controller=new AbortController();loadFail('');
    apiFetch('/api/reading?id='+encodeURIComponent(id),{signal:controller.signal}).then(async res=>{
      const body=await res.json();
      if(!res.ok||!body.blocks?.length)throw Error(body.error||'材料暂时不可读。');
      if(!controller.signal.aborted)setDoc(body);
    }).catch(e=>{if(!controller.signal.aborted)loadFail(e.message||'加载失败')});
    return ()=>controller.abort()
  },[attempt,id]);
  return <dialog className="study-room" ref={dialog} aria-label="站内阅读与 AI 助学" onCancel={e=>{e.preventDefault();close()}}>
    <header className="room-bar">
      <button onClick={close} className="back-reader" aria-label="返回原页"><ArrowLeft size={18}/>返回</button>
      <span>{doc?.title||'识见阅读'}</span><b><BookOpen size={16}/>识见 · 阅读室</b>
    </header>
    {doc?<Workspace id={id} doc={doc}/>:<div className="room-loading" role="status">{loadError?<>{loadError}<button className="btn" onClick={()=>retry(n=>n+1)}>重新加载</button></>:<><LoaderCircle size={22} className="spin"/>正在整理站内正文…</>}</div>}
  </dialog>
}
function Workspace({id,doc}:{id:string;doc:Material}){
  const [mobile,setMobile]=useState(false);
  const [frame,setFrame]=useState(false);
  const [pdf,setPdf]=useState(false);
  const [mode,changeMode]=useState<'original'|'both'|'zh'>('original');
  const [translations,translated]=useState<Record<number,string>>({});
  const [issues,markIssue]=useState<Record<number,boolean>>({});
  const [visible,observe]=useState<number[]>([]);
  const active=useRef(new Set<number>());
  const canTranslate=[doc.title,...doc.blocks.filter(b=>b.style!=='code').map(b=>b.text)].some(text=>/[A-Za-z]{3}/.test(text)&&!/[一-龥]{3}/.test(text));
  const translate=(i:number)=>{
    if(active.current.has(i)||translations[i])return;
    active.current.add(i);
    apiFetch('/api/reading/translate?id='+encodeURIComponent(id),{method:'POST',headers:{'Content-Type':'application/json','X-Radar-Study':'1'},body:JSON.stringify({index:i})}).then(async r=>{
      const v=await r.json();
      if(!r.ok||!v.text)throw Error();
      translated(prev=>({...prev,[i]:v.text}));
    }).catch(()=>markIssue(prev=>({...prev,[i]:true}))).finally(()=>active.current.delete(i));
  };

  const [focus,focusOn]=useState(0);
  const [quote,setQuote]=useState('');
  const [prompt,setPrompt]=useState('');
  const [turns,setTurns]=useState<Turn[]>(()=>room.get(id)||[]);
  const [waiting,pending]=useState(false);
  const [problem,setProblem]=useState('');
  const [seek,setSeek]=useState<number|null>(null);
  const [goal,setGoal]=useState('');
  const controller=useRef<AbortController|null>(null);
  const input=useRef<HTMLTextAreaElement>(null);
  const main=useRef<HTMLDivElement>(null);
  const chat=useRef<HTMLDivElement>(null);
  const player=useRef<HTMLDivElement>(null);
  const media=doc.video?parsePlayableVideo('https://youtu.be/'+doc.video):doc.bili?parsePlayableVideo('https://bilibili.com/video/'+doc.bili):null;
  const video=!!(media||doc.direct);
  useEffect(()=>()=>controller.current?.abort(),[]);
  useEffect(()=>{
    if(mode==='original'||pdf||!main.current)return;
    const onscreen=new Set<number>();
    const observer=new IntersectionObserver(entries=>{
      for(const el of entries){
        const i=Number(el.target.getAttribute('data-no'));
        if(el.isIntersecting)onscreen.add(i);else onscreen.delete(i);
      }
      observe([...onscreen].sort((a,b)=>a-b));
    },{root:main.current,rootMargin:'0px 0px 100px'});
    main.current.querySelectorAll('[data-no]').forEach(el=>observer.observe(el));
    return ()=>observer.disconnect();
  },[mode,pdf]);
  useEffect(()=>{
    if(mode==='original'||pdf)return;
    const queue=[...new Set([...( /[a-z]{3}/i.test(doc.title)&&!/[一-龥]/.test(doc.title)?[-1]:[]),...visible])];
    for(const i of queue){
      if(active.current.size>=2)break;
      if(!translations[i]&&!issues[i])translate(i);
    }
  },[mode,visible,pdf,translations,issues]);

  useEffect(()=>{if(chat.current)chat.current.scrollTop=chat.current.scrollHeight},[turns,waiting,mobile,problem]);
  function selectBlock(i:number){
    setMobile(false);setPdf(false);focusOn(i);
    requestAnimationFrame(()=>main.current?.querySelector('[data-no="'+i+'"]')?.scrollIntoView({block:'center'}));
  }
  function capture(){
    const s=window.getSelection();
    if(!s||s.isCollapsed||!main.current?.contains(s.anchorNode)||!main.current?.contains(s.focusNode))return;
    const text=s.toString().trim();
    if(text.length>1){
      const el=(s.anchorNode instanceof Element?s.anchorNode:s.anchorNode?.parentElement)?.closest('[data-no]');
      if(el)focusOn(Number(el.getAttribute('data-no')));
      setQuote(text.slice(0,1600));
    }
  }
  function askSelection(){
    capture();setMobile(true);
    requestAnimationFrame(()=>input.current?.focus());
  }
  async function send(question=prompt){
    if(!question.trim()||waiting)return;
    if(import.meta.env.MODE==='pages'&&!modelConfig.endpoint&&!(window as any).LanguageModel){setProblem('请点右上角「连接模型」配置自己的接口。');setMobile(true);return}
    setProblem('');pending(true);setMobile(true);
    const request=new AbortController();controller.current=request;
    try {
      const res=await apiFetch('/api/reading/ask?id='+encodeURIComponent(id),{
        method:'POST',signal:request.signal,headers:{'Content-Type':'application/json','X-Radar-Study':'1'},
        body:JSON.stringify({focus,quote,question:question.trim(),history:turns.slice(-4).map(t=>({question:t.question,answer:t.answer.slice(0,2300)}))})
      });
      const data=await res.json().catch(()=>({}));
      if(!res.ok||!data.answer)throw Error(data.error||'助教暂时无法回答，请稍后再试。');
      const next=[...turns,{...data,question:question.trim(),quote}].slice(-25);
      if(room.size>35)room.delete(room.keys().next().value!);
      room.set(id,next);setTurns(next);setPrompt('');setQuote('');setGoal('');
    }catch(e){if(!request.signal.aborted){setProblem(e instanceof Error?e.message:'请求失败');setPrompt(question)}}
    finally{pending(false)}
  }
  const starters=[
    ['通俗讲解','我是初学者，请用一个具体例子讲清核心概念，然后告诉我需要的前置知识。'],
    ['梳理重点','按问题、方法、证据和局限整理重点，引用原文段号。'],
    ['结合工作','我想把这份材料用到实际工作中。先问我具体场景，再和我一起设计可验证的小实验。'],
    ['考考我','请围绕材料出一道能检查理解的题，等我回答后再点评并追问。']
  ];
  const caption=(b:Block,i:number)=>b.page?'第 '+b.page+' 页':b.at!=null?time(b.at):'第 '+(i+1)+' 段';
  return <>
    <div className="room-tabs"><button aria-pressed={!mobile} onClick={()=>setMobile(false)}><BookOpen size={16}/>{video?'视频与文稿':'阅读'}</button><button aria-pressed={mobile} onClick={()=>setMobile(true)}><Sparkles size={16}/>AI 助学{waiting?' · 思考中':quote?' · 已选文':''}</button></div>
    <div className={'room-columns '+(mobile?'on-chat':'on-reading')}>
      <div className="doc-scroll" ref={main} onMouseUp={capture} onTouchEnd={capture} onKeyUp={capture}>
        <div className="reader-modes">
          <select value={focus} aria-label="跳至段落" onChange={e=>selectBlock(+e.target.value)}>
            {doc.blocks.map((b,i)=><option key={i} value={i}>{caption(b,i)}　{b.text.slice(0,28)}</option>)}
          </select>
          {canTranslate&&(mode==='original'||pdf?<button title="翻译会把可见英文段落发送给翻译服务" className="zh-toggle" onClick={()=>{setPdf(false);changeMode('both')}}><Languages size={14}/>译成中文</button>:
            <select aria-label="译文显示" className="zh-mode" value={mode} onChange={e=>changeMode(e.target.value as typeof mode)}>
              <option value="both">双语对照</option><option value="zh">只看中文</option><option value="original">原文</option>
            </select>)}
          {doc.frame&&<button onClick={()=>setFrame(!frame)}>{frame?'关闭原页':'尝试嵌入原页'}</button>}
          {doc.paper&&<button onClick={()=>setPdf(!pdf)}>{pdf?'返回文字版':'原版 PDF'}</button>}
          <button onClick={askSelection}><Quote size={14}/>{quote?'问选文':'问助教'}</button>
        </div>
        <article className="doc-paper">
          <div className="doc-source">{doc.kind}　·　{doc.publisher}{doc.year?'　·　'+doc.year:''}</div>
          <h1>{mode!=='original'&&translations[-1]||doc.title}</h1>
          {mode==='both'&&translations[-1]&&translations[-1]!==doc.title&&<p className="doc-source">{doc.title}</p>}
          {doc.why&&<p className="doc-why">{doc.why}</p>}
          {video&&<div ref={player} className="doc-video">{media?<iframe key={seek??-1} title={doc.title} allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin" allow="fullscreen; encrypted-media; picture-in-picture; autoplay"
            src={media.embedUrl.replace('autoplay=1','autoplay='+(seek==null?'0':'1'))+(seek==null?'':'&start='+seek)}/>:<video controls playsInline src={doc.direct}/>}</div>}
          <div className="doc-scope">{doc.scope}{mode!=='original'&&!pdf?' · 机器翻译，随阅读逐段加载，代码保留原文':''}</div>
          {frame&&doc.frame&&<><p className="doc-source">来源可能限制嵌入。若空白，可关闭原页继续阅读导读。助教只读取下方站内文字。</p><iframe title="来源原页" sandbox="" referrerPolicy="no-referrer" className="doc-pdf" src={doc.frame}/></>}
          {pdf?<iframe className="doc-pdf" title="论文原版 PDF" src={(import.meta.env.MODE==='pages'?'https://arxiv.org/pdf/'+doc.paper:apiUrl('/api/reading/pdf?id='+encodeURIComponent(id)))+'#page='+(doc.blocks[focus].page||1)}/>:doc.blocks.map((b,i)=>
            <section data-no={i} key={i} className={'doc-paragraph '+(focus===i?'focused ':'')+(b.style||'')} onClick={()=>{focusOn(i)}}>
              <button aria-label={'定位'+caption(b,i)} onClick={()=>{focusOn(i);if(b.at!=null&&video){setSeek(b.at);player.current?.scrollIntoView({block:'center'})}}}>{b.at!=null?'▶ '+time(b.at):b.page?'P. '+b.page:i+1}</button>
              <div>
                {mode!=='original'&&translations[i]&&translations[i]!==b.text&&<p className="reader-zh">{translations[i]}</p>}
                {(mode!=='zh'||!translations[i]||translations[i]===b.text)&&<div className={mode==='both'&&translations[i]&&translations[i]!==b.text?'parallel-original':''}>{b.text}</div>}
                {mode!=='original'&&issues[i]&&<button className="retry-t" onClick={()=>markIssue(prev=>({...prev,[i]:false}))}>本段未译 · 点击重试</button>}
                {mode!=='original'&&visible.includes(i)&&!translations[i]&&!issues[i]&&<small className="translating">正在翻译…</small>}
              </div>
            </section>)}
        </article>
      </div>
      <aside className="tutor" aria-label="AI 学习助手">
        <header><h2><Sparkles size={19}/>AI 助学</h2>{import.meta.env.MODE==='pages'?<AssistantSettings/>:<span>Claude Opus 5</span>}
          {turns.length>0&&<button aria-label="新对话" disabled={waiting} onClick={()=>{setTurns([]);room.delete(id);setProblem('');setPrompt('');setQuote('')}}><RotateCcw size={15}/>新对话</button>}</header>
        <div className="chat-history" ref={chat} aria-live="polite">
          {!turns.length&&!waiting&&<div className="tutor-intro">
            <h3>你想从中学会什么？</h3>
            <p>说说你的基础和目标，或选中一段文字，让我陪你读。{video?'我只能读到下面标明的文字材料，无法直接看画面。':''}</p>
            <div className="ask-ideas">{starters.map(([label,text])=><button key={label} aria-pressed={label===goal} onClick={()=>{setPrompt(text);setGoal(label);input.current?.focus()}}>{label}</button>)}</div>
          </div>}
          {turns.map((t,i)=><div className="dialogue" key={i}>
            <div className="my-question">{t.quote&&<blockquote>{t.quote.slice(0,130)}</blockquote>}{t.question}</div>
            <div className="reply">{t.model&&<small>{t.model}</small>}{t.answer.split(/(\[\d+\]|\*\*[^*\n]+\*\*)/g).map((part,k)=>{
              const n=Number(part.slice(1,-1));
              return /^\[\d+\]$/.test(part)&&t.sections.includes(n)?<button key={k} className="ref-jump" title="回看依据" onClick={()=>selectBlock(n-1)}>{part}</button>:part.startsWith('**')?<strong key={k}>{part.slice(2,-2)}</strong>:part
            })}{t.truncated&&<small> 本次回答已达长度上限，可追问「继续」。</small>}</div>
          </div>)}
          {waiting&&<div className="pending-answer"><p>{prompt}</p><LoaderCircle className="spin" size={16}/>正在对照材料…</div>}
          {problem&&<div className="ask-error" role="alert">{problem}<button onClick={()=>void send()}>重新发送</button></div>}
        </div>
        <div className="tutor-input">
          <div className="ask-scope">{doc.scope} · {caption(doc.blocks[focus],focus)}</div>
          {quote&&<div className="ask-quote"><span>{quote.length===1600?'选文前 1600 字 · ':''}{quote}</span><button aria-label="移除选文" onClick={()=>setQuote('')}><X size={15}/></button></div>}
          <div className="ask-box"><textarea ref={input} rows={3} value={prompt} maxLength={2000} disabled={waiting} aria-label="向助教提问"
            placeholder={quote?'这段话为什么成立？':'例如，我做教育产品，怎样验证这个方法？'}
            onChange={e=>{setPrompt(e.target.value);setGoal('');setProblem('')}}
            onKeyDown={e=>{if(!e.nativeEvent.isComposing&&e.key==='Enter'&&!e.shiftKey){e.preventDefault();void send()}}}/>
            <div><span>{prompt.length>1800?prompt.length+' / 2000':'Enter 发送 · Shift + Enter 换行'}</span>
            {waiting?<button aria-label="停止生成" onClick={()=>controller.current?.abort()}><Square size={14}/></button>:<button aria-label="发送问题" disabled={!prompt.trim()} onClick={()=>void send()}><ArrowUp size={18}/></button>}</div>
          </div>
          <small>发送时提交问题、材料片段和近期对话。{import.meta.env.MODE==='pages'?'翻译由 MyMemory 提供。':'请对照原文核实。'}</small>
        </div>
      </aside>
    </div>
  </>
}
