'use client';

import { useId, useMemo, useState } from 'react';
import { BarChart3, Plug, RefreshCw, TrendingUp } from 'lucide-react';
import { COPY, type Locale } from '@/lib/i18n';
import type { Platform, PostAnalyticsItem } from '@/lib/publishers/types';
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
type ChartType = 'bar' | 'line';
type MetricKey = 'impressions' | 'reactions' | 'engagementRate';

const PLATFORMS: Platform[] = ['linkedin', 'facebook', 'instagram'];

const PLATFORM_COLOR: Record<Platform, string> = {
  linkedin: '#0A66C2',
  facebook: '#1877F2',
  instagram: '#DD2A7B',
};

const PLATFORM_LABEL: Record<Platform, string> = {
  linkedin: 'LinkedIn',
  facebook: 'Facebook',
  instagram: 'Instagram',
};

function normalizePlatform(raw: string): Platform | null {
  const lower = raw.toLowerCase();
  if (lower.includes('linkedin')) return 'linkedin';
  if (lower.includes('facebook')) return 'facebook';
  if (lower.includes('instagram')) return 'instagram';
  return null;
}

function getPostMetricValue(post: PostAnalyticsItem, metric: MetricKey): number {
  if (metric === 'impressions') return post.impressions ?? 0;
  if (metric === 'reactions') return post.reactions ?? 0;
  return post.engagementRate ?? 0;
}

