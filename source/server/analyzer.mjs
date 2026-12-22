// Structured content analysis engine for AI creator updates.
// Works 100% locally with deterministic bilingual analysis, and optionally
// enriches takeaways with Gemini if GEMINI_API_KEY is configured in the environment.

const CATEGORY_RULES = [
  {
    category: 'Agent 与工作流',
    keywords: [
      'agent', 'mcp', 'workflow', 'claude code', 'codex', 'cursor', 'automation',
      'skill', 'openclaw', 'copilot', '智能体', '工作流', '自动化', '代理', '多智能体',
    ],
    signal: '关注其任务拆解链路、工具编排边界与可复用的工程模板',
  },
  {
    category: '提示词与交互',
    keywords: [
      'prompt', 'system prompt', 'instruction', 'vibe coding', 'interface', 'card',
      '提示词', '汉语新解', '结构化', '卡片', '交互', '白话',
    ],
    signal: '重点拆解提示词的约束结构、输出格式控制与可迁移范式',
  },
  {
    category: '模型与基准',
    keywords: [
      'deepseek', 'gpt', 'claude', 'gemini', 'llama', 'qwen', 'o1', 'o3', 'benchmark',
      'reasoning', 'model', 'release', 'eval', '发布', '大模型', '评测', '基准', '推理',
    ],
    signal: '对比新模型在真实任务中的能力跃迁、推理成本与适用边界',
  },
  {
    category: '论文与原理',
    keywords: [
      'paper', 'arxiv', 'transformer', 'attention', 'diffusion', 'architecture',
      'pretraining', 'rlhf', 'alignment', '论文', '原理', '算法', '训练', '机制',
    ],
    signal: '提炼论文的核心假设、实验增量与离工程落地的真实距离',
  },
  {
    category: '工程与开源',
    keywords: [
      'github', 'open source', 'repo', 'pushed', 'released', 'python', 'sqlite',
      'datasette', 'local', 'ollama', 'vllm', 'cli', '开源', '代码', '部署', '本地',
    ],
    signal: '评估开源仓库的架构清晰度、依赖门槛与直接集成到本地环境的价值',
  },
  {
    category: '工具与多模态',
    keywords: [
      'video', 'image', 'audio', 'voice', 'midjourney', 'sora', 'veo', 'seedance',
      'notebooklm', 'design', 'ppt', 'multimodal', '视频', '生图', '多模态', '工具', '剪辑',
    ],
    signal: '考察工具在真实创作管线中的可控性、一致性与替代人工环节的效率',
  },
  {
    category: '产业与组织',
    keywords: [
      'organization', 'company', 'startup', 'yc', 'y combinator', 'enterprise',
      'strategy', 'work', 'education', 'business', 'product', '行业', '商业', '组织', '产品', '趋势',
    ],
    signal: '捕捉技术变化背后的组织适配摩擦、产品范式转移与商业信号',
  },
];

const ENTITY_LIST = [
  'OpenAI', 'Anthropic', 'Claude', 'Claude Code', 'Gemini', 'DeepSeek', 'GPT-5', 'GPT-4o',
  'Llama', 'Qwen', 'Mistral', 'Grok', 'Cursor', 'Codex', 'MCP', 'NotebookLM', 'Datasette',
  'Midjourney', 'Sora', 'Veo', 'Seedance', 'Hugging Face', 'PyTorch', 'Ollama', 'GitHub',
  'Y Combinator', 'LangGraph', 'Next.js', 'Python', 'SQLite', 'RAG', 'Agent', 'Prompt',
];

export function decodeHtmlEntities(input = '') {
  return String(input)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      if (code >= 0xd800 && code <= 0xdfff) return '';
      try {
        return String.fromCodePoint(code);
      } catch {
        return '';
      }
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      if (code >= 0xd800 && code <= 0xdfff) return '';
      try {
        return String.fromCodePoint(code);
      } catch {
        return '';
      }
    })
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&hellip;/g, '…')
    .replace(/&lsquo;|&rsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    // Strip stray lone UTF-16 surrogates, private-use broken glyph chars, and orphan variation selectors
    .replace(/[\uD800-\uDFFF\uE000-\uF8FF]/g, '')
    .replace(/(^|\s)[\uFE0E\uFE0F\u200D]+/g, '$1')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function extractEntities(text) {
  const found = [];
  const lower = text.toLowerCase();
  for (const entity of ENTITY_LIST) {
    if (lower.includes(entity.toLowerCase())) {
      found.push(entity);
    }
    if (found.length >= 4) break;
  }
  return found;
}

export function classifyUpdate(title = '', excerpt = '') {
  const combined = `${title} ${excerpt}`.toLowerCase();
  let best = {
    category: '模型与基准',
    score: 0,
    signal: '关注该条动态对当前 AI 工具链或认知框架带来的增量变化',
  };

  for (const rule of CATEGORY_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (combined.includes(kw)) {
        score += title.toLowerCase().includes(kw) ? 3 : 1;
      }
    }
    if (score > best.score) {
      best = { category: rule.category, score, signal: rule.signal };
    }
  }
  return best;
}

