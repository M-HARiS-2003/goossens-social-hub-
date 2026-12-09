'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Film,
  Layers,
  Trash2,
} from 'lucide-react';
import { COPY, type Locale, type LocalScheduledPost } from '@/lib/i18n';
import { PlatformIcon } from './PlatformIcon';

interface PlanningViewProps {
  locale: Locale;
  posts: LocalScheduledPost[];
  dispatchingId: string | null;
  mode: 'list' | 'calendar';
  onModeChange: (m: 'list' | 'calendar') => void;
  statusFilter: 'all' | 'scheduled' | 'draft';
  onStatusFilterChange: (f: 'all' | 'scheduled' | 'draft') => void;
  onDeletePost: (id: string) => void;
  onDispatchPost: (id: string, onlyFailed: boolean) => void;
  onReschedulePost: (id: string, scheduledAtIso: string) => Promise<void>;
  onEditDraft: (post: LocalScheduledPost) => void;
}

function formatCountdown(targetIso: string | null, nowMs: number, locale: Locale): string {
  if (!targetIso) return '—';
  const diff = Date.parse(targetIso) - nowMs;
  if (Number.isNaN(diff)) return '—';
  if (diff <= 0) return locale === 'nl' ? 'Klaar om te verzenden' : 'Due now';

  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) return `${days}d ${pad(hours)}h ${pad(mins)}m`;
  return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