function formatMetricValue(val: number, metric: MetricKey): string {
  if (metric === 'engagementRate') return `${val.toFixed(1)}%`;
  return Math.round(val).toLocaleString();
}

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
  const lineGradRaw = useId();
  const lineGradId = `analytics-line-${lineGradRaw.replace(/:/g, '')}`;

  const [platformFilter, setPlatformFilter] = useState<'all' | Platform>('all');
  const [sortMode, setSortMode] = useState<SortMode>('best');
  const [chartType, setChartType] = useState<ChartType>('bar');
  const [metric, setMetric] = useState<MetricKey>('impressions');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const countsByPlatform = useMemo(() => {
    const counts: Record<Platform, number> = { linkedin: 0, facebook: 0, instagram: 0 };
    for (const p of posts) {
      const norm = normalizePlatform(p.platform);
      if (norm) counts[norm] += 1;
    }
    return counts;
  }, [posts]);

  const sortedPosts = useMemo(() => {
    const filtered = posts.filter((p) =>
      platformFilter === 'all' ? true : normalizePlatform(p.platform) === platformFilter
    );

    return [...filtered].sort((a, b) => {
      if (sortMode === 'best') {
        return (b.engagementRate ?? -1) - (a.engagementRate ?? -1);
      }
      if (sortMode === 'worst') {
        return (
          (a.engagementRate ?? Number.MAX_SAFE_INTEGER) -
          (b.engagementRate ?? Number.MAX_SAFE_INTEGER)
        );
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

  // Chart series (up to 12 real posts; chronological in line mode, sorted order in bar mode)
  const chartPosts = useMemo(() => {
    const subset = sortedPosts.slice(0, 12);
    if (chartType === 'line') {
      return [...subset].sort((a, b) => (a.dueAt || '').localeCompare(b.dueAt || ''));
    }
    return subset;
  }, [sortedPosts, chartType]);

  const chartValues = useMemo(
    () => chartPosts.map((p) => getPostMetricValue(p, metric)),
    [chartPosts, metric]
  );
  const maxChartValue = useMemo(() => Math.max(0, ...chartValues), [chartValues]);

  // Donut (Circle) Channel Breakdown computed strictly from real `posts`
  const donutData = useMemo(() => {
    const impByPlat: Record<Platform, number> = { linkedin: 0, facebook: 0, instagram: 0 };
    const countByPlat: Record<Platform, number> = { linkedin: 0, facebook: 0, instagram: 0 };

    for (const p of posts) {
      const norm = normalizePlatform(p.platform);
      if (!norm) continue;
      countByPlat[norm] += 1;
      impByPlat[norm] += p.impressions ?? 0;
    }

    const totalImpressions = PLATFORMS.reduce((s, p) => s + impByPlat[p], 0);
    const totalCount = PLATFORMS.reduce((s, p) => s + countByPlat[p], 0);
    const useImpressions = totalImpressions > 0;
    const total = useImpressions ? totalImpressions : totalCount;

    const slices = PLATFORMS.map((plat) => {
      const val = useImpressions ? impByPlat[plat] : countByPlat[plat];
      const pct = total > 0 ? (val / total) * 100 : 0;
      return {
        platform: plat,
        label: PLATFORM_LABEL[plat],
        color: PLATFORM_COLOR[plat],
        value: val,
        postCount: countByPlat[plat],
        pct,
      };
    });

    return { useImpressions, total, slices };
  }, [posts]);

  const activePost =
    hoveredIdx !== null && chartPosts[hoveredIdx]
      ? chartPosts[hoveredIdx]
      : chartPosts[0] || null;

  const metricLabel =
    metric === 'impressions'
      ? locale === 'nl'
        ? 'Weergaven'
        : 'Impressions'
      : metric === 'reactions'
      ? locale === 'nl'
        ? 'Reacties'
        : 'Reactions'
      : locale === 'nl'
      ? 'Interactie %'
      : 'Engagement %';

  // SVG Layout Constants for Bar / Line Graph
  const svgW = 600;
  const svgH = 220;
  const padL = 46;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const safeMax = maxChartValue > 0 ? maxChartValue : 1;

  // Donut Ring Constants
  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14161F]">{t.title}</h1>
          <p className="text-sm text-gray-500 mt-1">{t.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="min-h-[40px] px-3.5 rounded-xl border border-black/[0.08] bg-white hover:bg-[#F3F2EE] text-xs font-semibold text-[#14161F] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />
          <span>{t.refresh}</span>
        </button>
      </div>

      {!configured ? (
        <div className="card-calm rounded-2xl p-8 max-w-xl">
          <div className="flex items-center gap-2.5 text-base font-bold text-[#14161F]">
            <Plug className="h-5 w-5 text-[#D94E00]" strokeWidth={1.5} />
            <span>{t.notConnectedTitle}</span>
          </div>
          <p className="text-sm text-gray-600 mt-2 leading-relaxed">{t.notConnectedDesc}</p>
          <button
            type="button"
            onClick={onOpenConnector}
            className="mt-5 min-h-[42px] px-4 rounded-xl bg-[#D94E00] hover:bg-[#BF4300] text-white text-sm font-semibold shadow-xs cursor-pointer transition-colors"
          >
            {t.openConnector}
          </button>
        </div>
      ) : (
        <>
          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          {/* Platform Filter Pills + Sort Toolbar */}
          <div className="card-calm rounded-2xl p-3.5 mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter platform">
              <button
                type="button"
                onClick={() => {
                  setPlatformFilter('all');
                  setHoveredIdx(null);
                }}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border cursor-pointer transition-all ${
                  platformFilter === 'all'
                    ? 'bg-[#14161F] text-white border-[#14161F] shadow-xs'
                    : 'bg-[#F7F6F3] text-gray-600 border-black/[0.06] hover:bg-[#F3F2EE] hover:text-[#14161F]'
                }`}
              >
                <span>{t.allPlatforms}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                    platformFilter === 'all'
                      ? 'bg-white/20 text-white'
                      : 'bg-black/[0.06] text-gray-600'
                  }`}
                >
                  {posts.length}
                </span>
              </button>

              {PLATFORMS.map((plat) => {
                const active = platformFilter === plat;
                const count = countsByPlatform[plat];
                return (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => {
                      setPlatformFilter((cur) => (cur === plat ? 'all' : plat));
                      setHoveredIdx(null);
                    }}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border cursor-pointer transition-all ${
                      active
                        ? 'bg-[#14161F] text-white border-[#14161F] shadow-xs'
                        : 'bg-white text-[#14161F] border-black/[0.08] hover:bg-[#F3F2EE]'
                    }`}
                  >
                    <PlatformIcon platform={plat} size={15} />
                    <span>{PLATFORM_LABEL[plat]}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-[#F3F2EE] text-gray-500'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <select
              value={sortMode}
              onChange={(e) => {
                setSortMode(e.target.value as SortMode);
                setHoveredIdx(null);
              }}
              aria-label="Sort analytics"
              className="min-h-[36px] px-3 rounded-xl border border-black/[0.08] bg-white text-xs sm:text-sm font-semibold"
            >
              <option value="best">{t.sortBest}</option>
              <option value="worst">{t.sortWorst}</option>
              <option value="impressions">{t.sortImpressions}</option>
              <option value="newest">{t.sortNewest}</option>
            </select>
          </div>

          {/* Real KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
            <div className="card-calm rounded-2xl p-4">
              <div className="text-xs font-semibold text-gray-500">{t.kpiPosts}</div>
              <div className="text-2xl font-bold text-[#14161F] mt-1 tabular-nums">
                {sortedPosts.length}
              </div>
            </div>
            <div className="card-calm rounded-2xl p-4">
              <div className="text-xs font-semibold text-gray-500">{t.kpiImpressions}</div>
              <div className="text-2xl font-bold text-[#14161F] mt-1 tabular-nums">
                {totals.impressions.toLocaleString()}
              </div>
            </div>
            <div className="card-calm rounded-2xl p-4">
              <div className="text-xs font-semibold text-gray-500">{t.kpiReactions}</div>
              <div className="text-2xl font-bold text-[#14161F] mt-1 tabular-nums">
                {totals.reactions.toLocaleString()}
              </div>
            </div>
            <div className="card-calm rounded-2xl p-4">
              <div className="text-xs font-semibold text-gray-500">{t.kpiAvgEng}</div>
              <div className="text-2xl font-bold text-[#14161F] mt-1 tabular-nums">
                {totals.avgRate !== null ? `${totals.avgRate}%` : '—'}
              </div>
            </div>
          </div>

          {/* Real-Data Charts Grid: Bar/Line Graph + Channel Distribution Circle */}
          {posts.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)] gap-5 mb-5">
              {/* Performance Bar / Line Graph Card */}
              <div className="card-calm rounded-2xl p-5 flex flex-col justify-between">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-sm font-bold text-[#14161F]">
                      {locale === 'nl' ? 'Prestaties per bericht' : 'Post Performance'}
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {chartType === 'line'
                        ? locale === 'nl'
                          ? `Chronologisch verloop (${metricLabel})`
                          : `Chronological trend (${metricLabel})`
                        : locale === 'nl'
                        ? `Vergelijking volgens gekozen sortering (${metricLabel})`
                        : `Comparison by active sort (${metricLabel})`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Metric Pill Switcher */}
                    <div className="inline-flex bg-[#F3F2EE] border border-black/[0.06] rounded-xl p-0.5">
                      {(
                        [
                          { id: 'impressions', nl: 'Weergaven', en: 'Impressions' },
                          { id: 'reactions', nl: 'Reacties', en: 'Reactions' },
                          { id: 'engagementRate', nl: 'Interactie %', en: 'Eng. %' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setMetric(m.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-all ${
                            metric === m.id
                              ? 'bg-white text-[#14161F] shadow-xs'
                              : 'text-gray-500 hover:text-[#14161F]'
                          }`}
                        >
                          {m[locale]}
                        </button>
                      ))}
                    </div>

                    {/* Bar / Line Switcher */}
                    <div className="inline-flex bg-[#F3F2EE] border border-black/[0.06] rounded-xl p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setChartType('bar');
                          setHoveredIdx(null);
                        }}
                        aria-label="Bar chart"
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-all ${
                          chartType === 'bar'
                            ? 'bg-white text-[#14161F] shadow-xs'
                            : 'text-gray-500 hover:text-[#14161F]'
                        }`}
                      >
                        <BarChart3 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>{locale === 'nl' ? 'Staaf' : 'Bar'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setChartType('line');
                          setHoveredIdx(null);
                        }}
                        aria-label="Line chart"
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-all ${
                          chartType === 'line'
                            ? 'bg-white text-[#14161F] shadow-xs'
                            : 'text-gray-500 hover:text-[#14161F]'
                        }`}
                      >
                        <TrendingUp className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>{locale === 'nl' ? 'Lijn' : 'Line'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {chartPosts.length === 0 || maxChartValue === 0 ? (
                  <div className="h-[200px] rounded-xl bg-[#F7F6F3] border border-dashed border-black/[0.08] flex items-center justify-center p-6 text-center text-xs text-gray-500">
                    {chartPosts.length === 0
                      ? locale === 'nl'
                        ? 'Geen berichten gevonden voor dit kanaalfilter.'
                        : 'No sent posts found for this channel filter.'
                      : locale === 'nl'
                      ? `Buffer heeft nog geen ${metricLabel.toLowerCase()}-cijfers voor deze berichten.`
                      : `Buffer has not synced ${metricLabel.toLowerCase()} metrics for these posts yet.`}
                  </div>
                ) : (
                  <div>
                    <svg
                      viewBox={`0 0 ${svgW} ${svgH}`}
                      className="w-full h-[210px] overflow-visible select-none"
                      role="img"
                      aria-label={metricLabel}
                    >
                      <defs>
                        <linearGradient id={lineGradId} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#D94E00" stopOpacity="0.24" />
                          <stop offset="100%" stopColor="#D94E00" stopOpacity="0.01" />
                        </linearGradient>
                      </defs>

                      {/* 3 Reference Gridlines */}
                      {[0, 0.5, 1].map((frac) => {
                        const y = padT + plotH * (1 - frac);
                        const tickVal = safeMax * frac;
                        return (
                          <g key={frac}>
                            <line
                              x1={padL}
                              x2={svgW - padR}
                              y1={y}
                              y2={y}
                              stroke="rgba(20, 22, 31, 0.08)"
                              strokeDasharray={frac === 0 ? undefined : '4 4'}
                            />
                            <text
                              x={padL - 8}
                              y={y + 4}
                              textAnchor="end"
                              className="fill-gray-400 text-[10px] tabular-nums"
                            >
                              {metric === 'engagementRate'
                                ? `${tickVal.toFixed(1)}%`
                                : Math.round(tickVal).toLocaleString()}
                            </text>
                          </g>
                        );
                      })}

                      {chartType === 'bar' ? (
                        chartPosts.map((post, idx) => {
                          const val = chartValues[idx];
                          const norm = normalizePlatform(post.platform);
                          const color = norm ? PLATFORM_COLOR[norm] : '#D94E00';
                          const slotW = plotW / chartPosts.length;
                          const barW = Math.min(34, Math.max(12, slotW * 0.58));
                          const x = padL + slotW * idx + (slotW - barW) / 2;
                          const barH = Math.max(val > 0 ? 4 : 0, (val / safeMax) * plotH);
                          const y = padT + plotH - barH;
                          const isHovered = hoveredIdx === idx;
                          const dateText = post.dueAt ? post.dueAt.slice(5, 10) : `#${idx + 1}`;

                          return (
                            <g
                              key={post.id}
                              onMouseEnter={() => setHoveredIdx(idx)}
                              onClick={() => setHoveredIdx(idx)}
                              className="cursor-pointer"
                            >
                              {/* Invisible hit column for easy hover */}
                              <rect
                                x={padL + slotW * idx}
                                y={padT}
                                width={slotW}
                                height={plotH + padB}
                                fill="transparent"
                              />
                              <rect
                                x={x}
                                y={y}
                                width={barW}
                                height={barH}
                                rx={6}
                                fill={color}
                                opacity={hoveredIdx === null || isHovered ? 0.92 : 0.35}
                                className="transition-opacity duration-150"
                              />
                              <text
                                x={padL + slotW * idx + slotW / 2}
                                y={svgH - 8}
                                textAnchor="middle"
                                className="fill-gray-400 text-[10px] tabular-nums"
                              >
                                {dateText}
                              </text>
                            </g>
                          );
                        })
                      ) : (
                        (() => {
                          const coords = chartPosts.map((post, idx) => {
                            const x =
                              chartPosts.length === 1
                                ? padL + plotW / 2
                                : padL + (idx / (chartPosts.length - 1)) * plotW;
                            const val = chartValues[idx];
                            const y = padT + plotH - (val / safeMax) * plotH;
                            const norm = normalizePlatform(post.platform);
                            const color = norm ? PLATFORM_COLOR[norm] : '#D94E00';
                            return { x, y, color, post, val };
                          });

                          const linePoints = coords.map((c) => `${c.x},${c.y}`).join(' ');
                          const baseBottom = padT + plotH;
                          const areaPoints =
                            coords.length > 1
                              ? `${coords[0].x},${baseBottom} ${linePoints} ${coords[coords.length - 1].x},${baseBottom}`
                              : '';

                          return (
                            <>
                              {areaPoints && (
                                <polygon points={areaPoints} fill={`url(#${lineGradId})`} />
                              )}
                              {coords.length > 1 && (
                                <polyline
                                  fill="none"
                                  stroke="#D94E00"
                                  strokeWidth="2.5"
                                  strokeLinejoin="round"
                                  strokeLinecap="round"
                                  points={linePoints}
                                />
                              )}
                              {coords.map((c, idx) => {
                                const isHovered = hoveredIdx === idx;
                                const dateText = c.post.dueAt
                                  ? c.post.dueAt.slice(5, 10)
                                  : `#${idx + 1}`;
                                const slotW = plotW / Math.max(1, coords.length);
                                return (
                                  <g
                                    key={c.post.id}
                                    onMouseEnter={() => setHoveredIdx(idx)}
                                    onClick={() => setHoveredIdx(idx)}
                                    className="cursor-pointer"
                                  >
                                    <rect
                                      x={c.x - slotW / 2}
                                      y={padT}
                                      width={slotW}
                                      height={plotH + padB}
                                      fill="transparent"
                                    />
                                    <circle
                                      cx={c.x}
                                      cy={c.y}
                                      r={isHovered ? 6.5 : 4.5}
                                      fill={c.color}
                                      stroke="#FFFFFF"
                                      strokeWidth="2"
                                    />
                                    <text
                                      x={c.x}
                                      y={svgH - 8}
                                      textAnchor="middle"
                                      className="fill-gray-400 text-[10px] tabular-nums"
                                    >
                                      {dateText}
                                    </text>
                                  </g>
                                );
                              })}
                            </>
                          );
                        })()
                      )}
                    </svg>

                    {/* Clean Interactive Hover Summary Strip */}
                    {activePost && (
                      <div className="mt-2 px-3 py-2 rounded-xl bg-[#F7F6F3] border border-black/[0.05] flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <PlatformIcon platform={activePost.platform} size={14} className="shrink-0" />
                          <span className="font-medium text-[#14161F] truncate">
                            {activePost.text || activePost.id}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 tabular-nums">
                          <span className="text-gray-400">
                            {activePost.dueAt ? activePost.dueAt.slice(0, 10) : '—'}
                          </span>
                          <span className="font-bold text-[#14161F]">
                            {formatMetricValue(getPostMetricValue(activePost, metric), metric)}{' '}
                            <span className="font-normal text-gray-500">{metricLabel}</span>
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Channel Distribution Donut ("Circle") Chart Card */}
              <div className="card-calm rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#14161F]">
                    {locale === 'nl' ? 'Verdeling per kanaal' : 'Channel Share'}
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {donutData.useImpressions
                      ? locale === 'nl'
                        ? 'Aandeel op basis van echte weergaven'
                        : 'Share by real impressions'
                      : locale === 'nl'
                      ? 'Aandeel op basis van verzonden berichten'
                      : 'Share by sent posts'}
                  </p>
                </div>

                {/* SVG Donut Ring */}
                <div className="my-4 flex items-center justify-center">
                  <div className="relative w-[156px] h-[156px] flex items-center justify-center">
                    <svg viewBox="0 0 144 144" className="w-full h-full -rotate-90">
                      <circle
                        cx="72"
                        cy="72"
                        r={radius}
                        fill="none"
                        stroke="#F3F2EE"
                        strokeWidth="18"
                      />
                      {donutData.total > 0 &&
                        donutData.slices.reduce<{ offset: number; elements: React.ReactNode[] }>(
                          (acc, slice) => {
                            if (slice.value <= 0) return acc;
                            const dash = (slice.value / donutData.total) * circumference;
                            const isDimmed =
                              platformFilter !== 'all' && platformFilter !== slice.platform;
                            const el = (
                              <circle
                                key={slice.platform}
                                cx="72"
                                cy="72"
                                r={radius}
                                fill="none"
                                stroke={slice.color}
                                strokeWidth="18"
                                strokeDasharray={`${dash} ${circumference}`}
                                strokeDashoffset={-acc.offset}
                                opacity={isDimmed ? 0.28 : 1}
                                onClick={() =>
                                  setPlatformFilter((cur) =>
                                    cur === slice.platform ? 'all' : slice.platform
                                  )
                                }
                                className="cursor-pointer transition-opacity duration-200"
                              />
                            );
                            return {
                              offset: acc.offset + dash,
                              elements: [...acc.elements, el],
                            };
                          },
                          { offset: 0, elements: [] }
                        ).elements}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                      <span className="text-xl font-bold text-[#14161F] tabular-nums leading-tight">
                        {donutData.total.toLocaleString()}
                      </span>
                      <span className="text-[11px] font-medium text-gray-500 mt-0.5">
                        {donutData.useImpressions
                          ? locale === 'nl'
                            ? 'weergaven'
                            : 'impressions'
                          : locale === 'nl'
                          ? 'berichten'
                          : 'posts'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Clickable Legend Rows */}
                <div className="space-y-1.5">
                  {donutData.slices.map((slice) => {
                    const active = platformFilter === slice.platform;
                    return (
                      <button
                        key={slice.platform}
                        type="button"
                        onClick={() =>
                          setPlatformFilter((cur) =>
                            cur === slice.platform ? 'all' : slice.platform
                          )
                        }
                        className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between text-xs cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#F3F2EE] ring-1 ring-black/[0.08] font-semibold'
                            : 'hover:bg-[#F7F6F3]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: slice.color }}
                          />
                          <PlatformIcon platform={slice.platform} size={15} className="shrink-0" />
                          <span className="text-[#14161F] truncate">{slice.label}</span>
                        </span>
                        <span className="flex items-center gap-2 shrink-0 tabular-nums">
                          <span className="font-semibold text-[#14161F]">
                            {slice.value.toLocaleString()}
                          </span>
                          <span className="text-gray-400 w-10 text-right">
                            {slice.pct.toFixed(0)}%
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {sortedPosts.length === 0 ? (
            <div className="card-calm rounded-2xl p-10 text-center text-sm text-gray-500">
              {t.emptyPosts}
            </div>
          ) : (
            <div className="card-calm rounded-2xl overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F3F2EE] border-b border-black/[0.06] text-xs font-semibold text-gray-500">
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
                    <tr key={p.id} className="border-b border-black/[0.05] last:border-none">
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
