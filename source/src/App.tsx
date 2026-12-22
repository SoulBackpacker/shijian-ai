import {StudyReader} from './components/StudyReader';
import {LearnPage} from './pages/LearnPage';
import { ResearchPage } from './pages/ResearchPage';
import { useCallback, useEffect, useState } from 'react';
import { HashRouter, BrowserRouter, Route, Routes } from 'react-router-dom';
import {
  apiFetch,
  deleteUpdate,
  fetchOverview,
  getBasePath,
  patchUpdate,
  translateBatch,
  translateUpdate,
  triggerSyncAll,
} from './api';
import { Layout } from './components/Layout';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import { CreatorDetailPage } from './pages/CreatorDetailPage';
import { CreatorsPage } from './pages/CreatorsPage';
import { FeedPage } from './pages/FeedPage';
import { ManagePage } from './pages/ManagePage';
import { OverviewPage } from './pages/OverviewPage';
import type { CreatorUpdate, OverviewResponse } from './types';

export function App() {
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [allUpdates, setAllUpdates] = useState<CreatorUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [playingUpdateId, setPlayingUpdateId] = useState<string | null>(null);

  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, upRes] = await Promise.all([
        fetchOverview(),
        apiFetch('/api/updates').then((r) => r.json() as Promise<{ updates: CreatorUpdate[] }>),
      ]);
      setOverview(ov);
      setAllUpdates(upRes.updates || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取情报数据失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleSyncAll() {
    setSyncing(true);
    setSyncMessage(null);
    setSyncError(null);
    try {
      const summary = await triggerSyncAll();
      setSyncMessage(
        `同步完成：检查 ${summary.checkedCount} 位博主，直连成功 ${summary.okCount} 个源，本次新增 ${summary.addedTotal} 条动态。`
      );
      await loadAll();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : '同步失败，请稍后重试');
    } finally {
      setSyncing(false);
    }
  }

  async function handleToggleRead(u: CreatorUpdate) {
    const res = await patchUpdate(u.id, { isRead: !u.isRead });
    setAllUpdates((prev) => prev.map((x) => (x.id === u.id ? res.update : x)));
    setOverview((prev) =>
      prev
        ? {
            ...prev,
            recentUpdates: prev.recentUpdates.map((x) => (x.id === u.id ? res.update : x)),
            stats: {
              ...prev.stats,
              unreadCount: prev.stats.unreadCount + (res.update.isRead ? -1 : 1),
            },
          }
        : prev
    );
  }

  async function handleToggleStar(u: CreatorUpdate) {
    const res = await patchUpdate(u.id, { isStarred: !u.isStarred });
    setAllUpdates((prev) => prev.map((x) => (x.id === u.id ? res.update : x)));
    setOverview((prev) =>
      prev
        ? {
            ...prev,
            recentUpdates: prev.recentUpdates.map((x) => (x.id === u.id ? res.update : x)),
            stats: {
              ...prev.stats,
              starredCount: prev.stats.starredCount + (res.update.isStarred ? 1 : -1),
            },
          }
        : prev
    );
  }

  async function handleSaveNote(u: CreatorUpdate, note: string) {
    const res = await patchUpdate(u.id, { userNote: note });
    setAllUpdates((prev) => prev.map((x) => (x.id === u.id ? res.update : x)));
    setOverview((prev) =>
      prev
        ? {
            ...prev,
            recentUpdates: prev.recentUpdates.map((x) => (x.id === u.id ? res.update : x)),
          }
        : prev
    );
  }

  async function handleDeleteUpdate(u: CreatorUpdate) {
    await deleteUpdate(u.id);
    await loadAll();
  }

  async function handleTranslateUpdate(
    u: CreatorUpdate,
    opts?: { force?: boolean; includeTranscript?: boolean }
  ) {
    const res = await translateUpdate(u.id, opts);
    setAllUpdates((prev) => prev.map((x) => (x.id === u.id ? res.update : x)));
    setOverview((prev) =>
      prev
        ? {
            ...prev,
            recentUpdates: prev.recentUpdates.map((x) => (x.id === u.id ? res.update : x)),
          }
        : prev
    );
  }

  async function handleBatchTranslate() {
    setSyncError(null);
    const res = await translateBatch({ limit: 12 });
    setSyncMessage(`已完成外语转中文批量翻译：本次新增翻译 ${res.translatedCount} 条动态。`);
    await loadAll();
  }

  function handlePlayVideo(u: CreatorUpdate) {
    setPlayingUpdateId(u.id);
    if (!u.isRead) {
      handleToggleRead(u);
    }
  }

  const playingUpdate = playingUpdateId
    ? allUpdates.find((x) => x.id === playingUpdateId) || null
    : null;
  const playingCreator = playingUpdate
    ? overview?.creators.find((c) => c.slug === playingUpdate.creatorSlug)
    : undefined;

  const Router=import.meta.env.MODE==="pages"?HashRouter:BrowserRouter;
  const routerBase = getBasePath() || '/';

  return (
    <Router basename={routerBase}>
      <StudyReader/>
      <Layout
        overview={overview}
        allUpdates={allUpdates}
        syncing={syncing}
        onSyncAll={handleSyncAll}
        syncMessage={syncMessage}
        syncError={syncError}
      >
        <Routes>
          <Route
            path="/"
            element={
              <OverviewPage
                data={overview}
                allUpdates={allUpdates}
                loading={loading}
                error={error}
                onRetry={loadAll}
                onPlayVideo={handlePlayVideo}
                onTranslate={handleTranslateUpdate}
                onBatchTranslate={handleBatchTranslate}
                onToggleRead={handleToggleRead}
                onToggleStar={handleToggleStar}
                onSaveNote={handleSaveNote}
              />
            }
          />
          <Route path="/learn" element={<LearnPage/>}/>
          <Route path="/research/:areaId?" element={
            <ResearchPage data={overview} allUpdates={allUpdates} error={error}
              onPlayVideo={handlePlayVideo} onTranslate={handleTranslateUpdate}
              onToggleRead={handleToggleRead} onToggleStar={handleToggleStar} onSaveNote={handleSaveNote}/>
          }/>
          <Route
            path="/feed"
            element={
              <FeedPage
                data={overview}
                allUpdates={allUpdates}
                loading={loading}
                onPlayVideo={handlePlayVideo}
                onTranslate={handleTranslateUpdate}
                onToggleRead={handleToggleRead}
                onToggleStar={handleToggleStar}
                onSaveNote={handleSaveNote}
                onDeleteUpdate={handleDeleteUpdate}
              />
            }
          />
          <Route
            path="/creators"
            element={<CreatorsPage creators={overview?.creators || []} loading={loading} />}
          />
          <Route
            path="/creators/:slug"
            element={
              <CreatorDetailPage
                onDataMutated={loadAll}
                onPlayVideo={handlePlayVideo}
                onTranslate={handleTranslateUpdate}
              />
            }
          />
          <Route
            path="/manage"
            element={<ManagePage data={overview} onRefresh={loadAll} />}
          />
        </Routes>
      </Layout>

      <VideoPlayerModal
        update={playingUpdate}
        creator={playingCreator}
        onClose={() => setPlayingUpdateId(null)}
        onToggleRead={handleToggleRead}
        onToggleStar={handleToggleStar}
        onSaveNote={handleSaveNote}
        onTranslate={handleTranslateUpdate}
      />
    </Router>
  );
}

export default App;
