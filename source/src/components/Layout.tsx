import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Map, Library, Bookmark, BookOpen, Newspaper, RefreshCw, Search, Settings2, Users, X } from 'lucide-react';
import { CommandPalette } from './CommandPalette';
import type { CreatorUpdate, OverviewResponse } from '../types';

interface LayoutProps {
  children: ReactNode;
  overview: OverviewResponse | null;
  allUpdates: CreatorUpdate[];
  syncing: boolean;
  onSyncAll: () => void;
  syncMessage: string | null;
  syncError: string | null;
}

export function Layout({children,overview,allUpdates,syncing,onSyncAll,syncMessage,syncError}: LayoutProps) {
  const {pathname,search} = useLocation();
  const [open,setOpen] = useState(false);
  const [dismissed,setDismissed] = useState(false);
  const saved = new URLSearchParams(search).has('starred') || new URLSearchParams(search).has('notes');
  const reader = pathname === '/feed';
  const links = [
    {url:'/',label:'每日简报',icon:Newspaper,active:pathname==='/'},
    {url:'/learn',label:'学习地图',icon:Map,active:pathname==='/learn'},
    {url:'/research',label:'专题研究',icon:Library,active:pathname.startsWith('/research')},
    {url:'/feed',label:'全部动态',icon:BookOpen,active:reader&&!saved},
    {url:'/feed?starred=1',label:'收藏与批注',icon:Bookmark,active:reader&&saved},
    {url:'/creators',label:'博主',icon:Users,active:pathname.startsWith('/creators')},
  ];
  useEffect(()=>{
    function key(e:KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase()==='k') {
        e.preventDefault(); setOpen(v=>!v);
      }
    }
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  },[]);
  useEffect(()=>{window.scrollTo(0,0)},[pathname]);
  useEffect(()=>{
    setDismissed(false);
    const timer = window.setTimeout(()=>setDismissed(true),6500);
    return ()=>window.clearTimeout(timer);
  },[syncMessage,syncError,syncing]);
  return <>
    <a className="skip-link" href="#main" onClick={e=>{e.preventDefault();document.getElementById("main")?.focus()}}>跳至主内容</a>
    <header className="mast">
      <div className="edition-width mast-inner">
        <Link to="/" className="wordmark">
          <svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true">
            {Array.from({length:12},(_,i)=><path key={i} d="M18 1V13" transform={`rotate(${30*i} 18 18)`} stroke="currentColor" strokeWidth="4.4"/>)}
          </svg>
          识见 <span>Radar</span>
        </Link>
        <nav className="mast-nav" aria-label="主导航">{links.map(({url,label,icon:Icon,active})=>
          <Link key={url} to={url} aria-current={active?'page':undefined}><Icon size={19}/>{label}</Link>
        )}</nav>
        <div className="mast-tools">
          <button className="omnisearch" onClick={()=>setOpen(true)} aria-label="全站搜索"><Search size={17}/><span>搜主题、资料或博主</span><kbd>⌘ K</kbd></button>
          <button className="tool" title="同步更新" aria-label="同步更新" disabled={syncing} onClick={onSyncAll}><RefreshCw className={syncing?'spin':''} size={18}/></button>
          <Link className="tool" aria-label="同步与管理" title="同步与管理" to="/manage"><Settings2 size={19}/></Link>
        </div>
      </div>
    </header>
    {!dismissed && (syncMessage || syncError) && <div role="status" className="edition-toast">{syncError||syncMessage}<button className="tool" onClick={()=>setDismissed(true)} aria-label="关闭提示"><X size={16}/></button></div>}
    <main tabIndex={-1} id="main" className={reader?'reading-room':'edition-width paper'}>
      {pathname==='/creators' && <div className="page-heading"><h1>博主名录</h1><Link to="/manage" className="btn btn--primary">添加博主</Link></div>}
      {pathname==='/manage' && <div className="page-heading"><h1>同步与管理</h1></div>}
      {children}
    </main>
    <CommandPalette open={open} onClose={()=>setOpen(false)} creators={overview?.creators||[]} updates={allUpdates} onSyncAll={onSyncAll}/>
  </>;
}
