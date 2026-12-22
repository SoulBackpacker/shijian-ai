import {StudyLink} from '../components/StudyReader';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Check,
  Sparkles,
  Languages,
  NotebookPen,
  Play,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { formatDateTime, formatShortDate } from '../api';
import type { Creator, CreatorUpdate } from '../types';
import { parsePlayableVideo } from '../utils/video';
import { CreatorAvatar } from './CreatorAvatar';
import { PlatformBadge } from './PlatformBadge';

interface UpdateRowProps {
  update: CreatorUpdate;
  creator?: Creator;
  showCreatorLink?: boolean;
  showThumb?: boolean;
  selected?: boolean;
  compact?: boolean;
  onSelect?: (update: CreatorUpdate) => void;
  onInspect?: (update: CreatorUpdate) => void;
  onPlay?: (update: CreatorUpdate) => void;
  onTranslate?: (
    update: CreatorUpdate,
    opts?: { force?: boolean; includeTranscript?: boolean }
  ) => Promise<void>;
  onToggleRead: (update: CreatorUpdate) => void;
  onToggleStar: (update: CreatorUpdate) => void;
  onSaveNote: (update: CreatorUpdate, note: string) => Promise<void>;
  onDelete?: (update: CreatorUpdate) => void;
}

export function UpdateRow({
  update,
  creator,
  showCreatorLink = true,
  showThumb = true,
  selected = false,
  compact = false,
  onSelect,
  onInspect,
  onPlay,
  onTranslate,
  onToggleRead,
  onToggleStar,
  onSaveNote,
  onDelete,
}: UpdateRowProps) {
  const [editingNote, setEditingNote] = useState(false);
  const [draftNote, setDraftNote] = useState(update.userNote || '');
  const [savingNote, setSavingNote] = useState(false);
  const [translating, setTranslating] = useState(false);

  const playable = parsePlayableVideo(update.url);
  const analysis = update.analysis;
  const translation = update.translation;

  const displayTitle = analysis?.displayTitle || update.title;
  const hasZhTitle = Boolean(translation?.titleZh && translation.titleZh !== displayTitle);
  const primaryTitle = hasZhTitle ? translation!.titleZh : displayTitle;
  const preview = translation?.summaryZh || analysis?.oneLiner || analysis?.bulletPoints?.[0];
  const stamp = formatDateTime(update.publishedAt);
  const today = formatShortDate(new Date().toISOString());
  const [failedThumb, setFailedThumb] = useState('');
  const thumb = showThumb && playable && update.thumbnail && failedThumb !== update.thumbnail;

  async function handleQuickTranslate() {
    if (!onTranslate) return;
    setTranslating(true);
    try {
      await onTranslate(update, { includeTranscript: false });
    } finally {
      setTranslating(false);
    }
  }

  async function handleSaveNote() {
    setSavingNote(true);
    try {
      await onSaveNote(update, draftNote);
      setEditingNote(false);
    } finally {
      setSavingNote(false);
    }
  }

  function openPost() {
    if (onSelect) onSelect(update);
    else if (onInspect) {
      onInspect(update);
      if (!update.isRead) onToggleRead(update);
    } else if (playable && onPlay) onPlay(update);
  }

  const canOpen = !!(onSelect || onInspect || (playable && onPlay));
  return (
    <li
      className={`feed-row${update.isRead ? ' is-read' : ''}${selected ? ' is-selected' : ''}${compact ? ' is-compact' : ''}`}
      onClick={canOpen ? (event) => {
        if ((event.target as Element).closest('button,a,textarea') || window.getSelection()?.toString()) return;
        openPost();
      } : undefined}
    >
      <div className="feed-row__meta">
        <div className="feed-row__meta-left">
          {!update.isRead && <span className="unread-indicator" title="未读" />}
          {showCreatorLink && (
            <Link className="feed-row__creator" to={`/creators/${update.creatorSlug}`}>
              <CreatorAvatar creator={creator} fallbackName={update.creatorSlug} size="xs" />
              <span>{creator?.name || update.creatorSlug}</span>
            </Link>
          )}
          <PlatformBadge platform={update.platform} />
          <time className="feed-row__time" dateTime={update.publishedAt} title={stamp}>
            {compact || stamp.startsWith(today) ? stamp.slice(-5) : stamp.slice(5, 10)}
          </time>
          {update.sourceType === 'manual_clip' && <span className="chip">手动收录</span>}
        </div>
        <div className="feed-row__actions">
          {playable && onPlay && !thumb && (
            <button
              type="button"
              className="btn btn--icon is-active"
              onClick={() => onPlay(update)}
              aria-label="站内播放视频"
              title="站内播放视频"
            >
              <Play size={14} fill="currentColor" aria-hidden="true" />
            </button>
          )}
          {onTranslate && (
            <button
              type="button"
              className={`btn btn--icon${translation ? ' is-active' : ''}`}
              onClick={handleQuickTranslate}
              disabled={translating}
              aria-label="翻译为中文"
              title={translation ? '已翻译为中文' : '翻译为中文'}
            >
              {translating ? (
                <RefreshCw size={14} className="spin" aria-hidden="true" />
              ) : (
                <Languages size={14} aria-hidden="true" />
              )}
            </button>
          )}
          <StudyLink className="btn btn--icon" id={"post:"+update.id} label="站内阅读与 AI 助学"><Sparkles size={14}/></StudyLink>
          <button
            type="button"
            className={`btn btn--icon${update.isStarred ? ' is-starred' : ''}`}
            onClick={() => onToggleStar(update)}
            aria-label={update.isStarred ? '取消星标' : '星标收藏'}
            title={update.isStarred ? '取消星标' : '星标收藏'}
          >
            <Bookmark size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`btn btn--icon${update.isRead ? ' is-active' : ''}`}
            onClick={() => onToggleRead(update)}
            aria-label={update.isRead ? '标为未读' : '标为已读'}
            title={update.isRead ? '标为未读' : '标为已读'}
          >
            <Check size={14} aria-hidden="true" />
          </button>
          {!onSelect && !onInspect && (
            <button
              type="button"
              className={`btn btn--icon${editingNote || update.userNote ? ' is-active' : ''}`}
              onClick={() => setEditingNote((prev) => !prev)}
              aria-label="写批注"
              title="写批注"
            >
              <NotebookPen size={14} aria-hidden="true" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              className="btn btn--icon"
              onClick={() => onDelete(update)}
              aria-label="删除"
              title="删除"
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <div className="feed-row__body">
        <div className="feed-row__headline">
          <Link className="feed-row__title" to={{hash:"#read="+encodeURIComponent("post:"+update.id)}} state={{study:true}}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              if (canOpen) {
                e.preventDefault();
                openPost();
              } else if (!update.isRead) onToggleRead(update);
            }}>
            {primaryTitle}
          </Link>
        </div>
        {preview && preview !== primaryTitle && (
          <p className="feed-row__summary">{preview}</p>
        )}

        {update.userNote && !editingNote && (
          <div className="feed-row__note" onClick={(e) => e.stopPropagation()}>
            <span className="feed-row__note-tag">批注</span>
            <span>{update.userNote}</span>
          </div>
        )}

        {editingNote && (
          <div className="creator-card__latest" onClick={(e) => e.stopPropagation()}>
            <textarea
              className="textarea"
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              placeholder="记录你的核心收获或待跟进点…"
            />
            <div className="form-row-actions">
              <button
                type="button"
                className="btn btn--sm btn--primary"
                onClick={handleSaveNote}
                disabled={savingNote}
              >
                {savingNote ? '保存中…' : '保存批注'}
              </button>
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                onClick={() => {
                  setDraftNote(update.userNote || '');
                  setEditingNote(false);
                }}
              >
                取消
              </button>
            </div>
          </div>
        )}
      </div>

      {thumb && (
          <button
            type="button"
            className="thumb-play-btn"
            onClick={() => (onPlay ? onPlay(update) : onSelect?.(update))}
            aria-label={`站内播放 ${primaryTitle}`}
            title="点击直接在站内播放视频"
          >
            <img
              className="feed-row__thumb"
              src={update.thumbnail}
              alt=""
              width={128}
              height={72}
              loading="lazy"
              onError={() => setFailedThumb(update.thumbnail!)}
              decoding="async"
            />
            <span className="thumb-play-btn__badge" aria-hidden="true">
              <span className="thumb-play-btn__circle">
                <Play size={14} fill="currentColor" style={{ marginLeft: 2 }} />
              </span>
            </span>
          </button>
      )}
    </li>
  );
}
