import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const YT_DLP_PATHS = [
  process.env.YTDLP_PATH,
  '/opt/homebrew/Caskroom/miniconda/base/bin/yt-dlp',
  '/opt/homebrew/bin/yt-dlp',
  '/usr/local/bin/yt-dlp',
  'yt-dlp',
].filter(Boolean);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function findYtDlp() {
  for (const p of YT_DLP_PATHS) {
    if (p === 'yt-dlp' || fs.existsSync(p)) return p;
  }
  return null;
}

export function isMostlyChinese(text = '') {
  const clean = String(text).replace(/\s+/g, '');
  if (!clean) return false;
  const zhCount = (clean.match(/[\u4e00-\u9fa5]/g) || []).length;
  return zhCount / clean.length > 0.35;
}

function splitChunks(text, maxLen = 2200) {
  const lines = String(text || '').split('\n');
  const chunks = [];
  let buf = '';
  for (const line of lines) {
    if ((buf + '\n' + line).length > maxLen && buf) {
      chunks.push(buf.trim());
      buf = line;
    } else {
      buf = buf ? `${buf}\n${line}` : line;
    }
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks;
}

async function translateViaGoogle(chunk) {
  const body = new URLSearchParams({ q: chunk });
  const res = await fetch(
    'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=zh-CN&dt=t',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      },
      body: body.toString(),
      signal: AbortSignal.timeout(12000),
    }
  );
  if (!res.ok) {
    throw new Error(`Google Translate HTTP ${res.status}`);
  }
  const data = await res.json();
  if (!Array.isArray(data?.[0])) {
    throw new Error('Google Translate 返回格式异常');
  }
  return data[0].map((seg) => (Array.isArray(seg) ? seg[0] || '' : '')).join('').trim();
}

