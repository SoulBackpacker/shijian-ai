import {readerRoute} from './reader.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCreatorAnalytics } from './analyzer.mjs';
import {
  getCreators,
  getSettings,
  getSyncLogs,
  getUpdates,
  saveCreators,
  saveSettings,
  saveUpdates,
  slugify,
} from './store.mjs';
import { addManualUpdate, resolveYouTubeChannel, syncCreators } from './sync.mjs';
import { isMostlyChinese, translateUpdateRecord } from './translator.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT || 4178);
const HOST = process.env.HOST || '127.0.0.1';
const RAW_BASE = (process.env.RADAR_BASE || '/').trim();
const BASE_PATH = RAW_BASE === '/' ? '/' : `/${RAW_BASE.replace(/^\/+|\/+$/g, '')}/`;
const BASE_PREFIX = BASE_PATH === '/' ? '' : BASE_PATH.slice(0, -1);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('请求体不是有效的 JSON');
  }
}

function enrichCreators(creators, updates) {
  return creators.map((creator) => {
    const mine = updates.filter((u) => u.creatorSlug === creator.slug);
    const analytics = buildCreatorAnalytics(creator, mine);
    const latestUpdate = [...mine].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    )[0] || null;
    return {
      ...creator,
      analytics,
      latestUpdate,
    };
  });
}

