import {StudyLink} from '../components/StudyReader';
import { subjects } from '../research/catalog';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bookmark, Check, Sparkles, Languages, RefreshCw, X } from 'lucide-react';
import { formatDateTime } from '../api';
import type { Creator, CreatorUpdate } from '../types';
import { parsePlayableVideo } from '../utils/video';
import { CreatorAvatar } from './CreatorAvatar';
import { PlatformBadge } from './PlatformBadge';

interface VideoPlayerModalProps {
  update: CreatorUpdate | null;
  creator?: Creator;
  onClose: () => void;
  onToggleRead: (update: CreatorUpdate) => void;
  onToggleStar: (update: CreatorUpdate) => void;
  onSaveNote: (update: CreatorUpdate, note: string) => Promise<void>;
  onTranslate: (
    update: CreatorUpdate,
    opts?: { force?: boolean; includeTranscript?: boolean }
  ) => Promise<void>;
}

export function VideoPlayerModal({
  update,
  creator,
  onClose,
  onToggleRead,
  onToggleStar,
  onSaveNote,
  onTranslate,
}: VideoPlayerModalProps) {
  const [noteDraft, setNoteDraft] = useState(update?.userNote || '');
  const [saving, setSaving] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translateErr, setTranslateErr] = useState<string | null>(null);
  const [tab, setTab] = useState<'transcript' | 'desc'>('transcript');

  useEffect(() => {
    setNoteDraft(update?.userNote || '');
    setTranslateErr(null);
    if (update?.translation?.transcriptZh) setTab('transcript');
    else setTab('desc');
  }, [update?.id, update?.userNote, update?.translation?.transcriptZh]);

  useEffect(() => {
    if (!update) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [update, onClose]);

  if (!update) return null;
  const video = parsePlayableVideo(update.url);
  if (!video) return null;

  async function handleSaveNote() {
    if (!update) return;
    setSaving(true);
    try {
      await onSaveNote(update, noteDraft);
    } finally {
      setSaving(false);
    }
  }

  async function handleTranslate(force = false) {
    if (!update) return;
    setTranslating(true);
    setTranslateErr(null);
    try {
      await onTranslate(update, { force, includeTranscript: true });
    } catch (err) {
      setTranslateErr(err instanceof Error ? err.message : '翻译失败，请稍后重试');
    } finally {
      setTranslating(false);
    }
  }

  const tr = update.translation;

  return (
    <div
      className="player-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`正在播放 ${update.title}`}
      onClick={onClose}
    >
      <div className="player-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="player-dialog__head">
          <div className="feed-row__meta" style={{ minWidth: 0 }}>
            <PlatformBadge platform={update.platform} />
            <span className="chip chip--tier">{subjects(update)[0]}</span>
            <span className="player-dialog__title">{tr?.titleZh || update.title}</span>
          </div>

          <div className="topbar__right">
            <button
              type="button"
              className={`btn btn--sm${tr ? '' : ' btn--accent'}`}
              onClick={() => handleTranslate(Boolean(tr))}
              disabled={translating}
              aria-busy={translating}
            >
              {translating ? (
                <RefreshCw size={13} className="spin" aria-hidden="true" />
              ) : (
                <Languages size={13} aria-hidden="true" />
              )}
              {translating
                ? '正在翻译…'
                : tr?.hasTranscript
                  ? '重新翻译'
                  : tr
                    ? (import.meta.env.MODE==='pages'?'翻译标题和简介':'提取字幕并深度翻译')
                    : '生成中文翻译'}
            </button>
            <StudyLink id={"post:"+update.id} onOpen={onClose} className="btn btn--sm open-tutor"><Sparkles size={14}/>AI 助学</StudyLink>
            <button
              type="button"
              className="btn btn--icon"
              onClick={onClose}
              aria-label="关闭播放器"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="player-dialog__grid">
          <div className="player-stage">
            <div className="video-frame">
              {video.kind === 'direct' ? (
                <video src={video.embedUrl} controls autoPlay playsInline />
              ) : (
                <iframe
                  src={video.embedUrl}
                  title={update.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                  allowFullScreen
                />
              )}
            </div>
            <div className="player-stage__bar">
              <span className="muted" style={{ fontSize: 12 }}>
                发布时间 <span className="mono">{formatDateTime(update.publishedAt)}</span>
                {' · '}字幕取决于播放器支持情况，可翻译已获取的文字
              </span>
              <div className="topbar__right">
                <button
                  type="button"
                  className={`btn btn--sm${update.isStarred ? ' btn--accent' : ''}`}
                  onClick={() => onToggleStar(update)}
                >
                  <Bookmark size={13} aria-hidden="true" />
                  {update.isStarred ? '已星标' : '星标'}
                </button>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => onToggleRead(update)}
                >
                  <Check size={13} aria-hidden="true" />
                  {update.isRead ? '标为未读' : '标为已读'}
                </button>
              </div>
            </div>
          </div>

          <aside className="player-side" aria-label="中文译文与边看边记">
            {creator && (
              <div className="topic-item__top" style={{ padding: '10px 12px', background: 'var(--bg-canvas)', borderRadius: 8 }}>
                <span className="mini-creator__left">
                  <CreatorAvatar creator={creator} size="sm" />
                  <span className="mini-creator__info">
                    <span className="mini-creator__name">{creator.name}</span>
                    <span className="mini-creator__sub">{creator.primaryRole}</span>
                  </span>
                </span>
                <Link className="btn btn--sm" to={`/creators/${creator.slug}`} onClick={onClose}>
                  主页
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
              </div>
            )}

            {translateErr && (
              <div className="toast-banner toast-banner--error" style={{ marginBottom: 0 }}>
                {translateErr}
              </div>
            )}

            {tr ? (
              <div className="translation-card">
                <div className="translation-card__head">
                  <span className="zh-tag">外语转中文译文</span>
                  <div className="seg-pills" style={{ padding: 2 }}>
                    {tr.transcriptZh && (
                      <button
                        type="button"
                        className={`seg-pill${tab === 'transcript' ? ' is-active' : ''}`}
                        style={{ height: 22, padding: '0 8px', fontSize: 11 }}
                        onClick={() => setTab('transcript')}
                      >
                        字幕译文
                      </button>
                    )}
                    {tr.descriptionZh && (
                      <button
                        type="button"
                        className={`seg-pill${tab === 'desc' ? ' is-active' : ''}`}
                        style={{ height: 22, padding: '0 8px', fontSize: 11 }}
                        onClick={() => setTab('desc')}
                      >
                        简介章节
                      </button>
                    )}
                  </div>
                </div>
                <div className="translation-card__title">{tr.titleZh}</div>
                {tr.summaryZh && <p className="translation-card__summary">{tr.summaryZh}</p>}
                {tab === 'transcript' && tr.transcriptZh && (
                  <div className="transcript-box">{tr.transcriptZh}</div>
                )}
                {tab === 'desc' && tr.descriptionZh && (
                  <div className="transcript-box">{tr.descriptionZh}</div>
                )}
              </div>
            ) : (
              <div className="inspector__box">
                <span className="inspector__box-label">核心内容提炼</span>
                <p>{update.analysis?.oneLiner}</p>
              </div>
            )}

            {update.analysis?.whyWatch && (
              <div className="kv-tile">
                <span className="kv-tile__k">编辑部关注视角</span>
                <p className="kv-tile__v">{update.analysis.whyWatch}</p>
              </div>
            )}

            <div className="field" style={{ marginTop: 'auto' }}>
              <label className="field__label" htmlFor="player-note">
                边看边记（实时保存至本地）
              </label>
              <textarea
                id="player-note"
                className="textarea"
                style={{ minHeight: 96 }}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="记录视频里的关键时间戳、观点、新模型评测结论或可复用思路…"
              />
              <div className="form-row-actions">
                <button
                  type="button"
                  className="btn btn--sm btn--primary"
                  onClick={handleSaveNote}
                  disabled={saving}
                >
                  {saving ? '保存中…' : '保存观看笔记'}
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
