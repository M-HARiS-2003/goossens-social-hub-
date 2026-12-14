'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import {
  COPY,
  type Locale,
  type LocalMediaItem,
  type LocalScheduledPost,
  type ViewId,
} from '@/lib/i18n';
import type { BufferChannelInfo, PostAnalyticsItem } from '@/lib/publishers/types';
import type {
  ServiceRequestItem,
  ServiceRequestStatus,
} from '@/lib/service-requests/types';
import { AnalyticsView } from './AnalyticsView';
import { BufferConnectorDrawer } from './BufferConnectorDrawer';
import {
  getMediaRule,
  type ComposerScope,
  type MediaPickerContext,
} from '@/lib/media-rules';
import { ComposerView } from './ComposerView';
import { type ActiveUploadState } from './FileUploadProgressCard';
import { MachinesQrView } from './MachinesQrView';
import { MediaView } from './MediaView';
import { PlanningView } from './PlanningView';
import { Sidebar } from './Sidebar';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastNotification {
  id: number;
  tone: ToastTone;
  message: string;
}

function inferMimeType(file: File): string {
  if (file.type && file.type.trim().length > 0) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return 'application/octet-stream';
}

function putFileWithProgress(
  signedUrl: string,
  file: File,
  contentType: string,
  onProgress?: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', signedUrl);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.setRequestHeader('x-upsert', 'false');

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        const pct = Math.min(92, Math.max(8, Math.round((evt.loaded / evt.total) * 86) + 6));
        onProgress?.(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(94);
        resolve();
      } else {
        reject(new Error(`Storage upload failed (HTTP ${xhr.status}).`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading file.'));
    xhr.onabort = () => reject(new Error('Upload canceled.'));
    xhr.send(file);
  });
}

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
  const [workspace, setWorkspace] = useState<'social' | 'machines'>('social');
  const [qrTab, setQrTab] = useState<'submissions' | 'qr'>('submissions');
  const [activeView, setActiveView] = useState<ViewId>('compose');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [planningMode, setPlanningMode] = useState<'list' | 'calendar'>('list');
  const [planningFilter, setPlanningFilter] = useState<'all' | 'scheduled' | 'draft'>('all');
  const [connectorOpen, setConnectorOpen] = useState(false);

  // Module 2 (Machines & QR) service requests state
  const [serviceRequests, setServiceRequests] = useState<ServiceRequestItem[]>([]);
  const [serviceRequestsLoading, setServiceRequestsLoading] = useState(false);
  const [serviceRequestsStorageMode, setServiceRequestsStorageMode] = useState<'supabase' | 'local'>('local');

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
  const [mediaUploadState, setMediaUploadState] = useState<ActiveUploadState | null>(null);
  const [mediaPickerContext, setMediaPickerContext] = useState<MediaPickerContext>({
    scope: 'shared',
    rule: getMediaRule('shared', undefined, { linkedinEnabled: true }),
    existingIds: [],
  });
  const [pendingMediaAttachment, setPendingMediaAttachment] = useState<{
    scope: ComposerScope;
    items: LocalMediaItem[];
  } | null>(null);
  const [posts, setPosts] = useState<LocalScheduledPost[]>([]);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState<LocalScheduledPost | null>(null);
  const [toast, setToast] = useState<ToastNotification | null>(null);
  const toastSeqRef = useRef(0);

  const showToast = useCallback((msg: string, tone?: ToastTone) => {
    const inferred: ToastTone =
      tone ||
      (/fail|error|mislukt|missing|vereist|maximaal|kies/i.test(msg) ? 'error' : 'info');
    toastSeqRef.current += 1;
    setToast({ id: toastSeqRef.current, tone: inferred, message: msg });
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

  const loadServiceRequests = useCallback(async () => {
    setServiceRequestsLoading(true);
    try {
      const res = await fetch('/api/service-requests', { cache: 'no-store' });
      const data = await safeJson<{
        items?: ServiceRequestItem[];
        storageMode?: 'supabase' | 'local';
      }>(res);
      if (Array.isArray(data.items)) {
        setServiceRequests(data.items);
      }
      if (data.storageMode === 'supabase' || data.storageMode === 'local') {
        setServiceRequestsStorageMode(data.storageMode);
      }
    } catch {
      // Keep current requests on transient network error
    } finally {
      setServiceRequestsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshBufferStatus();
    void loadSupabaseData();
    void loadServiceRequests();
  }, [refreshBufferStatus, loadSupabaseData, loadServiceRequests]);

  useEffect(() => {
    if (workspace === 'machines') {
      void loadServiceRequests();
    }
  }, [workspace, loadServiceRequests]);

  useEffect(() => {
    document.documentElement.lang = locale === 'nl' ? 'nl-BE' : 'en';
  }, [locale]);

  useEffect(() => {
    if (activeView === 'analytics' && !analyticsLoaded && !analyticsLoading) {
      void loadAnalytics();
    }
  }, [activeView, analyticsLoaded, analyticsLoading, loadAnalytics]);

  async function uploadSingleFileToSupabase(
    file: File,
    onProgress?: (pct: number) => void
  ): Promise<LocalMediaItem | null> {
    const machineRef = file.name.replace(/\.[^.]+$/, '');
    const mimeType = inferMimeType(file);

    // Direct browser -> Storage signed URL (bypasses 4.5 MB serverless limit + streams real XHR progress)
    try {
      onProgress?.(6);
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
        signedUrl?: string;
        token?: string;
        storagePath?: string;
        publicUrl?: string;
        error?: string;
      }>(presignRes);

      if (
        !presignRes.ok ||
        !presignData.signedUrl ||
        !presignData.storagePath ||
        !presignData.publicUrl
      ) {
        throw new Error(presignData.error || presignData._rawError || 'Presign failed');
      }

      onProgress?.(12);
      await putFileWithProgress(presignData.signedUrl, file, mimeType, onProgress);

      onProgress?.(96);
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

      onProgress?.(100);
      setMediaItems((prev) => [regData.item!, ...prev]);
      showToast(
        locale === 'nl'
          ? `"${file.name}" geüpload.`
          : `"${file.name}" uploaded.`,
        'success'
      );
      return regData.item;
    } catch (err) {
      if (file.size >= 4 * 1024 * 1024) {
        showToast(
          err instanceof Error ? err.message : 'Large file upload failed.',
          'error'
        );
        return null;
      }
    }

    // Small-file multipart fallback (< 4 MB)
    const form = new FormData();
    form.append('file', file);
    form.append('machineRef', machineRef);

    try {
      onProgress?.(45);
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
            (locale === 'nl' ? 'Upload mislukt.' : 'Upload failed.'),
          'error'
        );
        return null;
      }

      onProgress?.(100);
      setMediaItems((prev) => [data.item!, ...prev]);
      showToast(
        locale === 'nl'
          ? `"${file.name}" geüpload.`
          : `"${file.name}" uploaded.`,
        'success'
      );
      return data.item;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
      return null;
    }
  }

  async function handleUploadMediaFiles(files: FileList) {
    setUploadingMediaLibrary(true);
    let uploadedCount = 0;
    try {
      for (const file of Array.from(files)) {
        const mime = inferMimeType(file);
        const fileKind: ActiveUploadState['fileKind'] = mime.startsWith('video/')
          ? 'video'
          : mime === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
          ? 'document'
          : 'image';
        const sizeLabel = `${(file.size / (1024 * 1024)).toFixed(1)} MB`;

        setMediaUploadState({
          filename: file.name,
          sizeLabel,
          progress: 6,
          status: 'uploading',
          fileKind,
        });

        const item = await uploadSingleFileToSupabase(file, (pct) => {
          setMediaUploadState((prev) =>
            prev ? { ...prev, progress: pct } : prev
          );
        });

        if (item) {
          uploadedCount += 1;
          setMediaUploadState({
            filename: file.name,
            sizeLabel,
            progress: 100,
            status: 'done',
            fileKind,
          });
          await new Promise((r) => setTimeout(r, 650));
        } else {
          setMediaUploadState({
            filename: file.name,
            sizeLabel,
            progress: 100,
            status: 'error',
            fileKind,
          });
          await new Promise((r) => setTimeout(r, 850));
        }
      }
      if (uploadedCount > 1) {
        showToast(
          locale === 'nl'
            ? `${uploadedCount} bestanden geüpload.`
            : `${uploadedCount} files uploaded.`,
          'success'
        );
      }
    } finally {
      setUploadingMediaLibrary(false);
      setMediaUploadState(null);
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
        showToast(data.error || data._rawError || 'Failed to save post.', 'error');
        return false;
      }

      setPosts((prev) => [data.post!, ...prev]);
      setActiveView('planning');

      if (mode === 'now') {
        const failed = (data.results || []).filter((r) => !r.success);
        if (failed.length === 0) {
          showToast(locale === 'nl' ? 'Bericht gepubliceerd!' : 'Post published!', 'success');
          if (analyticsLoaded) void loadAnalytics();
        } else {
          showToast(
            `${failed.map((f) => `${f.platform}: ${f.errorMessage}`).join(' | ')}`,
            'error'
          );
        }
      } else {
        showToast(
          mode === 'draft'
            ? locale === 'nl'
              ? 'Concept opgeslagen.'
              : 'Draft saved.'
            : locale === 'nl'
            ? 'Bericht ingepland!'
            : 'Post scheduled!',
          'success'
        );
      }
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Request failed', 'error');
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
        showToast(data.error || data._rawError || 'Dispatch failed.', 'error');
        return;
      }

      await loadSupabaseData();
      if (analyticsLoaded) void loadAnalytics();
      const failed = (data.results || []).filter((r) => !r.success);
      if (failed.length === 0) {
        showToast(locale === 'nl' ? 'Bericht verzonden!' : 'Post sent!', 'success');
      } else {
        showToast(failed.map((f) => `${f.platform}: ${f.errorMessage}`).join(' | '), 'error');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Dispatch error', 'error');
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
        showToast(data.error || data._rawError || 'Failed to update schedule.', 'error');
        return;
      }
      await loadSupabaseData();
      showToast(locale === 'nl' ? 'Planningstijd bijgewerkt.' : 'Schedule time updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reschedule failed', 'error');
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

  async function handleUpdateServiceStatus(id: string, status: ServiceRequestStatus) {
    try {
      const res = await fetch(`/api/service-requests/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await safeJson<{ item?: ServiceRequestItem; error?: string }>(res);
      if (!res.ok || !data.item) {
        throw new Error(data.error || data._rawError || 'Update failed');
      }
      setServiceRequests((prev) =>
        prev.map((item) => (item.id === id ? data.item! : item))
      );
      showToast(locale === 'nl' ? 'Status bijgewerkt.' : 'Status updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed', 'error');
    }
  }

  async function handleDeleteServiceRequest(id: string) {
    const prev = serviceRequests;
    setServiceRequests((cur) => cur.filter((r) => r.id !== id));
    try {
      const res = await fetch(`/api/service-requests/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        setServiceRequests(prev);
        showToast(locale === 'nl' ? 'Verwijderen mislukt.' : 'Delete failed.', 'error');
        return;
      }
      showToast(locale === 'nl' ? 'Melding verwijderd.' : 'Submission deleted.', 'info');
    } catch {
      setServiceRequests(prev);
      showToast(locale === 'nl' ? 'Verwijderen mislukt.' : 'Delete failed.', 'error');
    }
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
    if (workspace === 'machines') {
      return qrTab === 'qr'
        ? locale === 'nl'
          ? 'Machines & QR · QR-code'
          : 'Machines & QR · QR Code'
        : locale === 'nl'
        ? 'Machines & QR · Meldingen'
        : 'Machines & QR · Submissions';
    }
    const nav = COPY[locale].nav;
    if (activeView === 'compose') return nav.compose;
    if (activeView === 'media') return nav.media;
    if (activeView === 'analytics') return nav.analytics;
    if (planningMode === 'calendar') return `${nav.planning} · ${COPY[locale].planning.calendar}`;
    if (planningFilter === 'draft') return `${nav.planning} · ${COPY[locale].planning.groups.draft}`;
    return nav.planning;
  }, [workspace, qrTab, activeView, locale, planningMode, planningFilter]);

  return (
    <div className="min-h-screen flex text-[#0F172A]">
      <Sidebar
        isOpen={sidebarOpen}
        locale={locale}
        workspace={workspace}
        onSelectWorkspace={setWorkspace}
        qrTab={qrTab}
        onSelectQrTab={setQrTab}
        submissionCount={serviceRequests.length}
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
        <header className="md:hidden bg-[#0E0F12] text-white px-4 py-3 border-b border-[#1F222A] flex items-center justify-between gap-2 sticky top-0 z-20 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/goossens-logo-white.png"
            alt="Goossens Heftrucks"
            className="h-7 w-auto object-contain"
          />

          <div className="flex items-center gap-2 shrink-0">
            <div translate="no" className="inline-flex rounded-lg bg-[#15171E] p-0.5 border border-[#262A36]">
              <button
                type="button"
                onClick={() => setWorkspace('social')}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                  workspace === 'social' ? 'bg-[#1F232D] text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                Social
              </button>
              <button
                type="button"
                onClick={() => setWorkspace('machines')}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                  workspace === 'machines' ? 'bg-[#1F232D] text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                QR
              </button>
            </div>

            <div translate="no" className="inline-flex rounded-lg bg-[#15171E] p-0.5 border border-[#262A36]">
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
            <div translate="no" className="inline-flex rounded-lg bg-[#E8F1F6]/90 p-0.5 border border-[#D5E2EC]">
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
          {/* Keep ComposerView mounted so switching to Media Library / Workspace & back never loses work */}
          <div className={workspace === 'social' && activeView === 'compose' ? 'animate-view-enter' : 'hidden'}>
            <ComposerView
              locale={locale}
              initialDraft={editingDraft}
              onClearDraft={clearEditingDraft}
              pendingMediaAttachment={pendingMediaAttachment}
              onConsumePendingMedia={clearPendingMedia}
              onUploadSingleFile={uploadSingleFileToSupabase}
              onComposerContextChange={setMediaPickerContext}
              onOpenMediaForScope={(ctx) => {
                setMediaPickerContext(ctx);
                setActiveView('media');
              }}
              onSavePost={handleSavePost}
              onToast={showToast}
            />
          </div>

          {workspace === 'social' && activeView === 'planning' && (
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

          {workspace === 'social' && activeView === 'media' && (
            <div key="media" className="animate-view-enter">
              <MediaView
                locale={locale}
                items={mediaItems}
                uploading={uploadingMediaLibrary}
                activeUpload={mediaUploadState}
                pickerContext={mediaPickerContext}
                onUploadFiles={(files) => void handleUploadMediaFiles(files)}
                onDeleteItem={(id) => void handleDeleteMedia(id)}
                onCancelPicker={() => setActiveView('compose')}
                onUseItems={(selectedItems) => {
                  if (!selectedItems.length) return;
                  const bounded = mediaPickerContext.rule.allowMultiple
                    ? selectedItems.slice(0, mediaPickerContext.rule.maxItems)
                    : selectedItems.slice(0, 1);
                  setPendingMediaAttachment({
                    scope: mediaPickerContext.scope,
                    items: bounded,
                  });
                  setActiveView('compose');
                }}
              />
            </div>
          )}

          {workspace === 'social' && activeView === 'analytics' && (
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

          {workspace === 'machines' && (
            <div key="machines" className="animate-view-enter">
              <MachinesQrView
                locale={locale}
                activeTab={qrTab}
                onTabChange={setQrTab}
                requests={serviceRequests}
                loading={serviceRequestsLoading}
                storageMode={serviceRequestsStorageMode}
                onRefresh={() => void loadServiceRequests()}
                onUpdateStatus={handleUpdateServiceStatus}
                onDelete={handleDeleteServiceRequest}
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
          key={toast.id}
          role="status"
          aria-live="polite"
          className={`animate-panel-pop fixed top-[66px] left-3 right-3 md:top-[68px] md:left-auto md:right-6 md:w-[390px] z-[60] rounded-2xl bg-white/95 backdrop-blur-xl border shadow-[0_18px_42px_-12px_rgba(15,23,42,0.22)] overflow-hidden ${
            toast.tone === 'error'
              ? 'border-red-200'
              : toast.tone === 'success'
              ? 'border-[#99E2DF]'
              : 'border-[#D5E2EC]'
          }`}
        >
          <div className="p-3.5 flex items-start gap-3">
            <span
              className={`h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 ${
                toast.tone === 'error'
                  ? 'bg-red-50 border-red-200 text-red-600'
                  : toast.tone === 'success'
                  ? 'bg-[#E6F7F7] border-[#99E2DF] text-[#0F766E]'
                  : 'bg-[#EFF6FA] border-[#D5E2EC] text-[#0891B2]'
              }`}
            >
              {toast.tone === 'error' ? (
                <AlertCircle className="h-4 w-4" strokeWidth={1.85} />
              ) : toast.tone === 'success' ? (
                <CheckCircle2 className="h-4 w-4 animate-check-pop" strokeWidth={1.85} />
              ) : (
                <Info className="h-4 w-4" strokeWidth={1.85} />
              )}
            </span>
            <p className="flex-1 text-xs sm:text-sm font-semibold text-[#0F172A] leading-snug pt-1 break-words">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Close notification"
              className="p-1 rounded-lg text-[#52637A] hover:bg-[#E8F1F6] hover:text-[#0F172A] cursor-pointer transition-colors shrink-0"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
          <div className="h-1 w-full bg-[#E8F1F6]">
            <div
              className={`h-full animate-toast-drain ${
                toast.tone === 'error'
                  ? 'bg-red-500'
                  : toast.tone === 'success'
                  ? 'bg-[#0ABAB5]'
                  : 'bg-[#0891B2]'
              }`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
