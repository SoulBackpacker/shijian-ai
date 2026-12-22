import { matches, subjectText } from '../research/catalog';
import { SubjectOptions } from '../research/Subjects';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Bookmark, NotebookPen } from 'lucide-react';
import { formatShortDate } from '../api';
import { PostDetailView, PostDrawer } from '../components/PostDetailView';
import { UpdateRow } from '../components/UpdateRow';
import type { Creator, CreatorUpdate, OverviewResponse, Platform } from '../types';

interface FeedPageProps {
  data: OverviewResponse | null;
  allUpdates: CreatorUpdate[];
  loading: boolean;
  onPlayVideo: (update: CreatorUpdate) => void;
  onTranslate: (
    update: CreatorUpdate,
    opts?: { force?: boolean; includeTranscript?: boolean }
  ) => Promise<void>;
  onToggleRead: (update: CreatorUpdate) => void;
  onToggleStar: (update: CreatorUpdate) => void;
  onSaveNote: (update: CreatorUpdate, note: string) => Promise<void>;
  onDeleteUpdate: (update: CreatorUpdate) => void;
}

const NARROW_READER = '(max-width: 960px)';

export function FeedPage({
  data,
  allUpdates,
  loading,
  onPlayVideo,
  onTranslate,
  onToggleRead,
  onToggleStar,
  onSaveNote,
  onDeleteUpdate,
}: FeedPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const platform = (searchParams.get('platform') || 'all') as 'all' | Platform;
  const category = searchParams.get('category') || 'all';
  const unreadOnly = searchParams.get('unread') === '1';
  const starredOnly = searchParams.get('starred') === '1';
  const notesOnly = searchParams.get('notes') === '1';
  const shelf = starredOnly || notesOnly;
  const scroll = useRef<HTMLDivElement>(null);
  const q = searchParams.get('q') || '';
  const initialId = searchParams.get('id');

  const [selectedId, setSelectedId] = useState<string | null>(initialId);

  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW_READER).matches);
  const [drawerOpen, setDrawerOpen] = useState(!!initialId);
  useEffect(() => {
    const media = window.matchMedia(NARROW_READER);
    const resize = () => { setNarrow(media.matches); setDrawerOpen(false); };
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);
  useEffect(() => {
    setSelectedId(initialId);
    setDrawerOpen(!!initialId);
  }, [initialId, shelf, notesOnly]);

  const creatorMap = useMemo(() => {
    const map = new Map<string, Creator>();
    for (const c of data?.creators || []) map.set(c.slug, c);
    return map;
  }, [data]);

  function updateParam(key: string, val: string) {
    const next = new URLSearchParams(searchParams);
    next.delete('id');
    setSelectedId(null);
    setDrawerOpen(false);
    if (!val || val === 'all' || val === '0') next.delete(key);
    else next.set(key, val);
    setSearchParams(next, { replace: true });
  }

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return allUpdates
      .filter((u) => (platform === 'all' ? true : u.platform === platform))
      .filter((u) => (category === 'all' ? true : matches(u,category)))
      .filter((u) => (unreadOnly ? !u.isRead : true))
      .filter((u) => !notesOnly || u.userNote?.trim())
      .filter((u) => (starredOnly ? u.isStarred : true))
      .filter((u) => {
        if (!kw) return true;
        const creatorName = creatorMap.get(u.creatorSlug)?.name || '';
        return `${subjectText(u)} ${u.userNote} ${u.title} ${u.analysis?.displayTitle || ''} ${u.translation?.titleZh || ''} ${u.rawExcerpt} ${u.analysis?.oneLiner || ''} ${creatorName} ${(u.analysis?.keyEntities || []).join(' ')}`
          .toLowerCase()
          .includes(kw);
      });
  }, [allUpdates, platform, category, unreadOnly, starredOnly, notesOnly, q, creatorMap]);

  const activeUpdate = useMemo(() => {
    if (filtered.length === 0) return null;
    return filtered.find((u) => u.id === selectedId) || filtered[0];
  }, [filtered, selectedId]);

  useEffect(() => {
    scroll.current?.scrollTo(0,0);
    if(initialId && !narrow) scroll.current?.querySelector('.is-selected')?.scrollIntoView({block:'center'});
  }, [initialId, narrow, platform, category, unreadOnly, starredOnly, notesOnly, q, loading]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, CreatorUpdate[]>();
    for (const item of filtered) {
      const day = formatShortDate(item.publishedAt);
      const bucket = groups.get(day) || [];
      bucket.push(item);
      groups.set(day, bucket);
    }
    return Array.from(groups.entries());
  }, [filtered]);

  const activeCreator = activeUpdate ? creatorMap.get(activeUpdate.creatorSlug) : undefined;

  const detailProps = {
    creator: activeCreator, onPlayVideo, onTranslate, onToggleRead, onToggleStar,
    onSaveNote, onDeleteUpdate: (u:CreatorUpdate) => {
      if (window.confirm('确认删除这条动态及其批注？')) onDeleteUpdate(u);
    },
    onSelectEntity: (ent: string) => { updateParam('q', ent); setDrawerOpen(false); },
  };

  return (
    <div className="reader-shell">
      <section className="reader-list-col" aria-label="每日更新列表">
        {shelf && <nav className="shelf" aria-label="我的资料">
          <button aria-pressed={starredOnly} onClick={()=>setSearchParams({starred:'1'})}><Bookmark size={17}/>我的收藏 {allUpdates.filter(u=>u.isStarred).length}</button>
          <button aria-pressed={notesOnly} onClick={()=>setSearchParams({notes:'1'})}><NotebookPen size={17}/>我的批注 {allUpdates.filter(u=>u.userNote?.trim()).length}</button>
        </nav>}
        <div className="reader-filters">
          <div className="seg-pills" role="tablist" aria-label="平台筛选">
            {[
              { key: 'all', label: '全部' },
              { key: 'youtube', label: 'YouTube' },
              { key: 'x', label: 'X' },
              { key: 'substack', label: 'Substack' },
              { key: 'github', label: 'GitHub' },
            ].map((p) => (
              <button
                key={p.key}
                type="button"
                role="tab"
                aria-selected={platform === p.key}
                className={`seg-pill${platform === p.key ? ' is-active' : ''}`}
                onClick={() => updateParam('platform', p.key)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <select
            className="select"
            style={{ width: 132, height: 30 }}
            aria-label="议题分类"
            value={category}
            onChange={(e) => updateParam('category', e.target.value)}
          >
            <option value="all">全部议题</option>
            <SubjectOptions/>
          </select>

          <button
            type="button"
            className={`btn btn--sm${unreadOnly ? ' btn--accent' : ''}`}
            onClick={() => updateParam('unread', unreadOnly ? '0' : '1')}
          >
            未读
          </button>
          <div className="search-wrap" style={{ flex: 1, minWidth: 160 }}>
            <Search size={13} className="search-wrap__icon" aria-hidden="true" />
            <input
              type="search"
              className="input"
              style={{ height: 30 }}
              aria-label="筛选更新流"
              placeholder={notesOnly?"搜索批注或标题":"搜索标题、模型或博主"}
              value={q}
              onChange={(e) => updateParam('q', e.target.value)}
            />
          </div>
        </div>

        <div className="reader-scroll" ref={scroll}>
          {loading && allUpdates.length === 0 ? (
            <div className="empty-state">加载更新流中…</div>
          ) : groupedByDate.length === 0 ? (
            <div className="empty-state">
              <p>{shelf && !q && !unreadOnly && category==='all' && platform==='all'
                ? (notesOnly?'保存过批注的动态会出现在这里。':'点击动态旁的书签，即可在这里找到它。')
                : '当前筛选下暂无动态。'}</p>
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => setSearchParams({}, { replace: true })}
              >
                {shelf?"浏览全部动态":"清空筛选"}
              </button>
            </div>
          ) : (
            groupedByDate.map(([dateLabel, items]) => (
              <div key={dateLabel}>
                <div className="date-divider">
                  <span className="mono">{dateLabel}</span>
                  <span className="mono">{items.length} 条</span>
                </div>
                <ul className="feed-rows">
                  {items.map((item) => (
                    <UpdateRow
                      key={item.id}
                      update={item}
                      creator={creatorMap.get(item.creatorSlug)}
                      compact
                      showThumb={false}
                      selected={!narrow && activeUpdate?.id === item.id}
                      onSelect={(u) => {
                        setSelectedId(u.id);
                        setDrawerOpen(narrow);
                        if(!u.isRead && !unreadOnly) onToggleRead(u);
                      }}
                      onToggleRead={onToggleRead}
                      onToggleStar={onToggleStar}
                      onSaveNote={onSaveNote}
                    />
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      </section>

      {narrow ? (
        <PostDrawer {...detailProps} update={drawerOpen && activeUpdate?.id === selectedId ? activeUpdate : null}
          onClose={() => setDrawerOpen(false)} />
      ) : (
        <aside className="reader-detail-col" aria-label="内容阅读区" key={activeUpdate?.id}>
          {activeUpdate ? <PostDetailView {...detailProps} update={activeUpdate} /> :
            <div className="empty-state">选择一条动态阅读。</div>}
        </aside>
      )}
    </div>
  );
}
