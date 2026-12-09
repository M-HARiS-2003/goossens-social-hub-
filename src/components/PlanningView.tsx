'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { COPY, type Locale, type LocalScheduledPost } from '@/lib/i18n';

interface PlanningViewProps {
  locale: Locale;
  posts: LocalScheduledPost[];
  dispatchingId: string | null;
  onDeletePost: (id: string) => void;
  onDispatchPost: (id: string, onlyFailed: boolean) => void;
  onEditDraft: (post: LocalScheduledPost) => void;
}

export function PlanningView({
  locale,
  posts,
  dispatchingId,
  onDeletePost,
  onDispatchPost,
  onEditDraft,
}: PlanningViewProps) {
  const t = COPY[locale].planning;
  const [mode, setMode] = useState<'list' | 'calendar'>('list');

  const scheduled = posts.filter((p) => p.status === 'scheduled');
  const published = posts.filter(
    (p) => p.status === 'published' || p.status === 'partial' || p.status === 'failed'
  );
  const drafts = posts.filter((p) => p.status === 'draft');

  const groups: Array<{ title: string; items: LocalScheduledPost[] }> = [
    { title: t.groups.scheduled, items: scheduled },
    { title: t.groups.published, items: published },
    { title: t.groups.draft, items: drafts },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 mb-6 border-b border-gray-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14161F]">{t.title}</h1>
          <p className="text-sm text-gray-500 mt-1">{t.subtitle}</p>
        </div>
        <div className="inline-flex bg-[#F5F5F4] border border-gray-200 rounded-lg p-1">
          <button
            type="button"
            onClick={() => setMode('list')}
            className={`min-h-[36px] px-3 rounded-md text-xs font-semibold cursor-pointer ${
              mode === 'list' ? 'bg-white text-[#14161F] shadow-xs' : 'text-gray-500'
            }`}
          >
            {t.list}
          </button>
          <button
            type="button"
            onClick={() => setMode('calendar')}
            className={`min-h-[36px] px-3 rounded-md text-xs font-semibold cursor-pointer ${
              mode === 'calendar' ? 'bg-white text-[#14161F] shadow-xs' : 'text-gray-500'
            }`}
          >
            {t.calendar}
          </button>
        </div>
      </div>

      {posts.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-10 text-center text-sm text-gray-500">
          {t.empty}
        </div>
      ) : mode === 'list' ? (
        <div className="space-y-6">
          {groups.map((g) =>
            g.items.length === 0 ? null : (
              <div key={g.title}>
                <h2 className="text-xs font-bold text-gray-500 mb-2.5">{g.title}</h2>
                <div className="space-y-2.5">
                  {g.items.map((post) => {
                    const errorEntries = Object.entries(post.errorLog || {});
                    return (
                      <div
                        key={post.id}
                        className="bg-white border border-gray-200 rounded-xl p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#14161F] truncate">
                              {post.title}
                            </div>
                            <div className="text-xs text-gray-500 mt-1 tabular-nums">
                              {post.scheduledAt ? post.scheduledAt.replace('T', ' ').slice(0, 16) : '—'} ·{' '}
                              {post.mediaLabel} ·{' '}
                              {post.platforms
                                .map((p) => `${p.platform} (${p.postType})`)
                                .join(', ')}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                                post.status === 'published'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : post.status === 'failed' || post.status === 'partial'
                                  ? 'bg-red-100 text-red-800'
                                  : post.status === 'scheduled'
                                  ? 'bg-indigo-100 text-indigo-800'
                                  : 'bg-gray-100 text-gray-700'
                              }`}
                            >
                              {post.status}
                            </span>

                            {post.status === 'scheduled' && (
                              <button
                                type="button"
                                disabled={dispatchingId === post.id}
                                onClick={() => onDispatchPost(post.id, false)}
                                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#D94E00] text-white hover:bg-[#BF4300] cursor-pointer disabled:opacity-60"
                              >
                                {dispatchingId === post.id
                                  ? locale === 'nl'
                                    ? 'Bezig...'
                                    : 'Sending...'
                                  : locale === 'nl'
                                  ? 'Nu versturen'
                                  : 'Send Now'}
                              </button>
                            )}

                            {(post.status === 'failed' || post.status === 'partial') && (
                              <button
                                type="button"
                                disabled={dispatchingId === post.id}
                                onClick={() => onDispatchPost(post.id, true)}
                                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#D94E00] text-white hover:bg-[#BF4300] cursor-pointer disabled:opacity-60"
                              >
                                {dispatchingId === post.id
                                  ? locale === 'nl'
                                    ? 'Bezig...'
                                    : 'Retrying...'
                                  : locale === 'nl'
                                  ? 'Opnieuw proberen'
                                  : 'Retry Failed'}
                              </button>
                            )}

                            {post.status === 'draft' && (
                              <button
                                type="button"
                                onClick={() => onEditDraft(post)}
                                className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-gray-300 hover:bg-gray-50 cursor-pointer"
                              >
                                {t.resume}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => onDeletePost(post.id)}
                              aria-label="Delete"
                              className="p-2 text-gray-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {errorEntries.length > 0 && (
                          <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 space-y-1">
                            {errorEntries.map(([plat, msg]) => (
                              <div key={plat}>
                                <strong className="capitalize">{plat}:</strong> {msg}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          )}
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {posts
            .filter((p) => p.scheduledAt)
            .map((post) => (
              <div
                key={post.id}
                className="p-3 rounded-lg border border-gray-200 border-l-4 border-l-[#D94E00] bg-[#FAFAFA]"
              >
                <div className="text-xs font-bold text-gray-500 tabular-nums">
                  {post.scheduledAt?.slice(0, 16).replace('T', ' ')}
                </div>
                <div className="text-sm font-semibold text-[#14161F] mt-1 truncate">
                  {post.title}
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  {post.platforms.map((p) => p.platform).join(' · ')}
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
