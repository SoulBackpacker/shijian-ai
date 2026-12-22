import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createCreator, formatDateTime, resolveYouTube, updateSettings } from '../api';
import { PlatformBadge } from '../components/PlatformBadge';
import type { OverviewResponse, Platform } from '../types';

interface ManagePageProps {
  data: OverviewResponse | null;
  onRefresh: () => Promise<void>;
}

export function ManagePage({ data, onRefresh }: ManagePageProps) {
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [platform, setPlatform] = useState<Platform>('youtube');
  const [handle, setHandle] = useState('');
  const [profileUrl, setProfileUrl] = useState('');
  const [feedUrl, setFeedUrl] = useState('');
  const [rsshubRoute, setRsshubRoute] = useState('');
  const [tier, setTier] = useState('一线实操');
  const [cadence, setCadence] = useState('周更');
  const [primaryRole, setPrimaryRole] = useState('');
  const [editorialThesis, setEditorialThesis] = useState('');

  const [resolvingYt, setResolvingYt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState<string | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);

  const [rsshubBaseUrl, setRsshubBaseUrl] = useState(data?.settings.rsshubBaseUrl || '');
  const [maxItems, setMaxItems] = useState(String(data?.settings.maxItemsPerCreator || 12));
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  async function handleResolveYouTube() {
    const target = profileUrl || handle;
    if (!target.trim()) {
      setFormErr('请先填写 YouTube @handle 或频道链接');
      return;
    }
    setResolvingYt(true);
    setFormErr(null);
    try {
      const res = await resolveYouTube(target);
      setFeedUrl(res.feedUrl);
      if (!profileUrl) setProfileUrl(res.profileUrl);
      if (!name && res.name) setName(res.name);
      setFormMsg(`已识别 YouTube 官方 Atom 源（Channel ID：${res.channelId}）`);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : '解析失败');
    } finally {
      setResolvingYt(false);
    }
  }

  async function handleAddCreator(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormErr(null);
    setFormMsg(null);
    try {
      const res = await createCreator({
        name,
        platform,
        handle: handle || name,
        profileUrl,
        feedUrl,
        rsshubRoute,
        tier,
        cadence,
        primaryRole,
        editorialThesis,
      });
      await onRefresh();
      navigate(`/creators/${res.creator.slug}`);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : '添加博主失败');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMsg(null);
    try {
      await updateSettings({
        rsshubBaseUrl,
        maxItemsPerCreator: Number(maxItems) || 12,
      });
      await onRefresh();
      setSettingsMsg('同步配置已保存，下次刷新立即生效。');
    } finally {
      setSavingSettings(false);
    }
  }

  const pages = import.meta.env.MODE==="pages";
  const cronSnippet = `30 8 * * * cd /path/to/shijian-ai/source && npm run sync >> data/cron-sync.log 2>&1`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {pages&&<p className="muted">公开版的订阅、批注和同步记录只保存在当前浏览器。同步支持公开 GitHub 发布记录及允许跨域读取的订阅源。受限来源可在自部署版同步。</p>}<div className="manage-grid">
        <section className="panel" aria-label="新增 AI 博主">
          <div className="panel__head">
            <h1 className="panel__title">收录新 AI 博主</h1>
            <span className="panel__sub">自动生成独立分析主页与订阅追踪</span>
          </div>
          <form className="panel__body" onSubmit={handleAddCreator}>
            <div className="form-grid">
              <div className="field">
                <label className="field__label" htmlFor="c-name">
                  博主名称
                </label>
                <input
                  id="c-name"
                  className="input"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如：Lex Fridman / 某某AI"
                />
              </div>

              <div className="field">
                <label className="field__label" htmlFor="c-platform">
                  主平台
                </label>
                <select
                  id="c-platform"
                  className="select"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as Platform)}
                >
                  <option value="youtube">YouTube</option>
                  <option value="x">X</option>
                  <option value="substack">Substack</option>
                  <option value="github">GitHub 项目</option>
                </select>
              </div>

              <div className="field">
                <label className="field__label" htmlFor="c-handle">
                  账号 ID 或 @handle
                </label>
                <input
                  id="c-handle"
                  className="input"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="@handle"
                />
              </div>

              <div className="field">
                <label className="field__label" htmlFor="c-tier">
                  关注层级
                </label>
                <select
                  id="c-tier"
                  className="select"
                  value={tier}
                  onChange={(e) => setTier(e.target.value)}
                >
                  <option value="核心必读">核心必读</option>
                  <option value="一线实操">一线实操</option>
                  <option value="前沿观察">前沿观察</option>
                </select>
              </div>

              <div className="field form-grid__full">
                <label className="field__label" htmlFor="c-url">
                  原平台主页链接
                </label>
                <input
                  id="c-url"
                  type="url"
                  className="input"
                  value={profileUrl}
                  onChange={(e) => setProfileUrl(e.target.value)}
                  placeholder="https://www.youtube.com/@... 或 https://x.com/..."
                />
              </div>

              <div className="field form-grid__full">
                <label className="field__label" htmlFor="c-feed">
                  RSS / Atom 订阅地址（可选）
                </label>
                <input
                  id="c-feed"
                  type="url"
                  className="input"
                  value={feedUrl}
                  onChange={(e) => setFeedUrl(e.target.value)}
                  placeholder="YouTube 可点下方按钮自动解析；X/博客可填 Substack 或博客 RSS"
                />
                {platform === 'youtube' && (
                  <div className="form-row-actions">
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={handleResolveYouTube}
                      disabled={resolvingYt}
                    >
                      {resolvingYt ? '解析频道中…' : '自动解析 YouTube 官方 RSS'}
                    </button>
                  </div>
                )}
              </div>

              <div className="field">
                <label className="field__label" htmlFor="c-rsshub">
                  RSSHub 路由（可选）
                </label>
                <input
                  id="c-rsshub"
                  className="input"
                  value={rsshubRoute}
                  onChange={(e) => setRsshubRoute(e.target.value)}
                  placeholder="/twitter/user/handle"
                />
              </div>

              <div className="field">
                <label className="field__label" htmlFor="c-cadence">
                  更新节奏
                </label>
                <select
                  id="c-cadence"
                  className="select"
                  value={cadence}
                  onChange={(e) => setCadence(e.target.value)}
                >
                  <option value="日更">日更</option>
                  <option value="周更">周更</option>
                  <option value="不定期长深度">不定期长深度</option>
                </select>
              </div>

              <div className="field form-grid__full">
                <label className="field__label" htmlFor="c-role">
                  一句话核心定位
                </label>
                <input
                  id="c-role"
                  className="input"
                  value={primaryRole}
                  onChange={(e) => setPrimaryRole(e.target.value)}
                  placeholder="例如：聚焦 AI Agent 工程架构与开源评测"
                />
              </div>

              <div className="field form-grid__full">
                <label className="field__label" htmlFor="c-thesis">
                  为什么值得关注（编辑部判断）
                </label>
                <textarea
                  id="c-thesis"
                  className="textarea"
                  value={editorialThesis}
                  onChange={(e) => setEditorialThesis(e.target.value)}
                  placeholder="写下他的独特视角与信噪比来源…"
                />
              </div>
            </div>

            {formMsg && (
              <div className="toast-banner" style={{ marginTop: 12 }}>
                {formMsg}
              </div>
            )}
            {formErr && (
              <div className="toast-banner toast-banner--error" style={{ marginTop: 12 }}>
                {formErr}
              </div>
            )}

            <div className="form-row-actions">
              <button type="submit" className="btn btn--primary" disabled={submitting}>
                {submitting ? '创建并首轮同步中…' : '创建博主独立主页'}
              </button>
            </div>
          </form>
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <section className="panel" aria-label="每日同步设置">
            <div className="panel__head">
              <h2 className="panel__title">RSSHub 与抓取设置</h2>
            </div>
            <form className="panel__body" onSubmit={handleSaveSettings}>
              <div className="field" style={{ marginBottom: 12 }}>
                <label className="field__label" htmlFor="s-rsshub">
                  RSSHub 实例地址（可选）
                </label>
                <input
                  id="s-rsshub"
                  type="url"
                  className="input"
                  value={rsshubBaseUrl}
                  onChange={(e) => setRsshubBaseUrl(e.target.value)}
                  placeholder="例如：http://127.0.0.1:1200"
                />
                <span className="muted" style={{ fontSize: 11.5 }}>
                  留空时，YouTube 官方源、X 专栏源与 GitHub 开源动态源依然全自动直拉。
                </span>
              </div>

              <div className="field">
                <label className="field__label" htmlFor="s-max">
                  单博主每次抓取条数上限
                </label>
                <input
                  id="s-max"
                  type="number"
                  min={3}
                  max={30}
                  className="input"
                  value={maxItems}
                  onChange={(e) => setMaxItems(e.target.value)}
                />
              </div>

              {settingsMsg && (
                <div className="toast-banner" style={{ marginTop: 10 }}>
                  {settingsMsg}
                </div>
              )}

              <div className="form-row-actions">
                <button type="submit" className="btn btn--sm" disabled={savingSettings}>
                  {savingSettings ? '保存中…' : '保存配置'}
                </button>
              </div>
            </form>
          </section>

          <section className="panel" aria-label="每日定时任务">
            <div className="panel__head">
              <h2 className="panel__title">自部署版 · 每日定时同步</h2>
            </div>
            <div className="panel__body">
              <p className="muted" style={{ fontSize: 12.5 }}>
                终端运行 <code className="mono">npm run sync</code> 即可手动刷新全库；加入本机 crontab 可每天 08:30 自动同步：
              </p>
              <pre className="code-snippet">{cronSnippet}</pre>
            </div>
          </section>
        </div>
      </div>

      {data?.latestSync && (
        <section className="panel" aria-label="最近一次同步明细">
          <div className="panel__head">
            <h2 className="panel__title">最近一次同步回执明细</h2>
            <span className="panel__sub mono">
              {formatDateTime(data.latestSync.finishedAt)} · 成功 {data.latestSync.okCount} / 手动源{' '}
              {data.latestSync.manualCount} / 失败 {data.latestSync.errorCount}
            </span>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>博主</th>
                <th>平台</th>
                <th>状态</th>
                <th>本次新增</th>
                <th>说明</th>
              </tr>
            </thead>
            <tbody>
              {data.latestSync.results.map((r) => (
                <tr key={r.slug}>
                  <td style={{ fontWeight: 600 }}>{r.name}</td>
                  <td>
                    <PlatformBadge platform={r.platform} />
                  </td>
                  <td>
                    <span className={`chip${r.status === 'ok' ? ' chip--tier' : ''}`}>
                      {r.status === 'ok'
                        ? '直连正常'
                        : r.status === 'manual_only'
                          ? '手动收录'
                          : '抓取失败'}
                    </span>
                  </td>
                  <td className="mono">{r.added}</td>
                  <td className="muted">{r.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