function getLocalDateKey(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getLocalTimeDisplay(iso: string | null, locale: Locale): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(locale === 'nl' ? 'nl-BE' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getCoverPreview(post: LocalScheduledPost): {
  kind: 'image' | 'video' | 'document' | 'text';
  url?: string;
  slideCount: number;
} {
  const firstPlatWithSlides = post.platforms.find((p) => p.slides && p.slides.length > 0);
  const slideUrls = firstPlatWithSlides?.slides?.map((s) => s.url).filter(Boolean) || [];
  const allUrls = slideUrls.length > 0 ? slideUrls : post.mediaUrls || [];
  const firstUrl = allUrls[0];
  const mType = firstPlatWithSlides?.mediaType;

  if (!firstUrl) {
    return { kind: 'text', slideCount: 0 };
  }
  const lower = firstUrl.toLowerCase();
  if (mType === 'video' || /\.(mp4|mov|webm)(\?|$)/.test(lower)) {
    return { kind: 'video', url: firstUrl, slideCount: 1 };
  }
  if (mType === 'document' || /\.pdf(\?|$)/.test(lower)) {
    return { kind: 'document', url: firstUrl, slideCount: 1 };
  }
  return { kind: 'image', url: firstUrl, slideCount: Math.max(1, allUrls.length) };
}

function StudioPostCard({
  post,
  locale,
  nowMs,
  dispatchingId,
  onDeletePost,
  onDispatchPost,
  onReschedulePost,
  onEditDraft,
  compact = false,
}: {
  post: LocalScheduledPost;
  locale: Locale;
  nowMs: number;
  dispatchingId: string | null;
  onDeletePost: (id: string) => void;
  onDispatchPost: (id: string, onlyFailed: boolean) => void;
  onReschedulePost: (id: string, scheduledAtIso: string) => Promise<void>;
  onEditDraft: (post: LocalScheduledPost) => void;
  compact?: boolean;
}) {
  const cover = getCoverPreview(post);
  const errorEntries = Object.entries(post.errorLog || {});

  const [editingTime, setEditingTime] = useState(false);
  const [savingTime, setSavingTime] = useState(false);
  const [editDate, setEditDate] = useState(() => {
    const d = post.scheduledAt ? new Date(post.scheduledAt) : new Date(Date.now() + 3600000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  });
  const [editClock, setEditClock] = useState(() => {
    const d = post.scheduledAt ? new Date(post.scheduledAt) : new Date(Date.now() + 3600000);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  const statusMeta = (() => {
    if (post.status === 'published') {
      return {
        dot: 'bg-emerald-500',
        pill: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        label: locale === 'nl' ? 'Gepubliceerd' : 'Published',
      };
    }
    if (post.status === 'partial' || post.status === 'failed') {
      return {
        dot: 'bg-red-500',
        pill: 'bg-red-50 text-red-800 border-red-200',
        label: post.status === 'partial' ? (locale === 'nl' ? 'Gedeeltelijk' : 'Partial') : (locale === 'nl' ? 'Mislukt' : 'Failed'),
      };
    }
    if (post.status === 'scheduled') {
      return {
        dot: 'bg-[#D94E00]',
        pill: 'bg-[#FFF3EC] text-[#B54100] border-orange-200',
        label: locale === 'nl' ? 'Ingepland' : 'Scheduled',
      };
    }
    return {
      dot: 'bg-gray-400',
      pill: 'bg-gray-100 text-gray-700 border-gray-200',
      label: locale === 'nl' ? 'Concept' : 'Draft',
    };
  })();

  async function saveNewSchedule() {
    const iso = new Date(`${editDate}T${editClock}:00`).toISOString();
    setSavingTime(true);
    try {
      await onReschedulePost(post.id, iso);
      setEditingTime(false);
    } finally {
      setSavingTime(false);
    }
  }

  return (
    <div className="card-calm rounded-2xl p-4 flex flex-col justify-between gap-3 hover:-translate-y-0.5 transition-all duration-200">
      {/* Top Row: Platform Logos + Status Pill */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {post.platforms.map((p, idx) => (
            <span
              key={`${p.platform}-${idx}`}
              title={`${p.platform} (${p.postType})`}
              className="inline-flex items-center"
            >
              <PlatformIcon platform={p.platform} size={17} />
            </span>
          ))}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${statusMeta.pill}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
          <span>{statusMeta.label}</span>
        </span>
      </div>

      {/* Square Cover Frame */}
      <div
        className={`relative w-full rounded-xl overflow-hidden bg-[#0E0F12] border border-black/[0.06] ${
          compact ? 'aspect-[4/3]' : 'aspect-square'
        }`}
      >
        {cover.kind === 'image' && cover.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover.url} alt={post.title} className="h-full w-full object-cover" />
        ) : cover.kind === 'video' && cover.url ? (
          <video
            src={cover.url}
            muted
            playsInline
            preload="metadata"
            className="h-full w-full object-cover"
          />
        ) : cover.kind === 'document' ? (
          <div className="h-full w-full flex flex-col items-center justify-center text-white p-4 text-center">
            <FileText className="h-8 w-8 text-[#D94E00] mb-1.5" strokeWidth={1.5} />
            <span className="text-xs font-medium text-gray-200 truncate max-w-full">
              {post.mediaLabel}
            </span>
          </div>
        ) : (
          <div className="h-full w-full bg-[#F3F2EE] text-[#14161F] p-4 flex items-center justify-center text-center text-xs font-medium">
            <span className="line-clamp-4">
              {post.platforms[0]?.caption || post.title}
            </span>
          </div>
        )}

        {/* Live Ticking Countdown Badge */}
        {post.status === 'scheduled' && post.scheduledAt && (
          <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/75 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 tabular-nums backdrop-blur-xs">
            <Clock className="h-3 w-3 text-[#FF7A33]" strokeWidth={1.5} />
            <span>{formatCountdown(post.scheduledAt, nowMs, locale)}</span>
          </div>
        )}

        {/* Slide / Media Type Indicator Pill */}
        <div className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded-lg bg-black/75 text-white text-[11px] font-semibold inline-flex items-center gap-1 backdrop-blur-xs">
          {cover.kind === 'video' ? (
            <>
              <Film className="h-3 w-3 text-[#FF7A33]" strokeWidth={1.5} />
              <span>Video</span>
            </>
          ) : cover.kind === 'document' ? (
            <>
              <FileText className="h-3 w-3 text-[#FF7A33]" strokeWidth={1.5} />
              <span>PDF</span>
            </>
          ) : (
            <>
              <Layers className="h-3 w-3 text-gray-300" strokeWidth={1.5} />
              <span className="tabular-nums">
                {cover.slideCount > 0 ? `${cover.slideCount} slides` : 'Text'}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Title */}
      <div className="text-sm font-bold text-[#14161F] leading-snug line-clamp-2 min-h-[38px]">
        {post.title}
      </div>

      {/* Error Banner if partial/failed */}
      {errorEntries.length > 0 && (
        <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-[11px] text-red-800 space-y-0.5">
          {errorEntries.map(([plat, msg]) => (
            <div key={plat} className="truncate" title={msg}>
              <strong className="capitalize">{plat}:</strong> {msg}
            </div>
          ))}
        </div>
      )}

      {/* Inline Edit Schedule Editor */}
      {editingTime && (
        <div className="p-2.5 rounded-xl bg-[#F3F2EE] border border-black/[0.06] space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="date"
              value={editDate}
              onChange={(e) => setEditDate(e.target.value)}
              className="min-h-[34px] px-2 rounded-lg border border-black/[0.1] bg-white text-xs tabular-nums"
            />
            <input
              type="time"
              value={editClock}
              onChange={(e) => setEditClock(e.target.value)}
              className="min-h-[34px] px-2 rounded-lg border border-black/[0.1] bg-white text-xs tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setEditingTime(false)}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold text-gray-600 hover:bg-black/[0.05] cursor-pointer"
            >
              {locale === 'nl' ? 'Annuleer' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={savingTime}
              onClick={() => void saveNewSchedule()}
              className="px-3 py-1 rounded-lg bg-[#D94E00] text-white text-xs font-semibold hover:bg-[#BF4300] cursor-pointer disabled:opacity-60"
            >
              {savingTime ? '...' : locale === 'nl' ? 'Opslaan' : 'Save'}
            </button>
          </div>
        </div>
      )}

      {/* Bottom Footer Row */}
      <div className="pt-2.5 border-t border-black/[0.05] flex items-center justify-between gap-2 text-xs text-gray-500">
        <span className="inline-flex items-center gap-1.5 tabular-nums truncate">
          <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          <span>{getLocalTimeDisplay(post.scheduledAt, locale)}</span>
        </span>

        <div className="flex items-center gap-1 shrink-0">
          {post.status !== 'published' && (
            <button
              type="button"
              onClick={() => setEditingTime((v) => !v)}
              className="px-2.5 py-1 rounded-lg border border-black/[0.08] bg-[#F7F6F3] hover:bg-[#F3F2EE] text-[#14161F] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <CalendarIcon className="h-3.5 w-3.5 text-[#D94E00]" strokeWidth={1.5} />
              <span>{locale === 'nl' ? 'Tijd' : 'Schedule'}</span>
            </button>
          )}

          {post.status === 'scheduled' && (
            <button
              type="button"
              disabled={dispatchingId === post.id}
              onClick={() => onDispatchPost(post.id, false)}
              className="px-2.5 py-1 rounded-lg bg-[#D94E00] text-white font-semibold hover:bg-[#BF4300] cursor-pointer disabled:opacity-60 transition-colors"
            >
              {dispatchingId === post.id
                ? '...'
                : locale === 'nl'
                ? 'Verstuur'
                : 'Send'}
            </button>
          )}

          {(post.status === 'failed' || post.status === 'partial') && (
            <button
              type="button"
              disabled={dispatchingId === post.id}
              onClick={() => onDispatchPost(post.id, true)}
              className="px-2.5 py-1 rounded-lg bg-[#D94E00] text-white font-semibold hover:bg-[#BF4300] cursor-pointer disabled:opacity-60 transition-colors"
            >
              {dispatchingId === post.id
                ? '...'
                : locale === 'nl'
                ? 'Opnieuw'
                : 'Retry'}
            </button>
          )}

          {post.status === 'draft' && (
            <button
              type="button"
              onClick={() => onEditDraft(post)}
              className="px-2.5 py-1 rounded-lg border border-black/[0.1] bg-white text-[#14161F] font-semibold hover:bg-[#F3F2EE] cursor-pointer transition-colors"
            >
              {locale === 'nl' ? 'Bewerk' : 'Edit'}
            </button>
          )}

          <button
            type="button"
            onClick={() => onDeletePost(post.id)}
            aria-label="Delete"
            className="p-1.5 text-gray-400 hover:text-red-600 cursor-pointer transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function PlanningView({
  locale,
  posts,
  dispatchingId,
  mode,
  onModeChange,
  statusFilter,
  onStatusFilterChange,
  onDeletePost,
  onDispatchPost,
  onReschedulePost,
  onEditDraft,
}: PlanningViewProps) {
  const t = COPY[locale].planning;

  // Shared 1-second timer for live countdowns
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Calendar state
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [activeDateKey, setActiveDateKey] = useState<string | null>(null);
  const [overlayPostIdx, setOverlayPostIdx] = useState(0);

  const scheduled = posts.filter((p) => p.status === 'scheduled');
  const published = posts.filter(
    (p) => p.status === 'published' || p.status === 'partial' || p.status === 'failed'
  );
  const drafts = posts.filter((p) => p.status === 'draft');

  const allGroups: Array<{ key: 'scheduled' | 'published' | 'draft'; title: string; items: LocalScheduledPost[] }> = [
    { key: 'scheduled', title: t.groups.scheduled, items: scheduled },
    { key: 'published', title: t.groups.published, items: published },
    { key: 'draft', title: t.groups.draft, items: drafts },
  ];

  const groups = allGroups.filter((g) => {
    if (statusFilter === 'scheduled') return g.key === 'scheduled';
    if (statusFilter === 'draft') return g.key === 'draft';
    return true;
  });

  const visibleCount = groups.reduce((sum, g) => sum + g.items.length, 0);

  // Group posts by local YYYY-MM-DD for Calendar
  const postsByDate = useMemo(() => {
    const map: Record<string, LocalScheduledPost[]> = {};
    for (const post of posts) {
      const key = getLocalDateKey(post.scheduledAt);
      if (!key) continue;
      if (!map[key]) map[key] = [];
      map[key].push(post);
    }
    return map;
  }, [posts]);

  const calendarCells = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay(); // 0=Su
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ day: number | null; dateKey: string | null }> = [];
    for (let i = 0; i < firstDay; i += 1) {
      cells.push({ day: null, dateKey: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateKey: key });
    }
    return cells;
  }, [calMonth]);

  const todayKey = getLocalDateKey(new Date().toISOString());
  const weekdays =
    locale === 'nl'
      ? ['Zo', 'Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za']
      : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const monthTitle = calMonth.toLocaleString(locale === 'nl' ? 'nl-BE' : 'en-US', {
    month: 'long',
    year: 'numeric',
  });

  const overlayPosts = activeDateKey ? postsByDate[activeDateKey] || [] : [];
  const safeOverlayIdx = Math.min(overlayPostIdx, Math.max(0, overlayPosts.length - 1));
  const activeOverlayPost = overlayPosts[safeOverlayIdx] || null;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14161F]">{t.title}</h1>
          <p className="text-sm text-gray-500 mt-1">{t.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {mode === 'list' && (
            <div className="inline-flex bg-[#F3F2EE] border border-black/[0.06] rounded-xl p-1">
              {(
                [
                  { id: 'all', label: locale === 'nl' ? 'Alle' : 'All' },
                  { id: 'scheduled', label: t.groups.scheduled },
                  { id: 'draft', label: t.groups.draft },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onStatusFilterChange(f.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                    statusFilter === f.id
                      ? 'bg-white text-[#14161F] shadow-xs'
                      : 'text-gray-500 hover:text-[#14161F]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}

          <div className="inline-flex bg-[#F3F2EE] border border-black/[0.06] rounded-xl p-1">
            <button
              type="button"
              onClick={() => onModeChange('list')}
              className={`min-h-[34px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                mode === 'list'
                  ? 'bg-white text-[#14161F] shadow-xs'
                  : 'text-gray-500 hover:text-[#14161F]'
              }`}
            >
              {t.list}
            </button>
            <button
              type="button"
              onClick={() => onModeChange('calendar')}
              className={`min-h-[34px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                mode === 'calendar'
                  ? 'bg-white text-[#14161F] shadow-xs'
                  : 'text-gray-500 hover:text-[#14161F]'
              }`}
            >
              {t.calendar}
            </button>
          </div>
        </div>
      </div>

      {posts.length === 0 ? (
        <div className="card-calm rounded-2xl p-10 text-center text-sm text-gray-500">
          {t.empty}
        </div>
      ) : mode === 'list' ? (
        visibleCount === 0 ? (
          <div className="card-calm rounded-2xl p-10 text-center text-sm text-gray-500">
            {locale === 'nl'
              ? 'Geen berichten in deze filter.'
              : 'No posts matching this filter.'}
          </div>
        ) : (
          <div className="space-y-8">
            {groups.map((g) =>
              g.items.length === 0 ? null : (
                <div key={g.title}>
                  <div className="flex items-center justify-between mb-3.5">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                      {g.title} ({g.items.length})
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {g.items.map((post) => (
                      <StudioPostCard
                        key={post.id}
                        post={post}
                        locale={locale}
                        nowMs={nowMs}
                        dispatchingId={dispatchingId}
                        onDeletePost={onDeletePost}
                        onDispatchPost={onDispatchPost}
                        onReschedulePost={onReschedulePost}
                        onEditDraft={onEditDraft}
                      />
                    ))}
                  </div>
                </div>
              )
            )}
          </div>
        )
      ) : (
        /* Full-Size Clean Month Calendar with Hover / Click Squared Card Overlay */
        <div className="relative card-calm rounded-2xl p-6">
          {/* Calendar Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <h2 className="text-xl font-bold text-[#14161F] capitalize">{monthTitle}</h2>
            <div className="flex items-center gap-4">
              <div className="hidden sm:flex items-center gap-4 text-xs text-gray-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#D94E00]" />
                  {locale === 'nl' ? 'Ingepland' : 'Scheduled'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#069991]" />
                  {locale === 'nl' ? 'Gepubliceerd' : 'Published'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setCalMonth(
                      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                    )
                  }
                  aria-label="Previous month"
                  className="h-9 w-9 rounded-xl border border-black/[0.08] bg-white flex items-center justify-center hover:bg-[#F3F2EE] cursor-pointer transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCalMonth(
                      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                    )
                  }
                  aria-label="Next month"
                  className="h-9 w-9 rounded-xl border border-black/[0.08] bg-white flex items-center justify-center hover:bg-[#F3F2EE] cursor-pointer transition-colors"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </div>

          {/* Weekday Row */}
          <div className="grid grid-cols-7 gap-2 mb-2 text-center">
            {weekdays.map((w) => (
              <div key={w} className="text-xs font-semibold text-gray-400 py-1">
                {w}
              </div>
            ))}
          </div>

          {/* Full-Size Day Cells */}
          <div className="grid grid-cols-7 gap-2">
            {calendarCells.map((cell, idx) => {
              if (!cell.day || !cell.dateKey) {
                return <div key={`empty-${idx}`} className="min-h-[82px]" />;
              }

              const dayPosts = postsByDate[cell.dateKey] || [];
              const hasScheduled = dayPosts.some((p) => p.status === 'scheduled');
              const isToday = cell.dateKey === todayKey;
              const isHighlighted = dayPosts.length > 0;
              const isSelected = activeDateKey === cell.dateKey;

              const uniquePlatforms = Array.from(
                new Set(dayPosts.flatMap((p) => p.platforms.map((pl) => pl.platform)))
              );

              return (
                <div
                  key={cell.dateKey}
                  onMouseEnter={() => {
                    if (dayPosts.length > 0) {
                      setActiveDateKey(cell.dateKey);
                      setOverlayPostIdx(0);
                    }
                  }}
                  onClick={() => {
                    if (dayPosts.length > 0) {
                      setActiveDateKey((cur) =>
                        cur === cell.dateKey ? null : cell.dateKey
                      );
                      setOverlayPostIdx(0);
                    } else {
                      setActiveDateKey(null);
                    }
                  }}
                  className={`relative min-h-[84px] sm:min-h-[96px] rounded-xl border p-2.5 flex flex-col justify-between transition-all ${
                    isHighlighted
                      ? hasScheduled
                        ? 'bg-[#FFF3EC] border-[#D94E00]/40 hover:border-[#D94E00] cursor-pointer'
                        : 'bg-[#ECFDFB] border-[#069991]/35 hover:border-[#069991] cursor-pointer'
                      : 'bg-[#F7F6F3]/70 border-black/[0.04]'
                  } ${isSelected ? 'ring-2 ring-[#D94E00]' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold tabular-nums ${
                        isToday
                          ? 'bg-[#069991] text-white'
                          : isHighlighted
                          ? 'text-[#14161F]'
                          : 'text-gray-500'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {dayPosts.length > 0 && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                          hasScheduled
                            ? 'bg-[#D94E00] text-white'
                            : 'bg-[#069991] text-white'
                        }`}
                      >
                        {dayPosts.length}
                      </span>
                    )}
                  </div>

                  {dayPosts.length > 0 && (
                    <div className="flex items-center justify-between gap-1 pt-1">
                      <div className="flex items-center gap-1">
                        {uniquePlatforms.map((plat) => (
                          <PlatformIcon key={plat} platform={plat} size={14} />
                        ))}
                      </div>
                      <span className="hidden md:inline text-[10px] font-semibold text-gray-600 tabular-nums truncate">
                        {new Date(dayPosts[0].scheduledAt!).toLocaleTimeString(
                          locale === 'nl' ? 'nl-BE' : 'en-US',
                          { hour: '2-digit', minute: '2-digit' }
                        )}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Floating Squared Card Overlay */}
          {activeOverlayPost && activeDateKey && (
            <div
              onMouseLeave={() => setActiveDateKey(null)}
              className="mt-4 lg:mt-0 lg:absolute lg:right-6 lg:bottom-6 z-30 w-full max-w-[320px] shadow-2xl rounded-2xl border border-black/[0.08] bg-white/95 backdrop-blur-md p-2.5"
            >
              <div className="flex items-center justify-between px-1.5 pb-2 text-xs font-semibold text-gray-500">
                <span className="tabular-nums">{activeDateKey}</span>
                <div className="flex items-center gap-1.5">
                  {overlayPosts.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setOverlayPostIdx((i) => Math.max(0, i - 1))}
                        disabled={safeOverlayIdx === 0}
                        className="p-1 rounded-lg border border-black/[0.08] disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft className="h-3 w-3" strokeWidth={1.5} />
                      </button>
                      <span className="tabular-nums text-[11px]">
                        {safeOverlayIdx + 1}/{overlayPosts.length}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setOverlayPostIdx((i) => Math.min(overlayPosts.length - 1, i + 1))
                        }
                        disabled={safeOverlayIdx === overlayPosts.length - 1}
                        className="p-1 rounded-lg border border-black/[0.08] disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronRight className="h-3 w-3" strokeWidth={1.5} />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveDateKey(null)}
                    className="px-2 py-0.5 rounded-lg bg-[#F3F2EE] hover:bg-black/[0.08] text-gray-700 cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              </div>
              <StudioPostCard
                post={activeOverlayPost}
                locale={locale}
                nowMs={nowMs}
                dispatchingId={dispatchingId}
                onDeletePost={onDeletePost}
                onDispatchPost={onDispatchPost}
                onReschedulePost={onReschedulePost}
                onEditDraft={onEditDraft}
                compact
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
