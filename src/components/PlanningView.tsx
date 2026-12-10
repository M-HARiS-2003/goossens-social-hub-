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
import { GlassDatePicker } from './GlassDatePicker';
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

const MONTHS_LONG_NL = [
  'januari', 'februari', 'maart', 'april', 'mei', 'juni',
  'juli', 'augustus', 'september', 'oktober', 'november', 'december',
];
const MONTHS_LONG_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatCountdown(targetIso: string | null, nowMs: number, locale: Locale): string {
  if (!targetIso || nowMs === 0) return '—';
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
  animDelayMs,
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
  animDelayMs?: number;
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
        dot: 'bg-[#0ABAB5]',
        pill: 'bg-[#E6F7F7] text-[#0F766E] border-[#99E2DF]',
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
        dot: 'bg-[#0284C7]',
        pill: 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]',
        label: locale === 'nl' ? 'Ingepland' : 'Scheduled',
      };
    }
    return {
      dot: 'bg-slate-400',
      pill: 'bg-slate-100 text-slate-700 border-slate-200',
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
    <div
      style={animDelayMs !== undefined ? { animationDelay: `${animDelayMs}ms` } : undefined}
      className={`group card-calm rounded-2xl p-4 flex flex-col justify-between gap-3 hover:-translate-y-1 transition-all duration-200 ${
        animDelayMs !== undefined ? 'animate-card-reveal' : ''
      }`}
    >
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
        className={`relative w-full rounded-xl overflow-hidden bg-[#0E0F12] border border-[#D5E2EC] ${
          compact ? 'aspect-[4/3]' : 'aspect-square'
        }`}
      >
        {cover.kind === 'image' && cover.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover.url}
            alt={post.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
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
            <FileText className="h-8 w-8 text-[#0ABAB5] mb-1.5" strokeWidth={1.5} />
            <span className="text-xs font-medium text-gray-200 truncate max-w-full">
              {post.mediaLabel}
            </span>
          </div>
        ) : (
          <div className="h-full w-full bg-[#E8F1F6] text-[#0F172A] p-4 flex items-center justify-center text-center text-xs font-medium">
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
      <div className="text-sm font-bold text-[#111318] leading-snug line-clamp-2 min-h-[38px]">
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
        <div className="animate-panel-pop p-2.5 rounded-xl bg-[#E8F1F6]/85 border border-[#D5E2EC] space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            <GlassDatePicker
              value={editDate}
              onChange={setEditDate}
              locale={locale}
              compact
            />
            <input
              type="time"
              value={editClock}
              onChange={(e) => setEditClock(e.target.value)}
              className="min-h-[34px] px-2 rounded-xl border border-[#D5E2EC] bg-white text-xs text-[#0F172A] tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setEditingTime(false)}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#52637A] hover:bg-black/[0.05] cursor-pointer"
            >
              {locale === 'nl' ? 'Annuleer' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={savingTime}
              onClick={() => void saveNewSchedule()}
              className="px-3 py-1 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#1E293B] cursor-pointer disabled:opacity-60"
            >
              {savingTime ? '...' : locale === 'nl' ? 'Opslaan' : 'Save'}
            </button>
          </div>
        </div>
      )}

      {/* Bottom Footer Row */}
      <div className="pt-2.5 border-t border-black/[0.05] flex items-center justify-between gap-2 text-xs text-[#52637A]">
        <span className="inline-flex items-center gap-1.5 tabular-nums truncate">
          <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          <span suppressHydrationWarning>{getLocalTimeDisplay(post.scheduledAt, locale)}</span>
        </span>

        <div className="flex items-center gap-1 shrink-0">
          {post.status !== 'published' && (
            <button
              type="button"
              onClick={() => setEditingTime((v) => !v)}
              className="px-2.5 py-1 rounded-lg border border-[#D5E2EC] bg-[#E8F1F6] hover:bg-[#E6F7F7] hover:border-[#99E2DF] text-[#0F172A] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <CalendarIcon className="h-3.5 w-3.5 text-[#0891B2]" strokeWidth={1.5} />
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
              className="px-2.5 py-1 rounded-lg border border-[#D5E2EC] bg-white text-[#0F172A] font-semibold hover:bg-[#E8F1F6] cursor-pointer transition-colors"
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

  // Shared 1-second timer for live countdowns (hydrated safely on client)
  const [nowMs, setNowMs] = useState(0);
  const [todayKey, setTodayKey] = useState<string | null>(null);
  useEffect(() => {
    setNowMs(Date.now());
    setTodayKey(getLocalDateKey(new Date().toISOString()));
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

  const weekdays =
    locale === 'nl'
      ? ['Zo', 'Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za']
      : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const monthTitle =
    locale === 'nl'
      ? `${MONTHS_LONG_NL[calMonth.getMonth()]} ${calMonth.getFullYear()}`
      : `${MONTHS_LONG_EN[calMonth.getMonth()]} ${calMonth.getFullYear()}`;

  const overlayPosts = activeDateKey ? postsByDate[activeDateKey] || [] : [];
  const safeOverlayIdx = Math.min(overlayPostIdx, Math.max(0, overlayPosts.length - 1));
  const activeOverlayPost = overlayPosts[safeOverlayIdx] || null;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">{t.title}</h1>
          <p className="text-sm text-[#52637A] mt-1">{t.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {mode === 'list' && (
            <div className="inline-flex bg-[#E8F1F6] border border-[#D5E2EC] rounded-xl p-1">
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
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#52637A] hover:text-[#0F172A]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}

          <div className="inline-flex bg-[#E8F1F6] border border-[#D5E2EC] rounded-xl p-1">
            <button
              type="button"
              onClick={() => onModeChange('list')}
              className={`min-h-[34px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                mode === 'list'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#52637A] hover:text-[#0F172A]'
              }`}
            >
              {t.list}
            </button>
            <button
              type="button"
              onClick={() => onModeChange('calendar')}
              className={`min-h-[34px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                mode === 'calendar'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#52637A] hover:text-[#0F172A]'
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
          <div key="list" className="animate-view-enter space-y-8">
            {groups.map((g) =>
              g.items.length === 0 ? null : (
                <div key={g.title}>
                  <div className="flex items-center justify-between mb-3.5">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                      {g.title} ({g.items.length})
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {g.items.map((post, idx) => (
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
                        animDelayMs={Math.min(idx * 40, 240)}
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
        <div key="calendar" className="animate-view-enter relative card-calm-static rounded-2xl p-3 sm:p-4 lg:p-6">
          {/* Calendar Header */}
          <div className="flex flex-col gap-2.5 mb-4 sm:mb-5 lg:mb-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] capitalize">{monthTitle}</h2>
              <div className="flex items-center gap-3 shrink-0">
                <div className="hidden lg:flex items-center gap-3 text-xs text-[#52637A]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#0284C7]" />
                    {locale === 'nl' ? 'Ingepland' : 'Scheduled'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#0F766E]" />
                    {locale === 'nl' ? 'Gepubliceerd' : 'Published'}
                  </span>
                  <span className="h-3.5 w-px bg-[#D5E2EC]" aria-hidden="true" />
                  <div className="inline-flex items-center gap-2.5 px-2.5 py-1 rounded-full bg-[#F4F8FB] border border-[#DDE7F0] text-[11px] font-medium text-[#475569]">
                    {[
                      { label: 'LinkedIn', dot: 'bg-[#0A66C2]' },
                      { label: 'Facebook', dot: 'bg-[#1877F2]' },
                      { label: 'Instagram', dot: 'bg-[#DD2A7B]' },
                    ].map((item) => (
                      <span key={item.label} className="inline-flex items-center gap-1.5">
                        <span className={`h-2 w-2 rounded-full ${item.dot}`} />
                        {item.label}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setCalMonth(
                        (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                      )
                    }
                    aria-label="Previous month"
                    className="h-9 w-9 rounded-xl border border-[#D5E2EC] bg-white flex items-center justify-center hover:bg-[#E8F1F6] cursor-pointer transition-colors"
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
                    className="h-9 w-9 rounded-xl border border-[#D5E2EC] bg-white flex items-center justify-center hover:bg-[#E8F1F6] cursor-pointer transition-colors"
                  >
                    <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex lg:hidden items-center justify-end">
              <div className="inline-flex flex-wrap items-center justify-end gap-x-3 gap-y-1 px-2.5 py-1 rounded-full bg-[#F4F8FB] border border-[#DDE7F0] text-[11px] font-medium text-[#475569]">
                {[
                  { label: 'LinkedIn', dot: 'bg-[#0A66C2]' },
                  { label: 'Facebook', dot: 'bg-[#1877F2]' },
                  { label: 'Instagram', dot: 'bg-[#DD2A7B]' },
                ].map((item) => (
                  <span key={item.label} className="inline-flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${item.dot}`} />
                    {item.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Weekday Row */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 lg:gap-2 mb-1.5 lg:mb-2 text-center">
            {weekdays.map((w) => (
              <div key={w} className="text-[11px] lg:text-xs font-semibold text-[#52637A] py-1">
                {w}
              </div>
            ))}
          </div>

          {/* Full-Size Day Cells */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 lg:gap-2">
            {calendarCells.map((cell, idx) => {
              if (!cell.day || !cell.dateKey) {
                return <div key={`empty-${idx}`} className="min-h-[54px] lg:min-h-[96px]" />;
              }

              const dayPosts = postsByDate[cell.dateKey] || [];
              const hasScheduled = dayPosts.some((p) => p.status === 'scheduled');
              const isToday = cell.dateKey === todayKey;
              const isHighlighted = dayPosts.length > 0;
              const isSelected = activeDateKey === cell.dateKey;

              const uniquePlatforms = Array.from(
                new Set(dayPosts.flatMap((p) => p.platforms.map((pl) => pl.platform)))
              );

              const dotColor = (plat: string) =>
                plat === 'linkedin'
                  ? 'bg-[#0A66C2]'
                  : plat === 'facebook'
                  ? 'bg-[#1877F2]'
                  : 'bg-[#DD2A7B]';

              return (
                <div
                  key={cell.dateKey}
                  onMouseEnter={() => {
                    if (
                      typeof window !== 'undefined' &&
                      window.innerWidth >= 1024 &&
                      dayPosts.length > 0
                    ) {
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
                  className={`relative min-w-0 min-h-[56px] sm:min-h-[64px] lg:min-h-[96px] rounded-xl border p-1.5 lg:p-2.5 overflow-hidden flex flex-col items-center lg:items-stretch justify-between transition-all ${
                    isHighlighted
                      ? hasScheduled
                        ? 'bg-[#E0F2FE]/85 border-[#38BDF8]/45 hover:border-[#0284C7] cursor-pointer'
                        : 'bg-[#E6F7F7]/85 border-[#0ABAB5]/45 hover:border-[#0F766E] cursor-pointer'
                      : 'bg-white/60 border-[#D5E2EC]/75 hover:bg-white/90'
                  } ${isSelected ? 'ring-2 ring-[#0ABAB5]' : ''}`}
                >
                  <div className="w-full flex items-center justify-center lg:justify-between gap-1">
                    <span
                      className={`h-7 w-7 min-w-[28px] shrink-0 rounded-full flex items-center justify-center text-xs font-bold tabular-nums ${
                        isToday
                          ? 'bg-[#0F172A] text-white'
                          : isHighlighted
                          ? 'text-[#0F172A]'
                          : 'text-[#52637A]'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {dayPosts.length > 0 && (
                      <span
                        className={`hidden lg:inline-flex shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                          hasScheduled
                            ? 'bg-[#0284C7] text-white'
                            : 'bg-[#0F766E] text-white'
                        }`}
                      >
                        {dayPosts.length}
                      </span>
                    )}
                  </div>

                  {dayPosts.length > 0 && (
                    <>
                      {/* Mobile & Tablet: compact dot strip (never overflows cell) */}
                      <div className="lg:hidden flex items-center justify-center gap-1 pb-0.5">
                        {uniquePlatforms.slice(0, 3).map((plat) => (
                          <span
                            key={plat}
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotColor(plat)}`}
                          />
                        ))}
                      </div>

                      {/* Desktop: full platform icons & time */}
                      <div className="hidden lg:flex items-center justify-between gap-1 pt-1 min-w-0">
                        <div className="flex items-center gap-1 shrink-0">
                          {uniquePlatforms.map((plat) => (
                            <PlatformIcon key={plat} platform={plat} size={14} />
                          ))}
                        </div>
                        <span
                          suppressHydrationWarning
                          className="hidden xl:inline text-[10px] font-semibold text-[#52637A] tabular-nums truncate"
                        >
                          {new Date(dayPosts[0].scheduledAt!).toLocaleTimeString(
                            locale === 'nl' ? 'nl-BE' : 'en-US',
                            { hour: '2-digit', minute: '2-digit' }
                          )}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Floating Squared Card Overlay (Bottom-Sheet Modal on Mobile, Corner Hover Card on Desktop) */}
          {activeOverlayPost && activeDateKey && (
            <div
              onClick={() => setActiveDateKey(null)}
              className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 pb-20 lg:static lg:inset-auto lg:bg-transparent lg:backdrop-blur-none lg:p-0 lg:block"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                onMouseLeave={() => {
                  if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
                    setActiveDateKey(null);
                  }
                }}
                className="animate-panel-pop w-full max-w-[360px] max-h-[82vh] overflow-y-auto lg:max-w-[320px] lg:max-h-none lg:overflow-visible lg:absolute lg:right-6 lg:bottom-6 z-30 shadow-[0_24px_54px_-14px_rgba(15,23,42,0.32)] rounded-2xl border border-[#D5E2EC] bg-white/96 backdrop-blur-xl p-3"
              >
                <div className="lg:hidden mx-auto mb-2 h-1 w-10 rounded-full bg-slate-300" />
                <div className="flex items-center justify-between px-1.5 pb-2 text-xs font-semibold text-[#52637A]">
                  <span className="tabular-nums">{activeDateKey}</span>
                  <div className="flex items-center gap-1.5">
                    {overlayPosts.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => setOverlayPostIdx((i) => Math.max(0, i - 1))}
                          disabled={safeOverlayIdx === 0}
                          className="p-1 rounded-lg border border-[#D5E2EC] disabled:opacity-40 cursor-pointer"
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
                          className="p-1 rounded-lg border border-[#D5E2EC] disabled:opacity-40 cursor-pointer"
                        >
                          <ChevronRight className="h-3 w-3" strokeWidth={1.5} />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveDateKey(null)}
                      aria-label="Close overlay"
                      className="px-2 py-0.5 rounded-lg bg-[#E8F1F6] hover:bg-black/[0.08] text-[#0F172A] cursor-pointer"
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
            </div>
          )}
        </div>
      )}
    </div>
  );
}
