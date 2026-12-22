import crypto from 'node:crypto';
import { analyzeUpdateLocally, decodeHtmlEntities } from './analyzer.mjs';
import {
  appendSyncLog,
  getCreators,
  getSettings,
  getUpdates,
  saveUpdates,
} from './store.mjs';

function hashId(str) {
  return crypto.createHash('sha1').update(str).digest('hex').slice(0, 14);
}

function extractTag(block, tagName) {
  const re = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const m = block.match(re);
  return m ? decodeHtmlEntities(m[1]) : '';
}

function extractLink(block) {
  const atomAlt = block.match(/<link[^>]+rel=["']alternate["'][^>]+href=["']([^"']+)["']/i);
  if (atomAlt) return atomAlt[1].trim();
  const atomHref = block.match(/<link[^>]+href=["']([^"']+)["']/i);
  if (atomHref) return atomHref[1].trim();
  const rssLink = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
  if (rssLink) return decodeHtmlEntities(rssLink[1]).trim();
  return '';
}

function extractThumbnail(block, url) {
  const mediaThumb = block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i);
  if (mediaThumb) return mediaThumb[1].trim();
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (ytMatch) return `https://i.ytimg.com/vi/${ytMatch[1]}/hqdefault.jpg`;
  return '';
}

export function parseFeedXml(xml, maxItems = 12) {
  const items = [];
  const isAtom = /<entry[\s>]/i.test(xml);
  const blocks = isAtom
    ? xml.match(/<entry[\s\S]*?<\/entry>/gi) || []
    : xml.match(/<item[\s\S]*?<\/item>/gi) || [];

  for (const block of blocks.slice(0, maxItems)) {
    const title = extractTag(block, 'title');
    const url = extractLink(block);
    const rawDate =
      extractTag(block, 'published') ||
      extractTag(block, 'pubDate') ||
      extractTag(block, 'updated') ||
      extractTag(block, 'dc:date');

    const rawExcerpt =
      extractTag(block, 'media:description') ||
      extractTag(block, 'summary') ||
      extractTag(block, 'description') ||
      extractTag(block, 'content:encoded') ||
      extractTag(block, 'content');

    if (!title || !url) continue;

    const parsedDate = rawDate ? new Date(rawDate) : new Date();
    const publishedAt = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    items.push({
      title,
      url,
      publishedAt,
      rawExcerpt: rawExcerpt.slice(0, 1600),
      thumbnail: extractThumbnail(block, url),
    });
  }

  return items;
}

export async function resolveYouTubeChannel(input) {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('请填写 YouTube 频道主页链接、@handle 或 Channel ID');

  if (/^UC[a-zA-Z0-9_-]{22}$/.test(raw)) {
    return {
      channelId: raw,
      feedUrl: `https://www.youtube.com/feeds/videos.xml?channel_id=${raw}`,
      profileUrl: `https://www.youtube.com/channel/${raw}`,
    };
  }

  let targetUrl = raw;
  if (raw.startsWith('@')) {
    targetUrl = `https://www.youtube.com/${raw}`;
  } else if (!/^https?:\/\//i.test(raw)) {
    targetUrl = `https://www.youtube.com/@${raw}`;
  }

  const res = await fetch(targetUrl, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    throw new Error(`无法访问该 YouTube 页面（HTTP ${res.status}）`);
  }
  const html = await res.text();
  const idMatch =
    html.match(/"externalId":"(UC[a-zA-Z0-9_-]{22})"/) ||
    html.match(/channel_id=(UC[a-zA-Z0-9_-]{22})/);

  if (!idMatch) {
    throw new Error('未能从页面中识别出 YouTube Channel ID，请改填 UC 开头的频道 ID');
  }

  const channelId = idMatch[1];
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const name = titleMatch ? decodeHtmlEntities(titleMatch[1]).replace(/\s*-\s*YouTube$/i, '').trim() : '';

  return {
    channelId,
    name,
    profileUrl: targetUrl,
    feedUrl: `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
  };
}

export async function fetchMetadataFromUrl(url) {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) return { title: '', excerpt: '', thumbnail: '' };

  try {
    if (/youtube\.com|youtu\.be/i.test(cleanUrl)) {
      const oembed = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(cleanUrl)}&format=json`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (oembed.ok) {
        const data = await oembed.json();
        return {
          title: data.title || '',
          excerpt: data.author_name ? `YouTube 视频，作者：${data.author_name}` : '',
          thumbnail: data.thumbnail_url || '',
        };
      }
    }

    if (/x\.com|twitter\.com/i.test(cleanUrl)) {
      const oembed = await fetch(
        `https://publish.twitter.com/oembed?url=${encodeURIComponent(cleanUrl)}`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (oembed.ok) {
        const data = await oembed.json();
        const text = decodeHtmlEntities(data.html || '');
        return {
          title: text.slice(0, 72) || `X 动态（${data.author_name || ''}）`,
          excerpt: text,
          thumbnail: '',
        };
      }
    }

    const res = await fetch(cleanUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const html = await res.text();
      const ogTitle =
        html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ||
        '';
      const ogDesc =
        html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        '';
      return {
        title: decodeHtmlEntities(ogTitle),
        excerpt: decodeHtmlEntities(ogDesc),
        thumbnail: '',
      };
    }
  } catch {
    // Graceful fallback to user-provided title/excerpt
  }
  return { title: '', excerpt: '', thumbnail: '' };
}

function getEffectiveFeedUrl(creator, settings) {
  if (creator.syncSource?.feedUrl) {
    return {
      url: creator.syncSource.feedUrl,
      sourceType: creator.syncSource.type || 'rss',
    };
  }
  const rsshubBase = (settings.rsshubBaseUrl || '').trim().replace(/\/+$/, '');
  if (rsshubBase && creator.syncSource?.rsshubRoute) {
    const route = creator.syncSource.rsshubRoute.startsWith('/')
      ? creator.syncSource.rsshubRoute
      : `/${creator.syncSource.rsshubRoute}`;
    return {
      url: `${rsshubBase}${route}`,
      sourceType: 'rsshub',
    };
  }
  return null;
}

function formatSyncError(err, feedUrl = '') {
  let host = '';
  try {
    host = new URL(feedUrl).hostname;
  } catch {
    host = feedUrl;
  }
  const msg = String(err?.message || '');
  const causeCode = err?.cause?.code || err?.code || '';
  if (
    /fetch failed|timeout|aborted|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|ECONNRESET|UND_ERR/i.test(
      `${msg} ${causeCode}`
    )
  ) {
    return `无法直连海外源（${host || '目标域名'}）：当前服务器机房缺少出境网络访问权限，已保留现有历史数据（支持配置 HTTPS_PROXY 环境变量后恢复实时拉取）`;
  }
  return msg || '抓取超时或网络异常';
}

async function fetchFeedWithRetry(url, attempts = 2) {
  let lastRes = null;
  for (let i = 0; i < attempts; i += 1) {
    if (i > 0) await new Promise((r) => setTimeout(r, 900 * i));
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        Accept: 'application/atom+xml, application/rss+xml, application/xml, text/xml',
      },
      signal: AbortSignal.timeout(15000),
    });
    lastRes = res;
    if (res.ok || (res.status !== 503 && res.status !== 429)) {
      return res;
    }
  }
  return lastRes;
}

