export type Platform = 'youtube' | 'x' | 'substack' | 'github';

export interface SecondaryLink {
  label: string;
  url: string;
}

export interface ContentPillar {
  topic: string;
  share: number;
  note: string;
}

export interface SyncSource {
  type: string;
  channelId?: string;
  feedUrl: string;
  rsshubRoute?: string;
  sourceLabel: string;
}

export interface CreatorAnalytics {
  totalUpdates: number;
  unreadCount: number;
  starredCount: number;
  latestUpdateAt: string | null;
  observedAvgGapDays: number | null;
  categoryBreakdown: Array<{ category: string; count: number; ratio: number }>;
  topEntities: Array<{ entity: string; count: number }>;
}

export interface PostChapter {
  time: string;
  label: string;
}

export interface PostRefLink {
  label: string;
  url: string;
}

export interface UpdateAnalysis {
  category: string;
  contentKind?: string;
  displayTitle?: string;
  versionTag?: string;
  kicker?: string;
  oneLiner: string;
  bulletPoints?: string[];
  chapters?: PostChapter[];
  refLinks?: PostRefLink[];
  cleanExcerpt?: string;
  keyEntities: string[];
  whyWatch: string;
  analyzedBy: string;
}

export interface UpdateTranslation {
  titleZh: string;
  summaryZh: string;
  descriptionZh: string;
  transcriptZh: string;
  hasTranscript: boolean;
  provider: string;
  translatedAt: string;
}

export interface CreatorUpdate {
  id: string;
  creatorSlug: string;
  platform: Platform;
  sourceType: string;
  title: string;
  url: string;
  publishedAt: string;
  fetchedAt: string;
  thumbnail: string;
  rawExcerpt: string;
  analysis: UpdateAnalysis;
  translation?: UpdateTranslation;
  isRead: boolean;
  isStarred: boolean;
  userNote: string;
}

export interface Creator {
  slug: string;
  name: string;
  englishName: string;
  platform: Platform;
  handle: string;
  profileUrl: string;
  secondaryLinks: SecondaryLink[];
  tier: string;
  cadence: string;
  language: string;
  primaryRole: string;
  editorialThesis: string;
  signatureStyle: string;
  bestFor: string;
  contentPillars: ContentPillar[];
  watchPoints: string[];
  representativeWorks: string[];
  syncSource: SyncSource;
  notes: string;
  analytics?: CreatorAnalytics;
  latestUpdate?: CreatorUpdate | null;
}

export interface SyncLogItem {
  slug: string;
  name: string;
  platform: Platform;
  status: 'ok' | 'manual_only' | 'error';
  fetched?: number;
  added: number;
  message: string;
}

export interface SyncSummary {
  id: string;
  startedAt: string;
  finishedAt: string;
  scope: string;
  checkedCount: number;
  okCount: number;
  manualCount: number;
  errorCount: number;
  addedTotal: number;
  results: SyncLogItem[];
}

export interface Settings {
  rsshubBaseUrl: string;
  maxItemsPerCreator: number;
  dailyBriefingHour: string;
}

export interface OverviewResponse {
  stats: {
    creatorCount: number;
    updateCount: number;
    recent7dCount: number;
    unreadCount: number;
    starredCount: number;
    autoSyncCount: number;
    platformCounts: Record<Platform, number>;
  };
  categoryBreakdown: Array<{ category: string; count: number }>;
  latestSync: SyncSummary | null;
  syncHistory: SyncSummary[];
  creators: Creator[];
  recentUpdates: CreatorUpdate[];
  settings: Settings;
}
