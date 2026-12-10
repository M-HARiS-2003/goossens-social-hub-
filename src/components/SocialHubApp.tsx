'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import {
  COPY,
  type Locale,
  type LocalMediaItem,
  type LocalScheduledPost,
  type ViewId,
} from '@/lib/i18n';
import type { BufferChannelInfo, PostAnalyticsItem } from '@/lib/publishers/types';
import { AnalyticsView } from './AnalyticsView';
import { BufferConnectorDrawer } from './BufferConnectorDrawer';
import { type ComposerScope, ComposerView } from './ComposerView';
import { MediaView } from './MediaView';
import { PlanningView } from './PlanningView';
import { Sidebar } from './Sidebar';

async function safeJson<T>(res: Response): Promise<T & { _rawError?: string }> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T & { _rawError?: string };
  } catch {
    return {
      _rawError: `HTTP ${res.status}: ${text.replace(/<[^>]+>/g, ' ').trim().slice(0, 140)}`,
    } as T & { _rawError?: string };
  }
}

export function SocialHubApp() {
  const [locale, setLocale] = useState<Locale>('nl');
  const [activeView, setActiveView] = useState<ViewId>('compose');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [planningMode, setPlanningMode] = useState<'list' | 'calendar'>('list');
  const [planningFilter, setPlanningFilter] = useState<'all' | 'scheduled' | 'draft'>('all');
  const [connectorOpen, setConnectorOpen] = useState(false);

  // Channel connection status
  const [bufferConfigured, setBufferConfigured] = useState(false);
  const [bufferChannels, setBufferChannels] = useState<BufferChannelInfo[]>([]);
  const [bufferError, setBufferError] = useState<string | undefined>(undefined);
  const [bufferLoading, setBufferLoading] = useState(false);

  // Cached Analytics state (0ms tab switch after first load)
  const [analyticsLoaded, setAnalyticsLoaded] = useState(false);
  const [analyticsConfigured, setAnalyticsConfigured] = useState(false);
  const [analyticsPosts, setAnalyticsPosts] = useState<PostAnalyticsItem[]>([]);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | undefined>(undefined);

  // Media & Scheduled posts state
  const [mediaItems, setMediaItems] = useState<LocalMediaItem[]>([]);
  const [uploadingMediaLibrary, setUploadingMediaLibrary] = useState(false);
  const [mediaTargetScope, setMediaTargetScope] = useState<ComposerScope>('shared');
  const [pendingMediaAttachment, setPendingMediaAttachment] = useState<{
    scope: ComposerScope;
    item: LocalMediaItem;
  } | null>(null);
  const [posts, setPosts] = useState<LocalScheduledPost[]>([]);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState<LocalScheduledPost | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(id);
  }, [toast]);

  const loadSupabaseData = useCallback(async () => {
    try {
      const [mediaRes, postsRes] = await Promise.all([
        fetch('/api/media', { cache: 'no-store' }),
        fetch('/api/posts', { cache: 'no-store' }),
      ]);
      const mediaJson = await safeJson<{
        configured?: boolean;
        items?: LocalMediaItem[];
      }>(mediaRes);
      const postsJson = await safeJson<{
        configured?: boolean;
        posts?: LocalScheduledPost[];
      }>(postsRes);
      if (mediaJson.configured) setMediaItems(mediaJson.items || []);
      if (postsJson.configured) setPosts(postsJson.posts || []);
    } catch {
      // Keep empty state if env is not yet configured
    }
  }, []);

  const refreshBufferStatus = useCallback(async () => {
    setBufferLoading(true);
    setBufferError(undefined);
    try {
      const res = await fetch('/api/buffer/status', { cache: 'no-store' });
      const data = await safeJson<{
        configured?: boolean;
        channels?: BufferChannelInfo[];
        error?: string;
      }>(res);
      setBufferConfigured(Boolean(data.configured));
      setBufferChannels(data.channels || []);
      setBufferError(data.error || data._rawError);
    } catch (err) {
      setBufferError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setBufferLoading(false);
    }
  }, []);

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    setAnalyticsError(undefined);
    try {
      const res = await fetch('/api/buffer/analytics', { cache: 'no-store' });
      const data = await safeJson<{
        configured?: boolean;
        posts?: PostAnalyticsItem[];
        error?: string;
      }>(res);
      setAnalyticsConfigured(Boolean(data.configured));
      setAnalyticsPosts(data.posts || []);
      setAnalyticsError(data.error || data._rawError);
      setAnalyticsLoaded(true);
    } catch (err) {
      setAnalyticsError(err instanceof Error ? err.message : 'Failed to fetch analytics');
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshBufferStatus();
    void loadSupabaseData();
  }, [refreshBufferStatus, loadSupabaseData]);

  useEffect(() => {
    if (activeView === 'analytics' && !analyticsLoaded && !analyticsLoading) {
      void loadAnalytics();
    }
  }, [activeView, analyticsLoaded, analyticsLoading, loadAnalytics]);

  async function uploadSingleFileToSupabase(file: File): Promise<LocalMediaItem | null> {
    const machineRef = file.name.replace(/\.[^.]+$/, '');
    const mimeType = file.type || 'application/octet-stream';

    // Direct browser -> Storage signed URL (bypasses 4.5 MB serverless limit)
    const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
    const supabaseAnon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();

    if (supabaseUrl && supabaseAnon) {
      try {
        const presignRes = await fetch('/api/media/presign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            mimeType,
            fileSizeBytes: file.size,
          }),
        });

        const presignData = await safeJson<{
          token?: string;
          storagePath?: string;
          publicUrl?: string;
          error?: string;
        }>(presignRes);

        if (
          !presignRes.ok ||
          !presignData.token ||
          !presignData.storagePath ||
          !presignData.publicUrl
        ) {
          throw new Error(presignData.error || presignData._rawError || 'Presign failed');
        }

        const client = createClient(supabaseUrl, supabaseAnon, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { error: uploadError } = await client.storage
          .from('social-media')
          .uploadToSignedUrl(presignData.storagePath, presignData.token, file, {
            contentType: mimeType,
          });

        if (uploadError) {
          throw new Error(uploadError.message);
        }

        const regRes = await fetch('/api/media', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            storagePath: presignData.storagePath,
            publicUrl: presignData.publicUrl,
            mimeType,
            fileSizeBytes: file.size,
            machineRef,
          }),
        });
        const regData = await safeJson<{
          item?: LocalMediaItem;
          error?: string;
        }>(regRes);

        if (!regRes.ok || !regData.item) {
          throw new Error(regData.error || regData._rawError || 'Upload failed');
        }

        setMediaItems((prev) => [regData.item!, ...prev]);
        showToast(locale === 'nl' ? 'Bestand geüpload.' : 'Uploaded.');
        return regData.item;
      } catch (err) {
        if (file.size >= 4 * 1024 * 1024) {
          showToast(err instanceof Error ? err.message : 'Large file upload failed.');
          return null;
        }
      }
    }

    // Small-file multipart fallback (< 4 MB)
    const form = new FormData();
    form.append('file', file);
    form.append('machineRef', machineRef);

    try {
      const res = await fetch('/api/media', { method: 'POST', body: form });
      const data = await safeJson<{
        configured?: boolean;
        item?: LocalMediaItem;
        error?: string;
      }>(res);

      if (!res.ok || !data.item) {
        showToast(
          data.error ||
            data._rawError ||
            (locale === 'nl' ? 'Upload mislukt.' : 'Upload failed.')
        );
        return null;
      }

      setMediaItems((prev) => [data.item!, ...prev]);
      showToast(locale === 'nl' ? 'Bestand geüpload.' : 'Uploaded.');
      return data.item;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed');
      return null;
    }
  }

  async function handleUploadMediaFiles(files: FileList) {
    setUploadingMediaLibrary(true);
    try {
      let uploadedCount = 0;
      for (const file of Array.from(files)) {
        const item = await uploadSingleFileToSupabase(file);
        if (item) uploadedCount += 1;
      }
      if (uploadedCount > 1) {
        showToast(
          locale === 'nl'
            ? `${uploadedCount} bestanden geüpload.`
            : `${uploadedCount} files uploaded.`
        );
      }
    } finally {
      setUploadingMediaLibrary(false);
    }
  }

  async function handleDeleteMedia(id: string) {
    const prevItems = mediaItems;
    setMediaItems((cur) => cur.filter((m) => m.id !== id));

    try {
      const res = await fetch(`/api/media?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        setMediaItems(prevItems);
        showToast(locale === 'nl' ? 'Verwijderen mislukt.' : 'Delete failed.');
      }
    } catch {
      setMediaItems(prevItems);
      showToast(locale === 'nl' ? 'Verwijderen mislukt.' : 'Delete failed.');
    }
  }

  async function handleSavePost(
    post: LocalScheduledPost,
    mode: 'draft' | 'schedule' | 'now'
  ): Promise<boolean> {
    const firstMediaType = post.platforms[0]?.mediaType || 'none';

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: post.title,
          mediaType: firstMediaType,
          mediaUrls: post.mediaUrls || [],
          mediaLabel: post.mediaLabel,
          platforms: post.platforms,
          mode,
          scheduledAt: post.scheduledAt,
        }),
      });

      const data = await safeJson<{
        post?: LocalScheduledPost;
        error?: string;
        results?: Array<{ platform: string; success: boolean; errorMessage?: string }>;
      }>(res);

      if (!res.ok || !data.post) {
        showToast(data.error || data._rawError || 'Failed to save post.');
        return false;
      }

      setPosts((prev) => [data.post!, ...prev]);
      setActiveView('planning');

      if (mode === 'now') {
        const failed = (data.results || []).filter((r) => !r.success);
        if (failed.length === 0) {
          showToast(locale === 'nl' ? 'Gepubliceerd!' : 'Published!');
          if (analyticsLoaded) void loadAnalytics();
        } else {
          showToast(
            `${failed.map((f) => `${f.platform}: ${f.errorMessage}`).join(' | ')}`
          );
        }
      } else {
        showToast(
          mode === 'draft'
            ? locale === 'nl'
              ? 'Concept opgeslagen.'
              : 'Draft saved.'
            : locale === 'nl'
            ? 'Bericht ingepland.'
            : 'Post scheduled.'
        );
      }
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Request failed');
      return false;
    }
  }

  async function handleDispatchPost(id: string, onlyFailed: boolean) {
    setDispatchingId(id);
    try {
      const res = await fetch(`/api/posts/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ onlyFailed }),
      });
      const data = await safeJson<{
        post?: { id: string };
        results?: Array<{ platform: string; success: boolean; errorMessage?: string }>;
        error?: string;
      }>(res);
      if (!res.ok || !data.post) {
        showToast(data.error || data._rawError || 'Dispatch failed.');
        return;
      }

      await loadSupabaseData();
      if (analyticsLoaded) void loadAnalytics();
      const failed = (data.results || []).filter((r) => !r.success);
      if (failed.length === 0) {
        showToast(locale === 'nl' ? 'Verzonden!' : 'Sent!');
      } else {
        showToast(failed.map((f) => `${f.platform}: ${f.errorMessage}`).join(' | '));
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Dispatch error');
    } finally {
      setDispatchingId(null);
    }
  }

  async function handleReschedulePost(id: string, scheduledAtIso: string) {
    try {
      const res = await fetch(`/api/posts/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scheduledAt: scheduledAtIso }),
      });
      const data = await safeJson<{ post?: { id: string }; error?: string }>(res);
      if (!res.ok || !data.post) {
        showToast(data.error || data._rawError || 'Failed to update schedule.');
        return;
      }
      await loadSupabaseData();
      showToast(locale === 'nl' ? 'Planningstijd bijgewerkt.' : 'Schedule time updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reschedule failed');
    }
  }

  async function handleDeletePost(id: string) {
    const prevPosts = posts;
    setPosts((cur) => cur.filter((p) => p.id !== id));
    try {
      const res = await fetch(`/api/posts/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        setPosts(prevPosts);
        showToast(locale === 'nl' ? 'Verwijderen mislukt.' : 'Delete failed.');
      }
    } catch {
      setPosts(prevPosts);
      showToast(locale === 'nl' ? 'Verwijderen mislukt.' : 'Delete failed.');
    }
  }

  function handleEditDraft(post: LocalScheduledPost) {
    setEditingDraft(post);
    setActiveView('compose');
    showToast(
      locale === 'nl'
        ? `Concept "${post.title}" geopend.`
        : `Opened draft "${post.title}".`
    );
  }

  const clearEditingDraft = useCallback(() => {
    setEditingDraft(null);
  }, []);

  const clearPendingMedia = useCallback(() => {
    setPendingMediaAttachment(null);
  }, []);

  const handleSelectNav = useCallback(
    (
      view: ViewId,
      opts?: { planningMode?: 'list' | 'calendar'; planningFilter?: 'all' | 'scheduled' | 'draft' }
    ) => {
      setActiveView(view);
      if (opts?.planningMode) setPlanningMode(opts.planningMode);
      if (opts?.planningFilter) setPlanningFilter(opts.planningFilter);
    },
    []
  );

  const draftCount = useMemo(
    () => posts.filter((p) => p.status === 'draft').length,
    [posts]
  );

  const breadcrumbTitle = useMemo(() => {
    const nav = COPY[locale].nav;
    if (activeView === 'compose') return nav.compose;
    if (activeView === 'media') return nav.media;
    if (activeView === 'analytics') return nav.analytics;
    if (planningMode === 'calendar') return `${nav.planning} · ${COPY[locale].planning.calendar}`;
    if (planningFilter === 'draft') return `${nav.planning} · ${COPY[locale].planning.groups.draft}`;
    return nav.planning;
  }, [activeView, locale, planningMode, planningFilter]);

  return (
    <div className="min-h-screen flex text-[#0F172A]">
      <Sidebar
        isOpen={sidebarOpen}
        locale={locale}
        activeView={activeView}
        planningMode={planningMode}
        planningFilter={planningFilter}
        onSelectNav={handleSelectNav}
        bufferConfigured={bufferConfigured}
        onOpenConnector={() => setConnectorOpen(true)}
        planCount={posts.length}
        draftCount={draftCount}
        mediaCount={mediaItems.length}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Full Dark Header (#0E0F12) */}
        <header className="md:hidden bg-[#0E0F12] text-white px-4 py-3 border-b border-[#1F222A] flex items-center justify-between gap-3 sticky top-0 z-20 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/goossens-logo-white.png"
            alt="Goossens Heftrucks"
            className="h-7 w-auto object-contain"
          />

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex rounded-lg bg-[#15171E] p-0.5 border border-[#262A36]">
              <button
                type="button"
                onClick={() => setLocale('nl')}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                  locale === 'nl' ? 'bg-[#D94E00] text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                NL
              </button>
              <button
                type="button"
                onClick={() => setLocale('en')}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                  locale === 'en' ? 'bg-[#D94E00] text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </header>

        {/* Desktop Slim h-14 Sticky Frosted Top Bar */}
        <header className="hidden md:flex h-14 bg-white/75 backdrop-blur-xl border-b border-[#DDE5EE]/80 px-6 items-center justify-between gap-3 sticky top-0 z-20 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              className="p-1.5 rounded-lg text-[#52637A] hover:bg-[#E8F1F6] hover:text-[#0F172A] transition-all active:scale-95 cursor-pointer"
            >
              {sidebarOpen ? (
                <PanelLeftClose className="w-[18px] h-[18px]" strokeWidth={1.5} />
              ) : (
                <PanelLeftOpen className="w-[18px] h-[18px]" strokeWidth={1.5} />
              )}
            </button>

            <div className="flex items-center gap-2 text-[13px] text-[#52637A] min-w-0">
              <span className="truncate">Goossens Heftrucks</span>
              <span>/</span>
              <span className="font-semibold text-[#0F172A] truncate">{breadcrumbTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex rounded-lg bg-[#E8F1F6]/90 p-0.5 border border-[#D5E2EC]">
              <button
                type="button"
                onClick={() => setLocale('nl')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all active:scale-95 cursor-pointer ${
                  locale === 'nl'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#52637A] hover:text-[#0F172A]'
                }`}
              >
                NL
              </button>
              <button
                type="button"
                onClick={() => setLocale('en')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all active:scale-95 cursor-pointer ${
                  locale === 'en'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#52637A] hover:text-[#0F172A]'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 pb-24 md:pb-12 max-w-[1260px] w-full mx-auto">
          {/* Keep ComposerView mounted so switching to Media Library & back never loses work */}
          <div className={activeView === 'compose' ? 'animate-view-enter' : 'hidden'}>
            <ComposerView
              locale={locale}
              initialDraft={editingDraft}
              onClearDraft={clearEditingDraft}
              pendingMediaAttachment={pendingMediaAttachment}
              onConsumePendingMedia={clearPendingMedia}
              onUploadSingleFile={uploadSingleFileToSupabase}
              onOpenMediaForScope={(scope) => {
                setMediaTargetScope(scope);
                setActiveView('media');
              }}
              onSavePost={handleSavePost}
              onToast={showToast}
            />
          </div>

          {activeView === 'planning' && (
            <div key="planning" className="animate-view-enter">
              <PlanningView
                locale={locale}
                posts={posts}
                dispatchingId={dispatchingId}
                mode={planningMode}
                onModeChange={setPlanningMode}
                statusFilter={planningFilter}
                onStatusFilterChange={setPlanningFilter}
                onDeletePost={(id) => void handleDeletePost(id)}
                onDispatchPost={(id, onlyFailed) => void handleDispatchPost(id, onlyFailed)}
                onReschedulePost={handleReschedulePost}
                onEditDraft={handleEditDraft}
              />
            </div>
          )}

          {activeView === 'media' && (
            <div key="media" className="animate-view-enter">
              <MediaView
                locale={locale}
                items={mediaItems}
                uploading={uploadingMediaLibrary}
                onUploadFiles={(files) => void handleUploadMediaFiles(files)}
                onDeleteItem={(id) => void handleDeleteMedia(id)}
                onUseItem={(item) => {
                  setPendingMediaAttachment({ scope: mediaTargetScope, item });
                  setActiveView('compose');
                }}
              />
            </div>
          )}

          {activeView === 'analytics' && (
            <div key="analytics" className="animate-view-enter">
              <AnalyticsView
                locale={locale}
                configured={analyticsConfigured}
                posts={analyticsPosts}
                loading={analyticsLoading}
                error={analyticsError}
                onRefresh={() => void loadAnalytics()}
                onOpenConnector={() => setConnectorOpen(true)}
              />
            </div>
          )}
        </main>
      </div>

      <BufferConnectorDrawer
        open={connectorOpen}
        locale={locale}
        configured={bufferConfigured}
        channels={bufferChannels}
        error={bufferError}
        loading={bufferLoading}
        onRefresh={() => void refreshBufferStatus()}
        onClose={() => setConnectorOpen(false)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-panel-pop fixed right-5 bottom-20 md:bottom-6 z-50 bg-[#14161F]/95 backdrop-blur-md text-white px-4 py-3 rounded-xl border border-white/10 shadow-xl text-sm font-medium max-w-sm flex items-center gap-2.5"
        >
          <span className="h-2 w-2 rounded-full bg-[#D94E00] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