async function runWithConcurrency(items, concurrency, worker) {
  let index = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (index < items.length) {
      const current = index;
      index += 1;
      await worker(items[current]);
    }
  });
  await Promise.all(workers);
}

export async function syncCreators(targetSlugs = null) {
  const startedAt = new Date().toISOString();
  const creators = getCreators();
  const settings = getSettings();
  const existing = getUpdates();

  const existingById = new Map(existing.map((u) => [u.id, u]));
  const existingByUrl = new Map(existing.map((u) => [u.url, u]));

  const targets = targetSlugs
    ? creators.filter((c) => targetSlugs.includes(c.slug))
    : creators;

  const perCreatorResults = [];
  let addedTotal = 0;

  await runWithConcurrency(targets, 5, async (creator) => {
    const feed = getEffectiveFeedUrl(creator, settings);
    if (!feed) {
      perCreatorResults.push({
        slug: creator.slug,
        name: creator.name,
        platform: creator.platform,
        status: 'manual_only',
        added: 0,
        message: '未配置公开 RSS 或 RSSHub 地址，支持主页手动收录',
      });
      return;
    }

    try {
      const res = await fetchFeedWithRetry(feed.url, 3);

      if (!res || !res.ok) {
        perCreatorResults.push({
          slug: creator.slug,
          name: creator.name,
          platform: creator.platform,
          status: 'error',
          added: 0,
          message: `订阅源响应 HTTP ${res?.status || 'ERR'}`,
        });
        return;
      }

      const xml = await res.text();
      const parsed = parseFeedXml(xml, settings.maxItemsPerCreator || 12);
      let added = 0;

      for (const entry of parsed) {
        const id = hashId(`${creator.slug}::${entry.url}`);
        if (existingById.has(id) || existingByUrl.has(entry.url)) {
          continue;
        }
        const analysis = analyzeUpdateLocally({
          title: entry.title,
          excerpt: entry.rawExcerpt,
          creatorName: creator.name,
          platform: creator.platform,
        });
        const record = {
          id,
          creatorSlug: creator.slug,
          platform: creator.platform,
          sourceType: feed.sourceType,
          title: entry.title,
          url: entry.url,
          publishedAt: entry.publishedAt,
          fetchedAt: new Date().toISOString(),
          thumbnail: entry.thumbnail,
          rawExcerpt: entry.rawExcerpt,
          analysis,
          isRead: false,
          isStarred: false,
          userNote: '',
        };
        existingById.set(id, record);
        existingByUrl.set(entry.url, record);
        added += 1;
        addedTotal += 1;
      }

      perCreatorResults.push({
        slug: creator.slug,
        name: creator.name,
        platform: creator.platform,
        status: 'ok',
        fetched: parsed.length,
        added,
        message: added > 0 ? `新增 ${added} 条动态` : `已为最新（检查 ${parsed.length} 条）`,
      });
    } catch (err) {
      perCreatorResults.push({
        slug: creator.slug,
        name: creator.name,
        platform: creator.platform,
        status: 'error',
        added: 0,
        message: formatSyncError(err, feed.url),
      });
    }
  });

  const merged = Array.from(existingById.values());
  saveUpdates(merged);

  const summary = {
    id: `sync-${Date.now()}`,
    startedAt,
    finishedAt: new Date().toISOString(),
    scope: targetSlugs ? targetSlugs.join(',') : 'all',
    checkedCount: targets.length,
    okCount: perCreatorResults.filter((r) => r.status === 'ok').length,
    manualCount: perCreatorResults.filter((r) => r.status === 'manual_only').length,
    errorCount: perCreatorResults.filter((r) => r.status === 'error').length,
    addedTotal,
    results: perCreatorResults.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN')),
  };

  appendSyncLog(summary);
  return summary;
}