const PROMO_LINE_RE =
  /^(join my newsletter|subscribe|follow me|my links|sponsor|sponsored by|check out|get my|watch next|sign up|business inquiries|patreon|discord|forward future|come hang out while i explore|no script\.|no predetermined destination|bring your questions|your weekly listens from|want to learn|limited time|use code|coupon|free trial|intuitive ai academy|learn llms intuitively|we just added a brand new|full changelog|new contributors|website:|attestations:|macos\/ios:|linux:|windows:|docker:|sha256|checksums)/i;

const PROMO_SUBSTRING_RE =
  /(my links|newsletter for regular|forward future|limited time code|50% off|use promo code|business inquiries|patreon\.com|x:\s*$|instagram:|tiktok:|youtube\.com\/@|subscribe to|part of the lenny’s podcast network|part of the lenny's podcast network|apple silicon \(arm64\)|ubuntu x64 \(cpu\)|s390x \(cpu\)|xcframework|attestations\/|book a free|free audit|needs an upgrade or maintenance)/i;

function stripGitHubBuildMatrix(text = '') {
  const cutMarkers = [
    /\bWebsite:\s*https?:\/\//i,
    /\bAttestations:\s*https?:\/\//i,
    /\bmacOS\/iOS:/i,
    /\bUbuntu x64 \(CPU\)/i,
    /\*\*Full Changelog\*\*/i,
    /\bFull Changelog:/i,
    /\bSHA256\b/i,
    /\bChecksums\b/i,
    /\bAssets\s+\d+\b/i,
  ];
  let out = String(text || '');
  for (const re of cutMarkers) {
    const idx = out.search(re);
    if (idx > 0) {
      out = out.slice(0, idx);
    }
  }
  return out.trim();
}

function extractChapters(raw = '') {
  const chapters = [];
  const re = /(?:^|\s)(\d{1,2}:\d{2}(?::\d{2})?)\s*[-–—:|]?\s*([^\n\r]{3,72})/g;
  let m;
  while ((m = re.exec(raw)) !== null && chapters.length < 10) {
    const time = m[1];
    const label = m[2]
      .replace(/https?:\/\/\S+/gi, '')
      .replace(/\s+\d{1,2}:\d{2}(?::\d{2})?.*$/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (label.length >= 2 && !PROMO_SUBSTRING_RE.test(label)) {
      chapters.push({ time, label });
    }
  }
  return chapters;
}

function extractRefLinks(raw = '') {
  const matches = String(raw || '').match(/https?:\/\/[^\s<>"')\]}]+/gi) || [];
  const seen = new Set();
  const links = [];
  for (const rawUrl of matches) {
    const url = rawUrl.replace(/[.,;:!?]+$/, '');
    if (seen.has(url)) continue;
    if (/attestations\/|patreon\.com|discord\.gg|twitter\.com\/intent|instagram\.com|tiktok\.com|bit\.ly/i.test(url)) {
      continue;
    }
    seen.add(url);
    try {
      const host = new URL(url).hostname.replace(/^www\./, '');
      links.push({ label: host, url });
    } catch {
      // skip invalid url
    }
    if (links.length >= 5) break;
  }
  return links;
}

function cleanBodyText(raw = '', platform = '') {
  let text = decodeHtmlEntities(raw);
  text = text.replace(/^Listen now\s*\|\s*/i, '');
  text = text.replace(/^Read more\s*\|\s*/i, '');
  // Strip trailing "Tags: ..." metadata from blog/quote RSS
  text = text.replace(/\s*(?:—\s*[^.!?\n]{2,40})?\bTags:\s*[^\n]*$/i, '');
  if (platform === 'github') {
    text = stripGitHubBuildMatrix(text);
  }
  // Remove inline URLs (including truncated "https:" at excerpt tail) for clean prose
  text = text.replace(/https?:\/\/\S+/gi, ' ').replace(/\bhttps?:\s*$/gi, '');
  // Remove leading promo/discount pitches glued onto the start of YouTube descriptions
  text = text.replace(
    /^.{0,260}?(?:yearly plan|monthly plan|free trial|promo code\s*"[^"]+"|limited time code\s*"[^"]+"|\d+%\s*off)\s*/i,
    ''
  );
  // Split into lines; if a single line contains multiple sentences, filter promo sentences individually
  const rawLines = text
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const keptLines = [];
  for (const line of rawLines) {
    if (PROMO_LINE_RE.test(line)) {
      // Check if real content follows the first promo sentence on the same line
      const parts = line.split(/(?<=[。！？.!?])\s+/);
      const nonPromo = parts.filter((s) => !PROMO_LINE_RE.test(s) && !PROMO_SUBSTRING_RE.test(s));
      if (nonPromo.length > 0) keptLines.push(nonPromo.join(' '));
      continue;
    }
    if (PROMO_SUBSTRING_RE.test(line)) {
      const parts = line.split(/(?<=[。！？.!?])\s+/);
      const nonPromo = parts.filter((s) => !PROMO_LINE_RE.test(s) && !PROMO_SUBSTRING_RE.test(s));
      if (nonPromo.length > 0) keptLines.push(nonPromo.join(' '));
      continue;
    }
    keptLines.push(line);
  }

  return keptLines.join('\n').trim();
}

function extractKeyPoints(cleanText = '', platform = '') {
  if (!cleanText) return [];
  const candidates = [];

  // Prefer explicit bullet lines or distinct paragraphs first
  const rawLines = cleanText
    .split('\n')
    .map((l) => l.replace(/^[-*•·]\s*/, '').trim())
    .filter((l) => l.length >= 16);

  if (rawLines.length >= 2) {
    for (const line of rawLines) {
      if (PROMO_LINE_RE.test(line) || PROMO_SUBSTRING_RE.test(line)) continue;
      if (/^\d{1,2}:\d{2}/.test(line)) continue;
      candidates.push(line);
    }
  } else {
    // Split single paragraph into sentences
    const sentences = cleanText
      .split(/(?<=[。！？.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 18)
      .filter((s) => !PROMO_LINE_RE.test(s) && !PROMO_SUBSTRING_RE.test(s));
    candidates.push(...sentences);
  }

  const unique = [];
  const seen = new Set();
  for (const item of candidates) {
    const cleaned = item
      .replace(/^(?:[-–—|•·]+)\s*/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned.length < 16) continue;
    const norm = cleaned.toLowerCase().slice(0, 60);
    if (seen.has(norm)) continue;
    seen.add(norm);
    unique.push(cleaned.length > 180 ? `${cleaned.slice(0, 178)}…` : cleaned);
    if (unique.length >= (platform === 'github' ? 4 : 3)) break;
  }
  return unique;
}

function buildDisplayTitle(cleanTitle, keyPoints, platform) {
  let t = cleanTitle
    .replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\s]+/gu, '')
    .replace(/^Listen now\s*\|\s*/i, '')
    .trim();

  let versionTag = '';
  let kicker = '';

  const bracketMatch = t.match(/^\[([^\]]{2,20})\]\s*(.+)$/);
  if (bracketMatch) {
    kicker = bracketMatch[1].trim();
    t = bracketMatch[2].trim();
  }

  // GitHub release titles like "b13595" or "v0.14.2" -> pair with first changelog summary
  if (platform === 'github' && /^(?:v?\d+\.\d+[\w.-]*|b\d{3,7}|release[-_ ]?[\w.-]+)$/i.test(t)) {
    versionTag = t;
    if (keyPoints[0]) {
      const lead = keyPoints[0].replace(/\s*\(#\d+\)\s*$/, '').trim();
      const shortLead = lead.length > 88 ? `${lead.slice(0, 86)}…` : lead;
      t = `${versionTag} · ${shortLead}`;
    }
  } else if (platform === 'github') {
    const vMatch = t.match(/\b(v\d+\.\d+[\w.-]*|b\d{4,7})\b/i);
    if (vMatch) versionTag = vMatch[1];
  }

  return { displayTitle: t || cleanTitle, versionTag, kicker };
}

function detectContentKind(platform, cleanTitle, rawExcerpt) {
  if (platform === 'youtube') return '视频';
  if (platform === 'github') return '版本发布';
  if (platform === 'substack') {
    if (/🎙|podcast|listen now|episode/i.test(`${cleanTitle} ${rawExcerpt}`)) return '播客纪要';
    return '深度专栏';
  }
  if (/contributed to|merged |pushed |pull request/i.test(`${cleanTitle} ${rawExcerpt}`)) return '代码动态';
  return '观点动态';
}

export function analyzeUpdateLocally({ title, excerpt, creatorName, platform }) {
  const cleanTitle = decodeHtmlEntities(title).replace(/\s+/g, ' ').trim();
  const rawString = String(excerpt || '');
  const cleanText = cleanBodyText(rawString, platform);
  const { category, signal } = classifyUpdate(cleanTitle, cleanText);
  const keyEntities = extractEntities(`${cleanTitle} ${cleanText}`);

  const chapters = platform === 'youtube' ? extractChapters(rawString) : [];
  const refLinks = extractRefLinks(rawString);
  const keyPoints = extractKeyPoints(cleanText, platform);
  const { displayTitle, versionTag, kicker } = buildDisplayTitle(cleanTitle, keyPoints, platform);
  const contentKind = detectContentKind(platform, cleanTitle, rawString);

  // Pick a genuine, non-redundant one-liner (never robotic filler!)
  const titleNorm = displayTitle.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]/g, '');
  const isRedundantWithTitle = (text) => {
    const norm = String(text || '').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]/g, '');
    if (!norm || !titleNorm) return false;
    return titleNorm.includes(norm.slice(0, 32)) || norm.includes(titleNorm.slice(0, 32));
  };

  // Strip "Title: rest of description" prefix if present in Substack/YouTube excerpts
  const cleanedPoints = keyPoints.map((pt) => {
    const lowerPt = pt.toLowerCase();
    const lowerTitle = cleanTitle.toLowerCase();
    if (lowerTitle.length >= 12 && lowerPt.startsWith(lowerTitle)) {
      const rest = pt.slice(cleanTitle.length).replace(/^[\s:：\-–—|]+/, '').trim();
      if (rest.length >= 16) return rest;
    }
    return pt;
  });

  let oneLiner = '';
  for (const pt of cleanedPoints) {
    if (!isRedundantWithTitle(pt)) {
      oneLiner = pt;
      break;
    }
  }
  if (!oneLiner && cleanText.length >= 24 && !isRedundantWithTitle(cleanText)) {
    oneLiner = cleanText.length > 160 ? `${cleanText.slice(0, 158)}…` : cleanText;
  }

  // Remaining bullets (exclude oneLiner AND anything already absorbed into displayTitle)
  const bulletPoints = cleanedPoints
    .filter((pt) => pt !== oneLiner && !isRedundantWithTitle(pt))
    .slice(0, 4);

  return {
    category,
    contentKind,
    displayTitle,
    versionTag,
    kicker,
    oneLiner,
    bulletPoints,
    chapters,
    refLinks,
    cleanExcerpt: cleanText.slice(0, 1600),
    keyEntities,
    whyWatch: signal,
    analyzedBy: 'local-rules-v4',
    platformHint: platform,
  };
}

export function buildCreatorAnalytics(creator, creatorUpdates) {
  const totalUpdates = creatorUpdates.length;
  const unreadCount = creatorUpdates.filter((u) => !u.isRead).length;
  const starredCount = creatorUpdates.filter((u) => u.isStarred).length;

  const categoryMap = new Map();
  const entityMap = new Map();

  for (const item of creatorUpdates) {
    const cat = item.analysis?.category || '未分类';
    categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);
    for (const ent of item.analysis?.keyEntities || []) {
      entityMap.set(ent, (entityMap.get(ent) || 0) + 1);
    }
  }

  const categoryBreakdown = Array.from(categoryMap.entries())
    .map(([category, count]) => ({
      category,
      count,
      ratio: totalUpdates > 0 ? Math.round((count / totalUpdates) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const topEntities = Array.from(entityMap.entries())
    .map(([entity, count]) => ({ entity, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const sorted = [...creatorUpdates].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  const latestUpdateAt = sorted[0]?.publishedAt || null;

  // Compute observed cadence from real timestamps when at least 2 updates exist
  let observedAvgGapDays = null;
  if (sorted.length >= 2) {
    const newest = new Date(sorted[0].publishedAt).getTime();
    const oldest = new Date(sorted[Math.min(sorted.length - 1, 9)].publishedAt).getTime();
    const spanDays = Math.max(0, (newest - oldest) / (1000 * 60 * 60 * 24));
    const intervals = Math.min(sorted.length - 1, 9);
    if (intervals > 0 && Number.isFinite(spanDays)) {
      observedAvgGapDays = Number((spanDays / intervals).toFixed(1));
    }
  }

  return {
    totalUpdates,
    unreadCount,
    starredCount,
    latestUpdateAt,
    observedAvgGapDays,
    categoryBreakdown,
    topEntities,
  };
}
