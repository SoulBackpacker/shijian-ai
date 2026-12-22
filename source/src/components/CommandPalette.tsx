import {StudyLink} from '../components/StudyReader';
import {resources,includesTerm} from '../research/resources';
import {lessons,learnUrl} from '../research/lessons';
import { areas, subjectText } from '../research/catalog';
import { subjectUrl } from '../research/Subjects';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Search, X } from 'lucide-react';
import { formatShortDate } from '../api';
import type { Creator, CreatorUpdate } from '../types';
import { CreatorAvatar } from './CreatorAvatar';
import { PlatformBadge } from './PlatformBadge';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  creators: Creator[];
  updates: CreatorUpdate[];
  onSyncAll: () => void;
}

export function CommandPalette({ open, onClose, creators, updates, onSyncAll }: CommandPaletteProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = setTimeout(() => inputRef.current?.focus(), 10);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const matchedCreators = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? creators.filter((c) =>
          `${c.name} ${c.englishName} ${c.handle} ${c.primaryRole}`.toLowerCase().includes(q)
        )
      : creators.slice(0, 6);
    return list.slice(0, 6);
  }, [creators, query]);

  const matchedUpdates = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return updates.slice(0, 5);
    return updates
      .filter((u) =>
        `${subjectText(u)} ${u.title} ${u.translation?.titleZh || ""} ${u.analysis?.displayTitle || ""} ${u.userNote} ${u.analysis?.oneLiner || ''} ${(u.analysis?.keyEntities || []).join(' ')}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6);
  }, [updates, query]);

  if (!open) return null;
  const term=query.toLowerCase().trim();
  const materials=term?resources.filter(r=>includesTerm(r,term)).slice(0,4):[];
  const stations=term?lessons.filter(l=>(l.topic+l.concepts+l.title).toLowerCase().includes(term)).slice(0,3):[];
  const directions=term?areas.flatMap(a=>[a.name,...a.topics.map(([t])=>t)]).filter(t=>t.toLowerCase().includes(term)).slice(0,4):[];

  return (
    <div className="cmd-backdrop" role="dialog" aria-modal="true" aria-label="快捷检索面板" onClick={onClose}>
      <div className="cmd-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="cmd-dialog__head">
          <Search size={16} className="muted" aria-hidden="true" />
          <input
            aria-label="搜索标题、博主、关键词或批注"
            onKeyDown={e=>{
              if(e.nativeEvent.isComposing || !query.trim())return;
              if(e.key==='Enter' || e.key==='ArrowDown') {
                const first=e.currentTarget.closest('.cmd-dialog')?.querySelector<HTMLButtonElement>('.cmd-item');
                if(e.key==='Enter')first?.click();else first?.focus();
              }
            }}
            ref={inputRef}
            className="cmd-dialog__input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索知识点、资料、博主、动态或批注…"
          />
          <button type="button" className="btn btn--icon" onClick={onClose} aria-label="关闭搜索">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="cmd-dialog__list">
          {query.trim() && !stations.length && !materials.length && !directions.length && !matchedCreators.length && !matchedUpdates.length && <p className="empty-state">未找到匹配的内容</p>}
          {!query.trim() && <><div className="cmd-group-label">快捷动作</div>
          <button
            type="button"
            className="cmd-item"
            onClick={() => {
              onClose();
              onSyncAll();
            }}
          >
            <span className="nav-item__left">
              <RefreshCw size={14} aria-hidden="true" />
              <span>同步全部来源</span>
            </span>
            <span className="kbd">Sync</span>
          </button></>}

          {directions.length>0&&<><div className="cmd-group-label">专题研究</div>{directions.map(t=>
            <button key={t} className="cmd-item" onClick={()=>{
              const area=areas.find(a=>a.name===t);
              navigate(area?'/research/'+area.id:subjectUrl(t));onClose()
            }}>{t}</button>)}</>}
          {!!stations.length&&<><div className="cmd-group-label">学习地图</div>{stations.map(l=><button key={l.topic} className="cmd-item" onClick={()=>{navigate(learnUrl(l.topic));onClose()}}>{l.topic} · {l.title}</button>)}</>}
          {!!materials.length&&<><div className="cmd-group-label">精选资料</div>{materials.map(r=><StudyLink key={r.id} className="cmd-item" id={"lib:"+r.id} onOpen={onClose}>{r.title} · 站内阅读</StudyLink>)}</>}
          {matchedCreators.length > 0 && (
            <>
              <div className="cmd-group-label">博主</div>
              {matchedCreators.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  className="cmd-item"
                  onClick={() => {
                    navigate(`/creators/${c.slug}`);
                    onClose();
                  }}
                >
                  <span className="nav-item__left">
                    <CreatorAvatar creator={c} size="xs" />
                    <span>{c.name}</span>
                    <span className="muted">{c.handle}</span>
                  </span>
                  <PlatformBadge platform={c.platform} />
                </button>
              ))}
            </>
          )}

          {matchedUpdates.length > 0 && (
            <>
              <div className="cmd-group-label">动态</div>
              {matchedUpdates.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  className="cmd-item"
                  onClick={() => {
                    navigate(`/feed?id=${encodeURIComponent(u.id)}`);
                    onClose();
                  }}
                >
                  <span className="nav-item__text">{u.translation?.titleZh || u.analysis?.displayTitle || u.title}</span>
                  <span className="mono muted">{formatShortDate(u.publishedAt).slice(5)}</span>
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