export async function addManualUpdate(creator, payload) {
  const url = String(payload.url || '').trim();
  let title = String(payload.title || '').trim();
  let excerpt = String(payload.excerpt || '').trim();
  let thumbnail = String(payload.thumbnail || '').trim();

  if (url && (!title || !excerpt)) {
    const meta = await fetchMetadataFromUrl(url);
    if (!title && meta.title) title = meta.title;
    if (!excerpt && meta.excerpt) excerpt = meta.excerpt;
    if (!thumbnail && meta.thumbnail) thumbnail = meta.thumbnail;
  }

  if (!title) {
    throw new Error('请填写动态标题，或提供可自动识别标题的公开链接');
  }

  const finalUrl = url || creator.profileUrl;
  const publishedAt = payload.publishedAt
    ? new Date(payload.publishedAt).toISOString()
    : new Date().toISOString();

  const analysis = analyzeUpdateLocally({
    title,
    excerpt,
    creatorName: creator.name,
    platform: creator.platform,
  });

  if (payload.category) {
    analysis.category = payload.category;
  }

  const record = {
    id: hashId(`${creator.slug}::manual::${finalUrl}::${Date.now()}`),
    creatorSlug: creator.slug,
    platform: creator.platform,
    sourceType: 'manual_clip',
    title,
    url: finalUrl,
    publishedAt,
    fetchedAt: new Date().toISOString(),
    thumbnail,
    rawExcerpt: excerpt,
    analysis,
    isRead: false,
    isStarred: Boolean(payload.isStarred),
    userNote: String(payload.userNote || '').trim(),
  };

  const existing = getUpdates();
  saveUpdates([record, ...existing]);
  return record;
}
