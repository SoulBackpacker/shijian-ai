import type { Creator, CreatorUpdate, OverviewResponse, Platform, Settings, SyncSummary } from './types';

declare global {
  interface Window {
    __BASE_PATH__?: string;
  }
}

export function getBasePath(): string {
  const raw = (typeof window !== 'undefined' && window.__BASE_PATH__) || '/';
  const normalized = raw.replace(/\/+$/, '');
  return normalized === '' ? '' : normalized;
}

export function apiUrl(path: string): string {
  const base = getBasePath();
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}`;
}

export async function apiFetch(url:string,init?:RequestInit): Promise<Response> {
  if(import.meta.env.MODE==='pages') return (await import('./pages-api.js')).dispatch(url,init);
  return fetch(apiUrl(url),init);
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await apiFetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `请求失败（HTTP ${res.status}）`);
  }
  return data as T;
}

export function fetchOverview() {
  return request<OverviewResponse>('/api/overview');
}

export function fetchCreatorDetail(slug: string) {
  return request<{ creator: Creator; updates: CreatorUpdate[] }>(`/api/creators/${encodeURIComponent(slug)}`);
}

export function triggerSyncAll() {
  return request<SyncSummary>('/api/sync', { method: 'POST' });
}

export function triggerSyncCreator(slug: string) {
  return request<SyncSummary>(`/api/creators/${encodeURIComponent(slug)}/sync`, { method: 'POST' });
}

export function patchUpdate(
  id: string,
  patch: Partial<Pick<CreatorUpdate, 'isRead' | 'isStarred' | 'userNote'>>
) {
  return request<{ update: CreatorUpdate }>(`/api/updates/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export function translateUpdate(
  id: string,
  options?: { force?: boolean; includeTranscript?: boolean }
) {
  return request<{ update: CreatorUpdate; cached: boolean }>(
    `/api/updates/${encodeURIComponent(id)}/translate`,
    {
      method: 'POST',
      body: JSON.stringify(options || {}),
    }
  );
}

export function translateBatch(options?: { limit?: number; creatorSlug?: string }) {
  return request<{ translatedCount: number; total: number }>('/api/translate-batch', {
    method: 'POST',
    body: JSON.stringify(options || {}),
  });
}

export function deleteUpdate(id: string) {
  return request<{ deleted: string }>(`/api/updates/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function addManualCreatorUpdate(
  slug: string,
  payload: {
    title?: string;
    url?: string;
    excerpt?: string;
    category?: string;
    publishedAt?: string;
    userNote?: string;
  }
) {
  return request<{ update: CreatorUpdate }>(`/api/creators/${encodeURIComponent(slug)}/updates`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createCreator(payload: {
  name: string;
  platform: Platform;
  handle: string;
  profileUrl: string;
  feedUrl?: string;
  rsshubRoute?: string;
  tier?: string;
  cadence?: string;
  primaryRole?: string;
  editorialThesis?: string;
  signatureStyle?: string;
  bestFor?: string;
}) {
  return request<{ creator: Creator; syncResult: SyncSummary | null }>('/api/creators', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateCreator(slug: string, patch: Partial<Creator>) {
  return request<{ creator: Creator }>(`/api/creators/${encodeURIComponent(slug)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export function removeCreator(slug: string) {
  return request<{ deleted: string }>(`/api/creators/${encodeURIComponent(slug)}`, {
    method: 'DELETE',
  });
}

export function resolveYouTube(input: string) {
  return request<{ channelId: string; name?: string; profileUrl: string; feedUrl: string }>(
    '/api/resolve-youtube',
    {
      method: 'POST',
      body: JSON.stringify({ input }),
    }
  );
}

export function updateSettings(patch: Partial<Settings>) {
  return request<{ settings: Settings }>('/api/settings', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export function platformLabel(platform: Platform): string {
  if (platform === 'youtube') return 'YouTube';
  if (platform === 'substack') return 'Substack';
  if (platform === 'github') return 'GitHub';
  return 'X';
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '暂无记录';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '暂无记录';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '尚未同步';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '尚未同步';
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day} ${hh}:${mm}`;
}
