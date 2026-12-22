import { matches, subjects, subjectText } from '../research/catalog';
import { SubjectOptions } from '../research/Subjects';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ExternalLink, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import {
  addManualCreatorUpdate,
  deleteUpdate,
  fetchCreatorDetail,
  formatShortDate,
  patchUpdate,
  removeCreator,
  triggerSyncCreator,
  updateCreator,
} from '../api';
import { CreatorAvatar } from '../components/CreatorAvatar';
import { PlatformBadge } from '../components/PlatformBadge';
import { PostDrawer } from '../components/PostDetailView';
import { UpdateRow } from '../components/UpdateRow';
import type { Creator, CreatorUpdate } from '../types';

interface CreatorDetailPageProps {
  onDataMutated: () => void;
  onPlayVideo: (update: CreatorUpdate) => void;
  onTranslate: (
    update: CreatorUpdate,
    opts?: { force?: boolean; includeTranscript?: boolean }
  ) => Promise<void>;
}

export function CreatorDetailPage({ onDataMutated, onPlayVideo, onTranslate }: CreatorDetailPageProps) {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const [creator, setCreator] = useState<Creator | null>(null);
  const [updates, setUpdates] = useState<CreatorUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [syncing, setSyncing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [showClipForm, setShowClipForm] = useState(false);
  const [clipUrl, setClipUrl] = useState('');
  const [clipTitle, setClipTitle] = useState('');
  const [clipExcerpt, setClipExcerpt] = useState('');
  const [clipCategory, setClipCategory] = useState('');
  const [clipSubmitting, setClipSubmitting] = useState(false);
  const [clipError, setClipError] = useState<string | null>(null);

  const [personalNotes, setPersonalNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [entityFilter, setEntityFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [inspectId, setInspectId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    setEntityFilter('');
    setCategoryFilter('all');
    setSearchQuery('');
    setConfirmDelete(false);
    try {
      const res = await fetchCreatorDetail(slug);
      setCreator(res.creator);
      setUpdates(res.updates);
      setPersonalNotes(res.creator.notes || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载博主主页失败');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSyncCreator() {
    if (!slug) return;
    setSyncing(true);
    setStatusMsg(null);
    try {
      const summary = await triggerSyncCreator(slug);
      const item = summary.results[0];
      setStatusMsg(item ? `${item.name}：${item.message}` : '同步完成');
      await load();
      onDataMutated();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : '同步失败');
    } finally {
      setSyncing(false);
    }
  }

  async function handleClipSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!slug) return;
    setClipSubmitting(true);
    setClipError(null);
    try {
      await addManualCreatorUpdate(slug, {
        url: clipUrl,
        title: clipTitle,
        excerpt: clipExcerpt,
        category: clipCategory || undefined,
      });
      setClipUrl('');
      setClipTitle('');
      setClipExcerpt('');
      setClipCategory('');
      setShowClipForm(false);
      setStatusMsg('已收录该条动态并生成结构化拆解');
      await load();
      onDataMutated();
    } catch (err) {
      setClipError(err instanceof Error ? err.message : '收录失败');
    } finally {
      setClipSubmitting(false);
    }
  }

  async function handleSaveCreatorNotes() {
    if (!slug) return;
    setSavingNotes(true);
    try {
      await updateCreator(slug, { notes: personalNotes });
      setStatusMsg('已保存专属观察笔记');
      await load();
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleToggleRead(u: CreatorUpdate) {
    const res = await patchUpdate(u.id, { isRead: !u.isRead });
    setUpdates((prev) => prev.map((x) => (x.id === u.id ? res.update : x)));
    onDataMutated();
  }

  async function handleToggleStar(u: CreatorUpdate) {
    const res = await patchUpdate(u.id, { isStarred: !u.isStarred });
    setUpdates((prev) => prev.map((x) => (x.id === u.id ? res.update : x)));
    onDataMutated();
  }

  async function handleSaveUpdateNote(u: CreatorUpdate, note: string) {
    const res = await patchUpdate(u.id, { userNote: note });
    setUpdates((prev) => prev.map((x) => (x.id === u.id ? res.update : x)));
  }

  async function handleDeleteUpdate(u: CreatorUpdate) {
    await deleteUpdate(u.id);
    setUpdates((prev) => prev.filter((x) => x.id !== u.id));
    onDataMutated();
  }

  async function handleDeleteCreator() {
    if (!slug) return;
    await removeCreator(slug);
    onDataMutated();
    navigate('/creators');
  }

  const filteredUpdates = useMemo(() => {
    const kw = searchQuery.trim().toLowerCase();
    return updates
      .filter((u) => (categoryFilter === 'all' ? true : matches(u,categoryFilter)))
      .filter((u) =>
        !entityFilter
          ? true
          : (u.analysis?.keyEntities || []).some(
              (e) => e.toLowerCase() === entityFilter.toLowerCase()
            )
      )
      .filter((u) => {
        if (!kw) return true;
        return `${subjectText(u)} ${u.translation?.titleZh||""} ${u.title} ${u.rawExcerpt} ${u.analysis?.oneLiner || ''} ${(u.analysis?.keyEntities || []).join(' ')}`
          .toLowerCase()
          .includes(kw);
      });
  }, [updates, categoryFilter, entityFilter, searchQuery]);

  if (loading && !creator) {
    return (
      <div className="panel">
        <div className="empty-state">加载博主深度档案中…</div>
      </div>
    );
  }

  if (error || !creator) {
    return (
      <div className="panel">
        <div className="empty-state">
          <p>{error || '未找到该博主档案'}</p>
          <Link className="btn btn--sm" to="/creators">
            返回博主名录
          </Link>
        </div>
      </div>
    );
  }

  const analytics = creator.analytics;
  const breakdown=Array.from(new Set(updates.flatMap(subjects))).map(category=>{
    const count=updates.filter(u=>subjects(u).includes(category)).length;
    return {category,count,ratio:Math.round(100*count/updates.length)};
  }).sort((a,b)=>b.count-a.count);

  return (
    <>
      {statusMsg && (
        <div className="toast-banner" role="status">
          <span>{statusMsg}</span>
        </div>
      )}

      <section className="profile-hero" aria-label="博主身份与核心判断">
        <div className="profile-hero__top">
          <div className="profile-hero__id">
            <CreatorAvatar creator={creator} size="lg" />
            <div style={{ minWidth: 0 }}>
              <h1 className="profile-hero__name">{creator.name}</h1>
              <div className="profile-hero__badges">
                <PlatformBadge platform={creator.platform} />
                <span className="chip chip--tier">{creator.tier}</span>
                <span className="chip">{creator.cadence}</span>
                <span className="muted" style={{ fontSize: 12 }}>
                  {creator.handle}
                </span>
              </div>
              <p className="profile-hero__role">{creator.primaryRole}</p>
            </div>
          </div>

          <div className="profile-hero__actions">
            <button
              type="button"
              className="btn btn--sm btn--primary"
              onClick={handleSyncCreator}
              disabled={syncing}
              aria-busy={syncing}
            >
              <RefreshCw size={13} aria-hidden="true" className={syncing ? 'spin' : undefined} />
              {syncing ? '同步中…' : '同步该博主'}
            </button>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => setShowClipForm((prev) => !prev)}
            >
              <Plus size={14} aria-hidden="true" />
              收录新动态
            </button>
            
          </div>
        </div>

        <p className="profile-hero__thesis">{creator.editorialThesis}</p>

        <div className="profile-metrics">
          <div className="metric-box">
            <span className="metric-box__val">{analytics?.totalUpdates ?? 0}</span>
            <span className="metric-box__lbl">已归档动态</span>
          </div>
          <div className="metric-box">
            <span className="metric-box__val">{analytics?.unreadCount ?? 0}</span>
            <span className="metric-box__lbl">未读条目</span>
          </div>
          <div className="metric-box">
            <span className="metric-box__val">
              {analytics?.observedAvgGapDays !== null && analytics?.observedAvgGapDays !== undefined
                ? `${analytics.observedAvgGapDays} 天`
                : creator.cadence}
            </span>
            <span className="metric-box__lbl">实测平均更新间隔</span>
          </div>
          <div className="metric-box">
            <span className="metric-box__val">
              {analytics?.latestUpdateAt ? formatShortDate(analytics.latestUpdateAt) : '待收录'}
            </span>
            <span className="metric-box__lbl">最近更新日期（{creator.syncSource.sourceLabel}）</span>
          </div>
        </div>
      </section>

      {showClipForm && (
        <section className="panel" style={{ marginBottom: 16 }} aria-label="手动收录新动态">
          <div className="panel__head">
            <h2 className="panel__title">收录一条新动态并自动拆解</h2>
            <span className="panel__sub">支持 X 推文、YouTube 或 Bilibili 链接</span>
          </div>
          <form className="panel__body" onSubmit={handleClipSubmit}>
            <div className="form-grid">
              <div className="field">
                <label className="field__label" htmlFor="clip-url">
                  原始链接（可选，YouTube / X 支持自动提取标题）
                </label>
                <input
                  id="clip-url"
                  type="url"
                  className="input"
                  value={clipUrl}
                  onChange={(e) => setClipUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>

              <div className="field">
                <label className="field__label" htmlFor="clip-cat">
                  议题分类（留空自动识别）
                </label>
                <select
                  id="clip-cat"
                  className="select"
                  value={clipCategory}
                  onChange={(e) => setClipCategory(e.target.value)}
                >
                  <option value="">自动识别分类</option>
                  <SubjectOptions manual/>
                </select>
              </div>

              <div className="field form-grid__full">
                <label className="field__label" htmlFor="clip-title">
                  动态标题
                </label>
                <input
                  id="clip-title"
                  className="input"
                  value={clipTitle}
                  onChange={(e) => setClipTitle(e.target.value)}
                  placeholder="例如：用 Claude Code 搭建多 Agent 工作流实测笔记"
                />
              </div>

              <div className="field form-grid__full">
                <label className="field__label" htmlFor="clip-excerpt">
                  内容要点或摘录
                </label>
                <textarea
                  id="clip-excerpt"
                  className="textarea"
                  value={clipExcerpt}
                  onChange={(e) => setClipExcerpt(e.target.value)}
                  placeholder="贴入笔记核心观点或视频提纲，系统将自动提取实体与观察建议…"
                />
              </div>
            </div>

            {clipError && (
              <div className="toast-banner toast-banner--error" style={{ marginTop: 10 }}>
                {clipError}
              </div>
            )}

            <div className="form-row-actions">
              <button
                type="submit"
                className="btn btn--sm btn--primary"
                disabled={clipSubmitting}
              >
                {clipSubmitting ? '分析并保存中…' : '入库并生成拆解'}
              </button>
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                onClick={() => setShowClipForm(false)}
              >
                取消
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="profile-analysis-grid">
        <section className="panel" aria-label="编辑部内容拆解">
          <div className="panel__head">
            <h2 className="panel__title">内容画像与追踪策略</h2>
            <span className="panel__sub">深度定性拆解</span>
          </div>
          <div className="panel__body">
            <div className="dossier-kv">
              <div className="kv-tile">
                <span className="kv-tile__k">表达与制作风格</span>
                <p className="kv-tile__v">{creator.signatureStyle}</p>
              </div>
              <div className="kv-tile">
                <span className="kv-tile__k">最适合哪类读者</span>
                <p className="kv-tile__v">{creator.bestFor}</p>
              </div>
            </div>

            <div className="field" style={{ marginBottom: 14 }}>
              <span className="field__label">长期追踪的 3 个关键信号</span>
              <ol className="watch-points">
                {creator.watchPoints.map((pt) => (
                  <li key={pt}>{pt}</li>
                ))}
              </ol>
            </div>

            {creator.representativeWorks.length > 0 && (
              <div className="field" style={{ marginBottom: 14 }}>
                <span className="field__label">代表作品与系列</span>
                <div className="feed-row__tags">
                  {creator.representativeWorks.map((w) => (
                    <span key={w} className="chip">
                      {w}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="field">
              <label className="field__label" htmlFor="creator-notes">
                我的专属研究笔记
              </label>
              <textarea
                id="creator-notes"
                className="textarea"
                value={personalNotes}
                onChange={(e) => setPersonalNotes(e.target.value)}
                placeholder="记录从这位博主身上提炼出的可复用方法论、选题角度或工具心得…"
              />
              <div className="form-row-actions">
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={handleSaveCreatorNotes}
                  disabled={savingNotes}
                >
                  {savingNotes ? '保存中…' : '保存专属笔记'}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="panel" aria-label="主题支柱与实测分布">
          <div className="panel__head">
            <h2 className="panel__title">主题结构与实测数据</h2>
            <span className="panel__sub">定量分布</span>
          </div>
          <div className="panel__body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <div className="field__label" style={{ marginBottom: 8 }}>
                编辑部内容支柱占比
              </div>
              <ul className="topic-list">
                {creator.contentPillars.map((pillar) => (
                  <li key={pillar.topic} className="topic-item">
                    <div className="topic-item__top">
                      <span className="topic-item__name">{pillar.topic}</span>
                      <span className="mono muted" style={{ fontSize: 11.5 }}>
                        {pillar.share}%
                      </span>
                    </div>
                    <div className="topic-item__track">
                      <div className="topic-item__fill" style={{ width: `${pillar.share}%` }} />
                    </div>
                    <span className="muted" style={{ fontSize: 11.5 }}>
                      {pillar.note}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {analytics && breakdown.length > 0 && (
              <div>
                <div className="field__label" style={{ marginBottom: 8 }}>
                  议题覆盖率（同一条可归入多个议题）
                </div>
                <ul className="topic-list">
                  {breakdown.map((item) => (
                    <li key={item.category} className="topic-item">
                      <div className="topic-item__top">
                        <button
                          type="button"
                          className="topic-item__name"
                          style={{ border: 0, padding: 0, background: 'transparent', cursor: 'pointer' }}
                          onClick={() =>
                            setCategoryFilter((prev) => (prev === item.category ? 'all' : item.category))
                          }
                        >
                          {item.category}
                        </button>
                        <span className="mono muted" style={{ fontSize: 11.5 }}>
                          {item.count} 条 ({item.ratio}%)
                        </span>
                      </div>
                      <div className="topic-item__track">
                        <div
                          className="topic-item__fill topic-item__fill--muted"
                          style={{ width: `${item.ratio}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {analytics && analytics.topEntities.length > 0 && (
              <div>
                <div className="field__label" style={{ marginBottom: 8 }}>
                  高频提及模型与工具（点击过滤动态）
                </div>
                <div className="feed-row__tags">
                  {analytics.topEntities.map((item) => {
                    const active = entityFilter.toLowerCase() === item.entity.toLowerCase();
                    return (
                      <button
                        key={item.entity}
                        type="button"
                        className={`chip chip--clickable${active ? ' is-selected' : ''}`}
                        onClick={() => setEntityFilter(active ? '' : item.entity)}
                      >
                        <span>{item.entity}</span>
                        <span className="mono muted">{item.count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="panel" aria-label="博主专属更新时间线">
        <div className="panel__head">
          <div>
            <h2 className="panel__title">最新动态</h2>
            <span className="panel__sub">
              显示 {filteredUpdates.length} / {updates.length} 条
              {entityFilter ? ` · 已按「${entityFilter}」筛选` : ''}
            </span>
          </div>

          <div className="topbar__right">
            {(entityFilter || categoryFilter !== 'all' || searchQuery) && (
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                onClick={() => {
                  setEntityFilter('');
                  setCategoryFilter('all');
                  setSearchQuery('');
                }}
              >
                清除过滤
              </button>
            )}
            <select
              className="select"
              style={{ width: 136, height: 30 }}
              aria-label="按议题筛选"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">全部议题</option>
              <SubjectOptions/>
            </select>
            <div className="search-wrap" style={{ minWidth: 180 }}>
              <Search size={13} className="search-wrap__icon" aria-hidden="true" />
              <input
                type="search"
                className="input"
                style={{ height: 30 }}
                aria-label="检索该博主归档"
                placeholder="检索该博主内容…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        {filteredUpdates.length === 0 ? (
          <div className="empty-state">
            <p>
              {updates.length === 0
                ? '该博主暂无自动拉取的公开记录，可点击上方「收录新动态」快速录入推文或视频链接。'
                : '当前过滤条件下没有匹配的动态。'}
            </p>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => setShowClipForm(true)}
            >
              立即收录一条动态
            </button>
          </div>
        ) : (
          <ul className="feed-rows">
            {filteredUpdates.map((item) => (
              <UpdateRow
                key={item.id}
                update={item}
                creator={creator}
                showCreatorLink={false}
                onInspect={(u) => setInspectId(u.id)}
                onPlay={onPlayVideo}
                onTranslate={async (u, opts) => {
                  await onTranslate(u, opts);
                  await load();
                }}
                onToggleRead={handleToggleRead}
                onToggleStar={handleToggleStar}
                onSaveNote={handleSaveUpdateNote}
                onDelete={handleDeleteUpdate}
              />
            ))}
          </ul>
        )}
      </section>

      <div
        className="panel"
        style={{ marginTop: 16, padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}
      >
        <span className="muted" style={{ fontSize: 12.5 }}>
          从关注列表移除该博主及其本地归档动态
        </span>
        {!confirmDelete ? (
          <button
            type="button"
            className="btn btn--sm btn--danger"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 size={13} aria-hidden="true" />
            移除博主
          </button>
        ) : (
          <div className="topbar__right">
            <button type="button" className="btn btn--sm btn--danger" onClick={handleDeleteCreator}>
              确认永久移除
            </button>
            <button
              type="button"
              className="btn btn--sm btn--ghost"
              onClick={() => setConfirmDelete(false)}
            >
              取消
            </button>
          </div>
        )}
      </div>

      <PostDrawer
        update={inspectId ? updates.find((u) => u.id === inspectId) || null : null}
        creator={creator}
        onClose={() => setInspectId(null)}
        onPlayVideo={onPlayVideo}
        onTranslate={async (u, opts) => {
          await onTranslate(u, opts);
          await load();
        }}
        onToggleRead={handleToggleRead}
        onToggleStar={handleToggleStar}
        onSaveNote={handleSaveUpdateNote}
        onDeleteUpdate={async (u) => {
          await handleDeleteUpdate(u);
          setInspectId(null);
        }}
        onSelectEntity={(ent) => {
          setEntityFilter(ent);
          setInspectId(null);
        }}
      />
    </>
  );
}
