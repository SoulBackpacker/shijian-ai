import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, ExternalLink, LayoutGrid, List, Search } from 'lucide-react';
import { formatShortDate } from '../api';
import { CreatorAvatar } from '../components/CreatorAvatar';
import { PlatformBadge } from '../components/PlatformBadge';
import type { Creator, Platform } from '../types';

interface CreatorsPageProps {
  creators: Creator[];
  loading: boolean;
}

export function CreatorsPage({ creators, loading }: CreatorsPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const platform = (searchParams.get('platform') || 'all') as 'all' | Platform;
  const tier = searchParams.get('tier') || 'all';
  const q = searchParams.get('q') || '';

  function updateParam(key: string, val: string) {
    const next = new URLSearchParams(searchParams);
    if (!val || val === 'all') next.delete(key);
    else next.set(key, val);
    setSearchParams(next, { replace: true });
  }

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return creators
      .filter((c) => (platform === 'all' ? true : c.platform === platform))
      .filter((c) => (tier === 'all' ? true : c.tier === tier))
      .filter((c) => {
        if (!kw) return true;
        return `${c.name} ${c.englishName} ${c.handle} ${c.primaryRole} ${c.editorialThesis} ${c.signatureStyle}`
          .toLowerCase()
          .includes(kw);
      });
  }, [creators, platform, tier, q]);

  const counts = useMemo(
    () => ({
      all: creators.length,
      youtube: creators.filter((c) => c.platform === 'youtube').length,
      x: creators.filter((c) => c.platform === 'x').length,
      substack: creators.filter((c) => c.platform === 'substack').length,
      github: creators.filter((c) => c.platform === 'github').length,
    }),
    [creators]
  );

  return (
    <>
      <div className="filter-bar">
        <div className="seg-pills" role="tablist" aria-label="按平台筛选博主">
          {(
            [
              { key: 'all', label: '全部来源', count: counts.all },
              { key: 'youtube', label: 'YouTube', count: counts.youtube },
              { key: 'x', label: 'X', count: counts.x },
              { key: 'substack', label: 'Substack', count: counts.substack },
              { key: 'github', label: 'GitHub', count: counts.github },
            ] as const
          ).map((p) => (
            <button
              key={p.key}
              type="button"
              role="tab"
              aria-selected={platform === p.key}
              className={`seg-pill${platform === p.key ? ' is-active' : ''}`}
              onClick={() => updateParam('platform', p.key)}
            >
              <span>{p.label}</span>
              <span className="seg-pill__num">{p.count}</span>
            </button>
          ))}
        </div>

        <div className="topbar__right">
          <select
            className="select"
            style={{ width: 132 }}
            aria-label="按关注层级筛选"
            value={tier}
            onChange={(e) => updateParam('tier', e.target.value)}
          >
            <option value="all">全部层级</option>
            <option value="核心必读">核心必读</option>
            <option value="一线实操">一线实操</option>
            <option value="前沿观察">前沿观察</option>
          </select>

          <div className="search-wrap">
            <Search size={14} className="search-wrap__icon" aria-hidden="true" />
            <input
              type="search"
              className="input"
              aria-label="搜索博主"
              placeholder="搜博主姓名或方向…"
              value={q}
              onChange={(e) => updateParam('q', e.target.value)}
            />
          </div>

          <div className="seg-pills" aria-label="视图切换">
            <button
              type="button"
              className={`seg-pill${viewMode === 'cards' ? ' is-active' : ''}`}
              onClick={() => setViewMode('cards')}
              aria-label="卡片视图"
              title="卡片视图"
            >
              <LayoutGrid size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`seg-pill${viewMode === 'table' ? ' is-active' : ''}`}
              onClick={() => setViewMode('table')}
              aria-label="紧凑表格视图"
              title="紧凑表格视图"
            >
              <List size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {loading && creators.length === 0 ? (
        <div className="panel">
          <div className="empty-state">加载博主名录中…</div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="panel">
          <div className="empty-state">
            <p>没有匹配的博主档案。</p>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => setSearchParams({}, { replace: true })}
            >
              清空筛选
            </button>
          </div>
        </div>
      ) : viewMode === 'cards' ? (
        <section className="creator-cards" aria-label="博主卡片名录">
          {filtered.map((c) => (
            <article key={c.slug} className="creator-card">
              <div className="creator-card__top">
                <Link className="creator-card__id" to={`/creators/${c.slug}`}>
                  <CreatorAvatar creator={c} size="md" />
                  <div style={{ minWidth: 0 }}>
                    <span className="creator-card__name">{c.name}</span>
                    <span className="creator-card__handle">{c.handle}</span>
                  </div>
                </Link>
                <PlatformBadge platform={c.platform} />
              </div>

              <p className="creator-card__role">{c.primaryRole}</p>

              <div className="feed-row__tags">
                <span className="chip chip--tier">{c.tier}</span>
                <span className="chip">{c.cadence}</span>
                {c.contentPillars.slice(0, 2).map((p) => (
                  <span key={p.topic} className="chip">
                    {p.topic}
                  </span>
                ))}
              </div>

              <div className="creator-card__latest">
                <div className="topic-item__top">
                  <span className="muted">最新动态</span>
                  <span className="mono muted">
                    {c.latestUpdate ? formatShortDate(c.latestUpdate.publishedAt).slice(5) : '待收录'}
                  </span>
                </div>
                <span className="creator-card__latest-title">
                  {c.latestUpdate ? c.latestUpdate.title : '支持主页直接收录笔记或配置 RSSHub'}
                </span>
              </div>

              <div className="creator-card__foot">
                <span className="mono muted" style={{ fontSize: 12 }}>
                  已归档 {c.analytics?.totalUpdates ?? 0} 条
                </span>
                <div className="topbar__right">
                  
                  <Link className="btn btn--sm" to={`/creators/${c.slug}`}>
                    分析主页
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <section className="panel" aria-label="博主紧凑列表">
          <table className="data-table">
            <thead>
              <tr>
                <th>博主</th>
                <th>平台</th>
                <th>层级与节奏</th>
                <th>核心定位</th>
                <th>最新更新</th>
                <th>归档</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.slug}>
                  <td>
                    <Link className="creator-card__id" to={`/creators/${c.slug}`}>
                      <CreatorAvatar creator={c} size="sm" />
                      <div>
                        <span className="creator-card__name" style={{ fontSize: 13.5 }}>
                          {c.name}
                        </span>
                        <span className="creator-card__handle">{c.handle}</span>
                      </div>
                    </Link>
                  </td>
                  <td>
                    <PlatformBadge platform={c.platform} />
                  </td>
                  <td>
                    <div className="feed-row__tags">
                      <span className="chip chip--tier">{c.tier}</span>
                      <span className="chip">{c.cadence}</span>
                    </div>
                  </td>
                  <td style={{ maxWidth: 320, color: 'var(--text-secondary)' }}>{c.primaryRole}</td>
                  <td style={{ maxWidth: 240 }}>
                    {c.latestUpdate ? (
                      <div>
                        <div className="creator-card__latest-title">{c.latestUpdate.title}</div>
                        <span className="mono muted" style={{ fontSize: 11 }}>
                          {formatShortDate(c.latestUpdate.publishedAt)}
                        </span>
                      </div>
                    ) : (
                      <span className="muted">待收录</span>
                    )}
                  </td>
                  <td className="mono">{c.analytics?.totalUpdates ?? 0}</td>
                  <td>
                    <div className="topbar__right">
                      <Link className="btn btn--sm" to={`/creators/${c.slug}`}>
                        主页
                      </Link>
                      
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
