import {StudyLink} from '../components/StudyReader';
import { SubjectLinks } from '../research/Subjects';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  Clock,
  Sparkles, BookOpen,
  FileText,
  Languages,
  Link2,
  ListChecks,
  Maximize2,
  Play,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { formatDateTime } from '../api';
import type { Creator, CreatorUpdate } from '../types';
import { parsePlayableVideo } from '../utils/video';
import { CreatorAvatar } from './CreatorAvatar';
import { PlatformBadge } from './PlatformBadge';

interface PostDetailViewProps {
  update: CreatorUpdate;
  creator?: Creator;
  onPlayVideo: (update: CreatorUpdate) => void;
  onTranslate: (
    update: CreatorUpdate,
    opts?: { force?: boolean; includeTranscript?: boolean }
  ) => Promise<void>;
  onToggleRead: (update: CreatorUpdate) => void;
  onToggleStar: (update: CreatorUpdate) => void;
  onSaveNote: (update: CreatorUpdate, note: string) => Promise<void>;
  onDeleteUpdate?: (update: CreatorUpdate) => void;
  onSelectEntity?: (entity: string) => void;
  onClose?: () => void;
}

function splitReadableParagraphs(text = ''): string[] {
  const raw = String(text || '').trim();
  if (!raw) return [];
  const byBreak = raw
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (byBreak.length >= 2) return byBreak;

  // Group sentences into comfortable 2-sentence paragraphs for readability
  const sentences = raw
    .split(/(?<=[。！？.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length <= 2) return [raw];
  const paras: string[] = [];
  for (let i = 0; i < sentences.length; i += 2) {
    paras.push(sentences.slice(i, i + 2).join(' '));
  }
  return paras;
}

export function PostDetailView({
  update,
  creator,
  onPlayVideo,
  onTranslate,
  onToggleRead,
  onToggleStar,
  onSaveNote,
  onDeleteUpdate,
  onSelectEntity,
  onClose,
}: PostDetailViewProps) {
  const [inlinePlaying, setInlinePlaying] = useState(false);
  const [noteDraft, setNoteDraft] = useState(update.userNote || '');
  const [savingNote, setSavingNote] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translateErr, setTranslateErr] = useState<string | null>(null);
  const [trTab, setTrTab] = useState<'transcript' | 'desc'>('desc');
  const [rawExpanded, setRawExpanded] = useState(false);
  const [noteError,setNoteError] = useState('');
  const [noteSaved,setNoteSaved] = useState(false);
  const draftKey='radar-draft:'+update.id;
  const [badImage,setBadImage] = useState('');

  const playable = parsePlayableVideo(update.url);
  const analysis = update.analysis;
  const translation = update.translation;

  const displayTitle = analysis?.displayTitle || update.title;
  const hasZhTitle = Boolean(translation?.titleZh && translation.titleZh !== displayTitle);
  const primaryTitle = hasZhTitle ? translation!.titleZh : displayTitle;
  const secondaryTitle = hasZhTitle ? displayTitle : '';

  const leadSummary = translation?.summaryZh || analysis?.oneLiner || '';
  const bulletPoints = analysis?.bulletPoints || [];
  const chapters = analysis?.chapters || [];
  const refLinks = analysis?.refLinks || [];
  const cleanExcerpt = analysis?.cleanExcerpt || update.rawExcerpt || '';
  const cleanParagraphs = splitReadableParagraphs(cleanExcerpt);
  const rawZhDesc = (translation?.descriptionZh || '').trim();
  const hasDistinctZhDesc =
    Boolean(rawZhDesc) && rawZhDesc !== (translation?.summaryZh || '').trim();
  const zhDescParagraphs = hasDistinctZhDesc ? splitReadableParagraphs(rawZhDesc) : [];
  const zhTranscriptLines = (translation?.transcriptZh || '')
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  useEffect(() => {
    setInlinePlaying(false);
    setNoteDraft(sessionStorage.getItem(draftKey) ?? (update.userNote || ''));
    setNoteError('');
    setTranslateErr(null);
    setRawExpanded(!translation && bulletPoints.length === 0);
    if (update.translation?.transcriptZh) setTrTab('transcript');
    else setTrTab('desc');
  }, [update.id, update.userNote, update.translation?.transcriptZh]);

  async function handleSaveNote() {
    setSavingNote(true);
    try {
      setNoteError('');
      await onSaveNote(update, noteDraft);
      sessionStorage.removeItem(draftKey);
      setNoteSaved(true);
    } catch {
      setNoteError('保存失败，草稿仍保留在当前标签页，请重试。');
    } finally {
      setSavingNote(false);
    }
  }

  async function handleTranslate(force = false) {
    setTranslating(true);
    setTranslateErr(null);
    try {
      await onTranslate(update, { force, includeTranscript: Boolean(playable) });
    } catch (err) {
      setTranslateErr(err instanceof Error ? err.message : '翻译失败');
    } finally {
      setTranslating(false);
    }
  }

  return (
    <article className="post-sheet">
      {/* 1. HEADER & METADATA */}
      <header className="post-sheet__header">
        <div className="post-sheet__meta-row">
          <div className="post-sheet__badges">
            <PlatformBadge platform={update.platform} />
            {hasZhTitle && <span className="zh-tag">译</span>}
            {analysis?.contentKind && <span className="chip">{analysis.contentKind}</span>}
            <SubjectLinks item={update}/>
            {analysis?.versionTag && <span className="chip mono">{analysis.versionTag}</span>}
            {analysis?.kicker && <span className="chip">{analysis.kicker}</span>}
          </div>
          <div className="post-sheet__meta-right">
            <time className="feed-row__time" dateTime={update.publishedAt}>
              {formatDateTime(update.publishedAt)}
            </time>
            {onClose && (
              <button
                type="button"
                className="btn btn--icon"
                onClick={onClose}
                aria-label="关闭阅读抽屉"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <h1 className="post-sheet__title">
          <span>{primaryTitle.replace(/^\[AINews\]\s*/i, "")}</span>
        </h1>
        {secondaryTitle && <p className="post-sheet__orig-title">{secondaryTitle}</p>}

        {creator && (
          <div className="post-sheet__author">
            <span className="mini-creator__left">
              <CreatorAvatar creator={creator} size="sm" />
              <span className="mini-creator__info">
                <span className="mini-creator__name">{creator.name}</span>
                <span className="mini-creator__sub">{creator.primaryRole}</span>
              </span>
            </span>
            <Link className="btn btn--sm" to={`/creators/${creator.slug}`}>
              博主主页
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>
        )}

        <div className="post-sheet__toolbar">
          <div className="post-sheet__toolbar-main">
            <button
              type="button"
              className={`btn btn--sm${translation ? '' : ' btn--accent'}`}
              onClick={() => handleTranslate(Boolean(translation))}
              disabled={translating}
              aria-busy={translating}
            >
              {translating ? (
                <RefreshCw size={13} className="spin" aria-hidden="true" />
              ) : (
                <Languages size={13} aria-hidden="true" />
              )}
              {translating
                ? '正在翻译为中文…'
                : translation
                  ? '重新翻译为中文'
                  : playable
                    ? (import.meta.env.MODE==='pages'?'翻译标题和简介':'生成中文翻译（含字幕）')
                    : '翻译为中文'}
            </button>
            {playable && (
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => {
                  setInlinePlaying(false);
                  onPlayVideo(update);
                }}
              >
                <Maximize2 size={12} aria-hidden="true" />
                大屏影院
              </button>
            )}
            <StudyLink className="btn btn--sm open-tutor" id={"post:"+update.id}><Sparkles size={14}/>原文与 AI 助学</StudyLink>
          </div>
          <div className="post-sheet__toolbar-util">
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
            {onDeleteUpdate && (
              <button
                type="button"
                className="btn btn--icon"
                onClick={() => onDeleteUpdate(update)}
                aria-label="删除动态"
                title="删除动态"
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {translateErr && (
          <div className="toast-banner toast-banner--error" style={{ marginBottom: 0 }}>
            {translateErr}
          </div>
        )}
      </header>

      {/* 2. MEDIA STAGE (PLAYABLE VIDEOS ONLY) */}
      {playable && (
        <section className="post-sheet__media" aria-label="视频播放区">
          {inlinePlaying ? (
            <div className="inspector-video-wrap">
              {playable.kind === 'direct' ? (
                <video src={playable.embedUrl} controls autoPlay playsInline />
              ) : (
                <iframe
                  src={playable.embedUrl}
                  title={primaryTitle}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                  allowFullScreen
                />
              )}
            </div>
          ) : (
            <button
              type="button"
              className="inspector-thumb-trigger"
              onClick={() => {
                setInlinePlaying(true);
                if (!update.isRead) onToggleRead(update);
              }}
            >
              {update.thumbnail && badImage!==update.thumbnail ? (
                <img
                  className="inspector__thumb"
                  src={update.thumbnail}
                  onError={()=>setBadImage(update.thumbnail)}
                  alt=""
                  decoding="async"
                  style={{ border: 0, borderRadius: 0 }}
                />
              ) : (
                <div style={{ aspectRatio: '16 / 9', width: '100%' }} />
              )}
              <span className="inspector-thumb-trigger__overlay">
                <span className="inspector-thumb-trigger__pill">
                  <Play size={15} fill="currentColor" aria-hidden="true" />
                  播放视频
                </span>
              </span>
            </button>
          )}
        </section>
      )}

      {/* 3. EXECUTIVE SUMMARY (TL;DR) */}
      {leadSummary && (
        <section className="post-section post-tldr" aria-label="核心摘要">
          <div className="post-section__head">
            <span className="post-section__eyebrow">
              {translation?.summaryZh ? '中文核心摘要' : '核心摘要'}
            </span>
            {translation?.provider && (
              <span className="post-section__hint">{translation.provider === 'native-zh' ? '中文原文' : '已自动译为中文'}</span>
            )}
          </div>
          <p className="post-tldr__text">{leadSummary}</p>
        </section>
      )}

      {/* 4. KEY POINTS (STRUCTURED BULLETS) */}
      {bulletPoints.length > 0 && (
        <section className="post-section" aria-label="核心要点">
          <div className="post-section__head">
            <span className="post-section__title">
              <ListChecks size={14} aria-hidden="true" />
              {update.platform === 'github' ? '本次更新要点' : '内容要点拆解'}
            </span>
            <span className="post-section__hint mono">{bulletPoints.length} 条</span>
          </div>
          <ol className="post-bullets">
            {bulletPoints.map((pt, idx) => (
              <li key={idx} className="post-bullets__item">
                <span className="post-bullets__num">{idx + 1}</span>
                <span className="post-bullets__text">{pt}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* 5. VIDEO CHAPTERS (IF PRESENT) */}
      {chapters.length > 0 && (
        <section className="post-section" aria-label="视频章节导航">
          <div className="post-section__head">
            <span className="post-section__title">
              <Clock size={14} aria-hidden="true" />
              视频章节导览
            </span>
            <span className="post-section__hint mono">{chapters.length} 节</span>
          </div>
          <ul className="post-chapters">
            {chapters.map((ch, i) => (
              <li key={`${ch.time}-${i}`} className="post-chapters__row">
                <span className="post-chapters__time mono">{ch.time}</span>
                <span className="post-chapters__label">{ch.label}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 6. FULL CHINESE TRANSLATION (TRANSCRIPT / DESCRIPTION) */}
      {translation && (zhTranscriptLines.length > 0 || zhDescParagraphs.length > 0) && (
        <section className="post-section post-translation" aria-label="中文译文阅读区">
          <div className="post-section__head">
            <span className="post-section__title">
              <Languages size={14} aria-hidden="true" />
              已收录内容译文
            </span>
            {zhTranscriptLines.length > 0 && zhDescParagraphs.length > 0 && (
              <div className="seg-pills" style={{ padding: 2 }}>
                <button
                  type="button"
                  className={`seg-pill${trTab === 'transcript' ? ' is-active' : ''}`}
                  style={{ height: 22, padding: '0 8px', fontSize: 11 }}
                  onClick={() => setTrTab('transcript')}
                >
                  视频字幕译文
                </button>
                <button
                  type="button"
                  className={`seg-pill${trTab === 'desc' ? ' is-active' : ''}`}
                  style={{ height: 22, padding: '0 8px', fontSize: 11 }}
                  onClick={() => setTrTab('desc')}
                >
                  简介译文
                </button>
              </div>
            )}
          </div>
          <div className="post-prose">
            {(trTab === 'transcript' && zhTranscriptLines.length > 0
              ? zhTranscriptLines
              : zhDescParagraphs
            ).map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>
        </section>
      )}

      {/* 7. ENTITIES & REFERENCE LINKS */}
      {((analysis?.keyEntities && analysis.keyEntities.length > 0) || refLinks.length > 0) && (
        <section className="post-section post-meta-block" aria-label="关键词与文中链接">
          {analysis?.keyEntities && analysis.keyEntities.length > 0 && (
            <div className="post-meta-group">
              <span className="post-meta-group__label">涉及模型 / 关键词</span>
              <div className="feed-row__tags">
                {analysis.keyEntities.map((ent) =>
                  onSelectEntity ? (
                    <button
                      key={ent}
                      type="button"
                      className="chip chip--clickable"
                      onClick={() => onSelectEntity(ent)}
                    >
                      {ent}
                    </button>
                  ) : (
                    <span key={ent} className="chip">
                      {ent}
                    </span>
                  )
                )}
              </div>
            </div>
          )}

          {refLinks.length > 0 && (
            <div className="post-meta-group">
              <span className="post-meta-group__label">
                <Link2 size={12} aria-hidden="true" />
                文中参考链接
              </span>
              <div className="feed-row__tags">
                {refLinks.map((lnk,i) => (
                  <StudyLink key={lnk.url} id={"post:"+update.id+":"+i} className="chip chip--clickable">{lnk.label}<BookOpen size={11}/></StudyLink>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 8. CLEAN ORIGINAL EXCERPT (STRUCTURED PARAGRAPHS, COLLAPSIBLE WHEN ALREADY COVERED) */}
      {cleanParagraphs.length > 0 && (
        <section className="post-section post-raw-section" aria-label="原文整理">
          <button
            type="button"
            className="post-collapse-btn"
            onClick={() => setRawExpanded((v) => !v)}
            aria-expanded={rawExpanded}
          >
            <span className="post-section__title">
              <FileText size={14} aria-hidden="true" />
              原文
            </span>
            <span className="post-collapse-btn__right">
              <span>{rawExpanded ? '收起' : '展开'}</span>
              <ChevronDown
                size={14}
                className={rawExpanded ? 'is-open' : undefined}
                aria-hidden="true"
              />
            </span>
          </button>
          {(rawExpanded) && (
            <div className="post-prose post-prose--muted">
              {cleanParagraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 9. PERSONAL NOTE */}
      <section className="post-section post-note-section" aria-label="我的阅读批注">
        <label className="post-section__title" htmlFor={`note-${update.id}`}>
          我的批注
        </label>
        <textarea
          id={`note-${update.id}`}
          className="textarea"
          value={noteDraft}
          disabled={savingNote}
          onKeyDown={(e)=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter')void handleSaveNote()}}
          onChange={(e) => {
            setNoteDraft(e.target.value);
            setNoteSaved(false);
            sessionStorage.setItem(draftKey,e.target.value);
          }}
          placeholder="记录这条动态的可复用结论、Prompt 或工程启发…"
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
          <span className="muted" role="status">{noteError||(noteDraft!==(update.userNote||'')?'草稿保留在当前标签页':noteSaved?'已保存':'')}</span>
        </div>
      </section>
    </article>
  );
}

interface PostDrawerProps extends Omit<PostDetailViewProps, 'update'> {
  update: CreatorUpdate | null;
  onClose: () => void;
}

export function PostDrawer({ update, onClose, ...rest }: PostDrawerProps) {
  useEffect(() => {
    if (!update) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [update, onClose]);

  if (!update) return null;

  return (
    <div
      className="post-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="动态详情"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="post-drawer">
        <PostDetailView update={update} onClose={onClose} {...rest} />
      </div>
    </div>
  );
}
