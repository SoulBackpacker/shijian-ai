import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeUpdateLocally } from './analyzer.mjs';
import { SEED_CREATORS } from './seed-creators.mjs';

let migratedAnalysisV2 = false;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = process.env.RADAR_DATA_DIR
  ? path.resolve(process.env.RADAR_DATA_DIR)
  : path.resolve(__dirname, '../data');

const FILES = {
  creators: path.join(DATA_DIR, 'creators.json'),
  updates: path.join(DATA_DIR, 'updates.json'),
  settings: path.join(DATA_DIR, 'settings.json'),
  syncLog: path.join(DATA_DIR, 'sync-log.json'),
};

const DEFAULT_SETTINGS = {
  rsshubBaseUrl: '',
  maxItemsPerCreator: 12,
  dailyBriefingHour: '08:30',
};

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJson(filePath, fallback) {
  ensureDir();
  if (!fs.existsSync(filePath)) {
    writeJson(filePath, fallback);
    return structuredClone(fallback);
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return structuredClone(fallback);
  }
}

function writeJson(filePath, value) {
  ensureDir();
  const tmp = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

export function getCreators() {
  return readJson(FILES.creators, SEED_CREATORS);
}

export function saveCreators(creators) {
  writeJson(FILES.creators, creators);
  return creators;
}

export function getUpdates() {
  if(!fs.existsSync(FILES.updates)){
    const rows=JSON.parse(fs.readFileSync(new URL('../public/dispatches.json',import.meta.url),'utf8'));
    const initial=rows.map(row=>({...row,fetchedAt:row.publishedAt,thumbnail:'',isStarred:false,isRead:false,userNote:''}));
    readJson(FILES.updates,initial);
  }
  const updates = readJson(FILES.updates, []);
  if (!migratedAnalysisV2 && updates.length > 0) {
    migratedAnalysisV2 = true;
    const needsUpgrade = updates.some((u) => u.analysis?.analyzedBy !== 'local-rules-v4');
    if (needsUpgrade) {
      const creators = getCreators();
      const nameBySlug = new Map(creators.map((c) => [c.slug, c.name]));
      const upgraded = updates.map((u) => {
        if (u.analysis?.analyzedBy === 'local-rules-v4') return u;
        const fresh = analyzeUpdateLocally({
          title: u.title,
          excerpt: u.rawExcerpt,
          creatorName: nameBySlug.get(u.creatorSlug) || u.creatorSlug,
          platform: u.platform,
        });
        return {
          ...u,
          analysis: {
            ...fresh,
            category: u.sourceType === 'manual_clip' && u.analysis?.category ? u.analysis.category : fresh.category,
          },
        };
      });
      saveUpdates(upgraded);
      return upgraded;
    }
  }
  return updates;
}

export function saveUpdates(updates) {
  const sorted = [...updates].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );
  writeJson(FILES.updates, sorted);
  return sorted;
}

export function getSettings() {
  return { ...DEFAULT_SETTINGS, ...readJson(FILES.settings, DEFAULT_SETTINGS) };
}

export function saveSettings(patch) {
  const next = { ...getSettings(), ...patch };
  writeJson(FILES.settings, next);
  return next;
}

export function getSyncLogs() {
  return readJson(FILES.syncLog, []);
}

export function appendSyncLog(entry) {
  const logs = getSyncLogs();
  const next = [entry, ...logs].slice(0, 30);
  writeJson(FILES.syncLog, next);
  return entry;
}

export function slugify(input) {
  const base = String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `creator-${Date.now()}`;
}