function serveStatic(req, res, pathname) {
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('前端尚未构建，请运行 npm run dev 或 npm run build。');
    return;
  }

  let filePath = path.join(DIST_DIR, pathname === '/' ? 'index.html' : pathname);
  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }
  const ext = path.extname(filePath);
  if (ext === '.html') {
    let html = fs.readFileSync(filePath, 'utf8');
    const inject = `<base href="${BASE_PATH}" />\n    <script>window.__BASE_PATH__ = ${JSON.stringify(BASE_PATH)};</script>`;
    html = html.replace('<head>', `<head>\n    ${inject}`);
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache',
    });
    res.end(html);
    return;
  }
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
  let pathname = urlObj.pathname;
  if (BASE_PREFIX && pathname === BASE_PREFIX) {
    res.writeHead(302, { Location: BASE_PATH });
    res.end();
    return;
  }
  if (BASE_PREFIX && pathname.startsWith(`${BASE_PREFIX}/`)) {
    pathname = pathname.slice(BASE_PREFIX.length) || '/';
  }
  const method = req.method || 'GET';

  if (pathname.startsWith('/api/') && method!=='GET' && (req.headers['sec-fetch-site']==='cross-site'||(req.headers.origin && !['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin)))) {
    return sendJson(res,403,{error:'仅允许同源操作'});
  }
  try {
    if (pathname === '/api/reading' || pathname.startsWith('/api/reading/')) {
      return await readerRoute(req,res,pathname,urlObj.searchParams,sendJson);
    }
    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(res, 200, { ok: true, time: new Date().toISOString() });
    }

    if (pathname === '/api/overview' && method === 'GET') {
      const creators = getCreators();
      const updates = getUpdates();
      const syncLogs = getSyncLogs();
      const settings = getSettings();
      const enriched = enrichCreators(creators, updates);

      const now = Date.now();
      const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
      const recent7d = updates.filter((u) => now - new Date(u.publishedAt).getTime() <= sevenDaysMs);

      const platformCounts = {
        youtube: creators.filter((c) => c.platform === 'youtube').length,
        x: creators.filter((c) => c.platform === 'x').length,
        substack: creators.filter((c) => c.platform === 'substack').length,
        github: creators.filter((c) => c.platform === 'github').length,
      };

      const categoryTotals = new Map();
      for (const u of updates) {
        const cat = u.analysis?.category || '未分类';
        categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + 1);
      }

      return sendJson(res, 200, {
        stats: {
          creatorCount: creators.length,
          updateCount: updates.length,
          recent7dCount: recent7d.length,
          unreadCount: updates.filter((u) => !u.isRead).length,
          starredCount: updates.filter((u) => u.isStarred).length,
          autoSyncCount: creators.filter((c) => Boolean(c.syncSource?.feedUrl)).length,
          platformCounts,
        },
        categoryBreakdown: Array.from(categoryTotals.entries())
          .map(([category, count]) => ({ category, count }))
          .sort((a, b) => b.count - a.count),
        latestSync: syncLogs[0] || null,
        syncHistory: syncLogs.slice(0, 8),
        creators: enriched,
        recentUpdates: updates.slice(0, 30),
        settings,
      });
    }

    if (pathname === '/api/creators' && method === 'GET') {
      const creators = getCreators();
      const updates = getUpdates();
      return sendJson(res, 200, { creators: enrichCreators(creators, updates) });
    }

    if (pathname === '/api/creators' && method === 'POST') {
      const body = await readBody(req);
      const name = String(body.name || '').trim();
      const platform = body.platform;
      if (!name) return sendJson(res, 400, { error: '请填写博主名称' });
      if (!['youtube', 'x', 'substack', 'github'].includes(platform)) {
        return sendJson(res, 400, { error: '平台必须为 youtube、x、substack 或 github' });
      }

      const creators = getCreators();
      let slug = slugify(body.slug || body.englishName || name);
      if (creators.some((c) => c.slug === slug)) {
        slug = `${slug}-${Date.now().toString().slice(-4)}`;
      }

      let syncSource = {
        type: body.feedUrl
          ? platform === 'youtube'
            ? 'youtube_rss'
            : platform === 'github'
              ? 'github_releases'
              : 'rss'
          : 'manual',
        feedUrl: String(body.feedUrl || '').trim(),
        rsshubRoute: String(body.rsshubRoute || '').trim(),
        sourceLabel: body.feedUrl ? '自定义 RSS 源' : '主页直达 + 手动收录',
      };

      let profileUrl = String(body.profileUrl || '').trim();
      if (platform === 'github' && !syncSource.feedUrl && (profileUrl || body.handle)) {
        const repoMatch = (profileUrl || body.handle).match(/([a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+)/);
        if (repoMatch) {
          const repo = repoMatch[1].replace(/\.git$/, '');
          syncSource = {
            type: 'github_releases',
            feedUrl: `https://github.com/${repo}/releases.atom`,
            sourceLabel: 'GitHub Releases 官方 Atom',
          };
          if (!profileUrl) profileUrl = `https://github.com/${repo}`;
        }
      }
      if (platform === 'substack' && !syncSource.feedUrl && profileUrl) {
        const cleanBase = profileUrl.replace(/\/+$/, '');
        syncSource = {
          type: 'rss',
          feedUrl: `${cleanBase}/feed`,
          sourceLabel: 'Substack 官方 RSS',
        };
      }
      if (platform === 'youtube' && !syncSource.feedUrl && (profileUrl || body.handle)) {
        try {
          const resolved = await resolveYouTubeChannel(profileUrl || body.handle);
          syncSource = {
            type: 'youtube_rss',
            channelId: resolved.channelId,
            feedUrl: resolved.feedUrl,
            sourceLabel: 'YouTube 官方 Atom 源',
          };
          if (!profileUrl) profileUrl = resolved.profileUrl;
        } catch {
          // Keep manual fallback if unreachable
        }
      }

      const newCreator = {
        slug,
        name,
        englishName: String(body.englishName || name).trim(),
        platform,
        handle: String(body.handle || name).trim(),
        profileUrl:
          profileUrl ||
          (platform === 'x'
            ? `https://x.com/${String(body.handle || name).replace(/^@/, '')}`
            : platform === 'youtube'
              ? `https://www.youtube.com/${String(body.handle || name).startsWith('@') ? body.handle : `@${name}`}`
              : `https://www.xiaohongshu.com/search_result?keyword=${encodeURIComponent(name)}`),
        secondaryLinks: Array.isArray(body.secondaryLinks) ? body.secondaryLinks : [],
        tier: body.tier || '一线实操',
        cadence: body.cadence || '周更',
        language: body.language || (platform === 'xiaohongshu' ? 'ZH' : 'EN'),
        primaryRole: String(body.primaryRole || 'AI 领域创作者').trim(),
        editorialThesis: String(
          body.editorialThesis || '已收录至个人 AI 情报索引，可持续追踪其近期主题分布与核心输出。'
        ).trim(),
        signatureStyle: String(body.signatureStyle || '待结合近期动态补充风格观察').trim(),
        bestFor: String(body.bestFor || '关注该细分方向的 AI 学习者与实践者').trim(),
        contentPillars:
          Array.isArray(body.contentPillars) && body.contentPillars.length > 0
            ? body.contentPillars
            : [
                { topic: '核心关注方向', share: 60, note: '随同步动态自动累积主题分布' },
                { topic: '延伸实践与工具', share: 40, note: '可在主页随时补充编辑部观察' },
              ],
        watchPoints:
          Array.isArray(body.watchPoints) && body.watchPoints.length > 0
            ? body.watchPoints
            : ['持续追踪近期更新频率与代表性议题变化'],
        representativeWorks: Array.isArray(body.representativeWorks) ? body.representativeWorks : [],
        syncSource,
        notes: String(body.notes || '').trim(),
      };

      saveCreators([newCreator, ...creators]);

      let syncResult = null;
      if (newCreator.syncSource.feedUrl) {
        syncResult = await syncCreators([newCreator.slug]);
      }

      return sendJson(res, 201, { creator: newCreator, syncResult });
    }

    const creatorMatch = pathname.match(/^\/api\/creators\/([^/]+)$/);
    if (creatorMatch) {
      const slug = decodeURIComponent(creatorMatch[1]);
      const creators = getCreators();
      const idx = creators.findIndex((c) => c.slug === slug);
      if (idx === -1) return sendJson(res, 404, { error: '未找到该博主档案' });

      if (method === 'GET') {
        const updates = getUpdates().filter((u) => u.creatorSlug === slug);
        const analytics = buildCreatorAnalytics(creators[idx], updates);
        return sendJson(res, 200, {
          creator: { ...creators[idx], analytics },
          updates,
        });
      }

      if (method === 'PATCH') {
        const body = await readBody(req);
        const current = creators[idx];
        const updated = {
          ...current,
          name: body.name !== undefined ? String(body.name).trim() || current.name : current.name,
          tier: body.tier !== undefined ? body.tier : current.tier,
          cadence: body.cadence !== undefined ? body.cadence : current.cadence,
          primaryRole: body.primaryRole !== undefined ? String(body.primaryRole) : current.primaryRole,
          editorialThesis:
            body.editorialThesis !== undefined ? String(body.editorialThesis) : current.editorialThesis,
          signatureStyle:
            body.signatureStyle !== undefined ? String(body.signatureStyle) : current.signatureStyle,
          bestFor: body.bestFor !== undefined ? String(body.bestFor) : current.bestFor,
          notes: body.notes !== undefined ? String(body.notes) : current.notes,
          profileUrl: body.profileUrl !== undefined ? String(body.profileUrl).trim() : current.profileUrl,
          watchPoints: Array.isArray(body.watchPoints) ? body.watchPoints : current.watchPoints,
          syncSource: body.syncSource ? { ...current.syncSource, ...body.syncSource } : current.syncSource,
        };
        creators[idx] = updated;
        saveCreators(creators);
        return sendJson(res, 200, { creator: updated });
      }

      if (method === 'DELETE') {
        const remaining = creators.filter((c) => c.slug !== slug);
        saveCreators(remaining);
        const remainingUpdates = getUpdates().filter((u) => u.creatorSlug !== slug);
        saveUpdates(remainingUpdates);
        return sendJson(res, 200, { deleted: slug });
      }
    }

    const creatorSyncMatch = pathname.match(/^\/api\/creators\/([^/]+)\/sync$/);
    if (creatorSyncMatch && method === 'POST') {
      const slug = decodeURIComponent(creatorSyncMatch[1]);
      const summary = await syncCreators([slug]);
      return sendJson(res, 200, summary);
    }

    const creatorUpdatesMatch = pathname.match(/^\/api\/creators\/([^/]+)\/updates$/);
    if (creatorUpdatesMatch && method === 'POST') {
      const slug = decodeURIComponent(creatorUpdatesMatch[1]);
      const creator = getCreators().find((c) => c.slug === slug);
      if (!creator) return sendJson(res, 404, { error: '未找到该博主档案' });
      const body = await readBody(req);
      const record = await addManualUpdate(creator, body);
      return sendJson(res, 201, { update: record });
    }

    if (pathname === '/api/updates' && method === 'GET') {
      const updates = getUpdates();
      const creatorsMap = new Map(getCreators().map((c) => [c.slug, c]));
      const platform = urlObj.searchParams.get('platform') || '';
      const creator = urlObj.searchParams.get('creator') || '';
      const category = urlObj.searchParams.get('category') || '';
      const q = (urlObj.searchParams.get('q') || '').trim().toLowerCase();
      const starred = urlObj.searchParams.get('starred') === '1';
      const unread = urlObj.searchParams.get('unread') === '1';

      const filtered = updates
        .filter((u) => (!platform || platform === 'all' ? true : u.platform === platform))
        .filter((u) => (!creator ? true : u.creatorSlug === creator))
        .filter((u) => (!category || category === 'all' ? true : u.analysis?.category === category))
        .filter((u) => (starred ? u.isStarred : true))
        .filter((u) => (unread ? !u.isRead : true))
        .filter((u) => {
          if (!q) return true;
          const creatorName = creatorsMap.get(u.creatorSlug)?.name || '';
          const haystack = `${u.title} ${u.rawExcerpt} ${u.analysis?.oneLiner || ''} ${creatorName} ${(u.analysis?.keyEntities || []).join(' ')}`.toLowerCase();
          return haystack.includes(q);
        });

      return sendJson(res, 200, { total: filtered.length, updates: filtered });
    }

    const updateMatch = pathname.match(/^\/api\/updates\/([^/]+)$/);
    if (updateMatch) {
      const id = decodeURIComponent(updateMatch[1]);
      const updates = getUpdates();
      const idx = updates.findIndex((u) => u.id === id);
      if (idx === -1) return sendJson(res, 404, { error: '未找到该条更新记录' });

      if (method === 'PATCH') {
        const body = await readBody(req);
        const current = updates[idx];
        updates[idx] = {
          ...current,
          isRead: body.isRead !== undefined ? Boolean(body.isRead) : current.isRead,
          isStarred: body.isStarred !== undefined ? Boolean(body.isStarred) : current.isStarred,
          userNote: body.userNote !== undefined ? String(body.userNote) : current.userNote,
        };
        saveUpdates(updates);
        return sendJson(res, 200, { update: updates[idx] });
      }

      if (method === 'DELETE') {
        saveUpdates(updates.filter((u) => u.id !== id));
        return sendJson(res, 200, { deleted: id });
      }
    }

    const translateMatch = pathname.match(/^\/api\/updates\/([^/]+)\/translate$/);
    if (translateMatch && method === 'POST') {
      const id = decodeURIComponent(translateMatch[1]);
      const body = await readBody(req);
      const updates = getUpdates();
      const idx = updates.findIndex((u) => u.id === id);
      if (idx === -1) return sendJson(res, 404, { error: '未找到该条更新记录' });

      const current = updates[idx];
      if (current.translation && !body.force && (!body.includeTranscript || current.translation.hasTranscript)) {
        return sendJson(res, 200, { update: current, cached: true });
      }

      const translation = await translateUpdateRecord(current, {
        includeTranscript: body.includeTranscript !== false,
      });
      updates[idx] = { ...current, translation };
      saveUpdates(updates);
      return sendJson(res, 200, { update: updates[idx], cached: false });
    }

    if (pathname === '/api/translate-batch' && method === 'POST') {
      const body = await readBody(req);
      const limit = Math.min(20, Math.max(1, Number(body.limit) || 12));
      const creatorSlug = body.creatorSlug || '';
      const updates = getUpdates();
      const candidates = updates
        .filter((u) => (!creatorSlug ? true : u.creatorSlug === creatorSlug))
        .filter((u) => !u.translation?.titleZh && !isMostlyChinese(u.title))
        .slice(0, limit);

      let translatedCount = 0;
      const byId = new Map(updates.map((u) => [u.id, u]));

      for (const item of candidates) {
        try {
          const translation = await translateUpdateRecord(item, { includeTranscript: false });
          byId.set(item.id, { ...item, translation });
          translatedCount += 1;
        } catch {
          // Skip individual item failure
        }
      }

      const merged = saveUpdates(Array.from(byId.values()));
      return sendJson(res, 200, { translatedCount, total: merged.length });
    }

    if (pathname === '/api/sync' && method === 'POST') {
      const summary = await syncCreators(null);
      return sendJson(res, 200, summary);
    }

    if (pathname === '/api/resolve-youtube' && method === 'POST') {
      const body = await readBody(req);
      const resolved = await resolveYouTubeChannel(body.input);
      return sendJson(res, 200, resolved);
    }

    if (pathname === '/api/settings' && method === 'GET') {
      return sendJson(res, 200, { settings: getSettings() });
    }

    if (pathname === '/api/settings' && method === 'PATCH') {
      const body = await readBody(req);
      const next = saveSettings({
        rsshubBaseUrl: body.rsshubBaseUrl !== undefined ? String(body.rsshubBaseUrl).trim() : undefined,
        maxItemsPerCreator:
          body.maxItemsPerCreator !== undefined ? Math.min(30, Math.max(3, Number(body.maxItemsPerCreator) || 12)) : undefined,
      });
      return sendJson(res, 200, { settings: next });
    }

    if (pathname.startsWith('/api/')) {
      return sendJson(res, 404, { error: 'API 路径不存在' });
    }

    serveStatic(req, res, pathname);
  } catch (err) {
    sendJson(res, 500, { error: err?.message || '服务器处理失败' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[ai-creator-radar] server listening on http://${HOST}:${PORT}${BASE_PATH}`);
});
