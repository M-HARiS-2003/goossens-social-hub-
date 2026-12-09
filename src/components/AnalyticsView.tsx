'use client';

import { useMemo, useState } from 'react';
import { Plug, RefreshCw } from 'lucide-react';
import { COPY, type Locale } from '@/lib/i18n';
import type { PostAnalyticsItem } from '@/lib/publishers/types';
import { PlatformIcon } from './PlatformIcon';

interface AnalyticsViewProps {
  locale: Locale;
  configured: boolean;
  posts: PostAnalyticsItem[];
  loading: boolean;
  error?: string;
  onRefresh: () => void;
  onOpenConnector: () => void;
}

type SortMode = 'best' | 'worst' | 'impressions' | 'newest';

export function AnalyticsView({
  locale,
  configured,
  posts,
  loading,
  error,
  onRefresh,
  onOpenConnector,
}: AnalyticsViewProps) {
  const t = COPY[locale].analytics;

  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [sortMode, setSortMode] = useState<SortMode>('best');

  const sortedPosts = useMemo(() => {
    const filtered = posts.filter((p) =>
      platformFilter === 'all' ? true : p.platform === platformFilter
    );

    return [...filtered].sort((a, b) => {
      if (sortMode === 'best') {
        return (b.engagementRate ?? -1) - (a.engagementRate ?? -1);
      }
      if (sortMode === 'worst') {
        return (a.engagementRate ?? Number.MAX_SAFE_INTEGER) - (b.engagementRate ?? Number.MAX_SAFE_INTEGER);
      }
      if (sortMode === 'impressions') {
        return (b.impressions ?? -1) - (a.impressions ?? -1);
      }
      return (b.dueAt || '').localeCompare(a.dueAt || '');
    });
  }, [posts, platformFilter, sortMode]);

  const totals = useMemo(() => {
    const impressions = sortedPosts.reduce((s, p) => s + (p.impressions ?? 0), 0);
    const reactions = sortedPosts.reduce((s, p) => s + (p.reactions ?? 0), 0);
    const withRate = sortedPosts.filter((p) => p.engagementRate !== null);
    const avgRate =
      withRate.length > 0
        ? (
            withRate.reduce((s, p) => s + (p.engagementRate ?? 0), 0) / withRate.length
          ).toFixed(1)
        : null;
    return { impressions, reactions, avgRate };
  }, [sortedPosts]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 mb-6 border-b border-gray-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14161F]">{t.title}</h1>
          <p className="text-sm text-gray-500 mt-1">{t.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="min-h-[40px] px-3.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-semibold text-[#14161F] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{t.refresh}</span>
        </button>
      </div>

      {!configured ? (
        <div className="bg-white border border-gray-200 rounded-xl p-8 max-w-xl">
          <div className="flex items-center gap-2.5 text-base font-bold text-[#14161F]">
            <Plug className="h-5 w-5 text-[#D94E00]" />
            <span>{t.notConnectedTitle}</span>
          </div>
          <p className="text-sm text-gray-600 mt-2 leading-relaxed">{t.notConnectedDesc}</p>
          <button
            type="button"
            onClick={onOpenConnector}
            className="mt-5 min-h-[42px] px-4 rounded-lg bg-[#D94E00] hover:bg-[#BF4300] text-white text-sm font-semibold cursor-pointer"
          >
            {t.openConnector}
          </button>
        </div>
      ) : (
        <>
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          {/* Real KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-gray-500">{t.kpiPosts}</div>
              <div className="text-2xl font-bold text-[#14161F] mt-1 tabular-nums">
                {sortedPosts.length}
              </div>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-gray-500">{t.kpiImpressions}</div>
              <div className="text-2xl font-bold text-[#14161F] mt-1 tabular-nums">
                {totals.impressions.toLocaleString()}
              </div>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-gray-500">{t.kpiReactions}</div>
              <div className="text-2xl font-bold text-[#14161F] mt-1 tabular-nums">
                {totals.reactions.toLocaleString()}
              </div>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="text-xs font-semibold text-gray-500">{t.kpiAvgEng}</div>
              <div className="text-2xl font-bold text-[#14161F] mt-1 tabular-nums">
                {totals.avgRate !== null ? `${totals.avgRate}%` : '—'}
              </div>
            </div>
          </div>

          {/* Filter & Best-to-Least Sort */}
          <div className="bg-white border border-gray-200 rounded-xl p-3.5 mb-4 flex flex-wrap items-center justify-between gap-3">
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              aria-label="Filter platform"
              className="min-h-[38px] px-3 rounded-lg border border-gray-300 bg-white text-sm"
            >
              <option value="all">{t.allPlatforms}</option>
              <option value="linkedin">LinkedIn</option>
              <option value="facebook">Facebook</option>
              <option value="instagram">Instagram</option>
            </select>

            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Sort analytics"
              className="min-h-[38px] px-3 rounded-lg border border-gray-300 bg-white text-sm font-semibold"
            >
              <option value="best">{t.sortBest}</option>
              <option value="worst">{t.sortWorst}</option>
              <option value="impressions">{t.sortImpressions}</option>
              <option value="newest">{t.sortNewest}</option>
            </select>
          </div>

          {sortedPosts.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-xl p-10 text-center text-sm text-gray-500">
              {t.emptyPosts}
            </div>
          ) : (
            <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F5F5F4] border-b border-gray-200 text-xs font-semibold text-gray-500">
                    <th className="py-3 px-4">Post</th>
                    <th className="py-3 px-4">Channel</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Impressions</th>
                    <th className="py-3 px-4">Reactions</th>
                    <th className="py-3 px-4">Comments</th>
                    <th className="py-3 px-4">Engagement</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedPosts.map((p) => (
                    <tr key={p.id} className="border-b border-gray-100 last:border-none">
                      <td className="py-3.5 px-4 max-w-sm truncate font-medium text-[#14161F]">
                        {p.text || p.id}
                      </td>
                      <td className="py-3.5 px-4 capitalize">
                        <span className="inline-flex items-center gap-2">
                          <PlatformIcon platform={p.platform} size={16} />
                          <span>{p.platform}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums text-gray-600">
                        {p.dueAt ? p.dueAt.slice(0, 10) : '—'}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums font-semibold">
                        {p.impressions !== null ? p.impressions.toLocaleString() : '—'}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums">
                        {p.reactions !== null ? p.reactions.toLocaleString() : '—'}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums">
                        {p.comments !== null ? p.comments.toLocaleString() : '—'}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums font-bold">
                        {p.engagementRate !== null ? `${p.engagementRate.toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