async function translateViaMyMemory(chunk) {
  // MyMemory supports ~450 chars per GET safely
  const subChunks = splitChunks(chunk, 420);
  const out = [];
  for (const part of subChunks) {
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(part)}&langpair=en|zh-CN`,
      {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(12000),
      }
    );
    if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
    const data = await res.json();
    const translated = data?.responseData?.translatedText;
    if (!translated) throw new Error('MyMemory 返回为空');
    out.push(translated.trim());
    if (subChunks.length > 1) await sleep(200);
  }
  return out.join('\n');
}

let googleBlockedUntil = 0;

async function translateChunk(chunk) {
  const preferMyMemory =
    process.env.RADAR_TRANSLATE_PROVIDER === 'mymemory' || Date.now() < googleBlockedUntil;
  if (!preferMyMemory) {
    try {
      const res = await translateViaGoogle(chunk);
      return { text: res, provider: 'google-translate' };
    } catch {
      googleBlockedUntil = Date.now() + 10 * 60 * 1000;
      await sleep(200);
    }
  }
  const res = await translateViaMyMemory(chunk);
  return { text: res, provider: 'mymemory' };
}

export async function translateTextToZh(text) {
  const raw = String(text || '').trim();
  if (!raw) return { text: '', provider: 'none' };
  if (isMostlyChinese(raw)) return { text: raw, provider: 'native-zh' };

  const chunks = splitChunks(raw, 2200);
  const translatedParts = [];
  let usedProvider = 'google-translate';

  for (let i = 0; i < chunks.length; i += 1) {
    if (i > 0) await sleep(350);
    const { text: part, provider } = await translateChunk(chunks[i]);
    usedProvider = provider;
    translatedParts.push(part);
  }

  return { text: translatedParts.join('\n\n'), provider: usedProvider };
}

function extractYouTubeId(url = '') {
  const m = String(url).match(
    /(?:youtube\.com\/(?:watch\?.*?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  return m ? m[1] : null;
}

function cleanVideoDescription(desc = '') {
  const lines = String(desc)
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => {
      if (!l) return true;
      if (/^https?:\/\/\S+$/i.test(l)) return false;
      if (
        /^(join my newsletter|follow me|my links|sponsor|patreon|discord|instagram|tiktok|business inquiries|subscribe)/i.test(
          l
        )
      ) {
        return false;
      }
      return true;
    });
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 2200);
}

async function fetchYouTubeDescription(videoUrl) {
  try {
    const res = await fetch(videoUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return '';
    const html = await res.text();
    const m = html.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);
    if (!m) return '';
    const decoded = JSON.parse(`"${m[1]}"`);
    return cleanVideoDescription(decoded);
  } catch {
    return '';
  }
}

function parseVttToSegments(vttText, maxChars = 3000) {
  const lines = String(vttText || '').split(/\r?\n/);
  const blocks = [];
  let currentTime = '';
  let lastLine = '';
  let bucketText = [];
  let bucketStart = '00:00';
  let totalChars = 0;

  function flushBucket() {
    if (bucketText.length === 0) return;
    const joined = bucketText.join(' ').replace(/\s+/g, ' ').trim();
    if (joined) {
      blocks.push(`[${bucketStart}] ${joined}`);
      totalChars += joined.length;
    }
    bucketText = [];
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line === 'WEBVTT' || line.startsWith('Kind:') || line.startsWith('Language:')) {
      continue;
    }
    const timeMatch = line.match(/^(\d{2}):(\d{2}):(\d{2})\.\d+\s+-->/);
    if (timeMatch) {
      const hh = Number(timeMatch[1]);
      const mm = Number(timeMatch[2]);
      const ss = timeMatch[3];
      currentTime =
        hh > 0 ? `${hh}:${String(mm).padStart(2, '0')}:${ss}` : `${String(mm).padStart(2, '0')}:${ss}`;
      if (bucketText.length === 0) bucketStart = currentTime;
      continue;
    }
    if (/^\d+$/.test(line)) continue;

    const clean = line
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, ' ')
      .trim();

    if (!clean || clean === lastLine) continue;
    if (lastLine && (clean.startsWith(lastLine) || lastLine.endsWith(clean))) {
      if (clean.length > lastLine.length && bucketText.length > 0) {
        bucketText[bucketText.length - 1] = clean;
      }
      lastLine = clean;
      continue;
    }

    lastLine = clean;
    bucketText.push(clean);

    if (bucketText.join(' ').length >= 260) {
      flushBucket();
      if (totalChars >= maxChars) break;
    }
  }
  if (totalChars < maxChars) flushBucket();

  return blocks.join('\n');
}

async function fetchYouTubeTranscript(videoUrl) {
  const ytdlp = findYtDlp();
  if (!ytdlp) return '';

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'radar-sub-'));
  const outTpl = path.join(tmpDir, 'sub.%(ext)s');

  try {
    await execFileAsync(
      ytdlp,
      [
        '--skip-download',
        '--write-sub',
        '--write-auto-sub',
        '--sub-lang',
        'en,en-orig,en-US',
        '--sub-format',
        'vtt',
        '--no-warnings',
        '--no-playlist',
        '-o',
        outTpl,
        videoUrl,
      ],
      { timeout: 14000, maxBuffer: 4 * 1024 * 1024 }
    );

    const files = fs.readdirSync(tmpDir).filter((f) => f.endsWith('.vtt'));
    if (files.length === 0) return '';
    const vtt = fs.readFileSync(path.join(tmpDir, files[0]), 'utf8');
    return parseVttToSegments(vtt, 3000);
  } catch {
    return '';
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export async function translateUpdateRecord(update, { includeTranscript = true } = {}) {
  const ytId = extractYouTubeId(update.url);

  let descriptionRaw = update.analysis?.cleanExcerpt || cleanVideoDescription(update.rawExcerpt || '');
  let transcriptRaw = '';

  if (ytId) {
    const [fullDesc, transcript] = await Promise.all([
      fetchYouTubeDescription(update.url),
      includeTranscript ? fetchYouTubeTranscript(update.url) : Promise.resolve(''),
    ]);
    if (fullDesc && fullDesc.length > descriptionRaw.length) {
      descriptionRaw = fullDesc;
    }
    transcriptRaw = transcript;
  }

  const titleSource = update.analysis?.displayTitle || update.title;
  const titleRes = await translateTextToZh(titleSource);
  const summarySource = update.analysis?.oneLiner || descriptionRaw.slice(0, 260) || '';
  const summaryRes = summarySource
    ? await translateTextToZh(summarySource)
    : { text: '', provider: titleRes.provider };

  let descriptionZh = '';
  if (descriptionRaw && descriptionRaw !== summarySource) {
    try {
      await sleep(250);
      descriptionZh = (await translateTextToZh(descriptionRaw)).text;
    } catch {
      descriptionZh = '';
    }
  } else {
    descriptionZh = summaryRes.text;
  }

  let transcriptZh = '';
  if (transcriptRaw) {
    try {
      await sleep(300);
      transcriptZh = (await translateTextToZh(transcriptRaw)).text;
    } catch {
      transcriptZh = '';
    }
  }

  return {
    titleZh: titleRes.text || update.title,
    summaryZh: summaryRes.text,
    descriptionZh,
    transcriptZh,
    hasTranscript: Boolean(transcriptZh),
    provider: titleRes.provider,
    translatedAt: new Date().toISOString(),
  };
}
