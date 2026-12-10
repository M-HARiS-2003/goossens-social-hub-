'use client';

import { useId, useMemo, useState } from 'react';
import { BarChart3, Eye, Heart, Layers, Plug, RefreshCw, Send, TrendingUp } from 'lucide-react';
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
type ChartType = 'line' | 'bar';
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
  return Math.round(val).toLocaleString('en-US');
}

function buildSmoothPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 0; i < coords.length - 1; i += 1) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const midX = (p0.x + p1.x) / 2;
    d += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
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
  const uid = useId().replace(/:/g, '');
  const areaGradId = `an-area-${uid}`;

  const [platformFilter, setPlatformFilter] = useState<'all' | Platform>('all');
  const [sortMode, setSortMode] = useState<SortMode>('best');
  const [chartType, setChartType] = useState<ChartType>('line');
  const [metric, setMetric] = useState<MetricKey>('impressions');
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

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
    const comments = sortedPosts.reduce((s, p) => s + (p.comments ?? 0), 0);
    const withRate = sortedPosts.filter((p) => p.engagementRate !== null);
    const avgRate =
      withRate.length > 0
        ? (
            withRate.reduce((s, p) => s + (p.engagementRate ?? 0), 0) / withRate.length
          ).toFixed(1)
        : null;
    return { impressions, reactions, comments, avgRate };
  }, [sortedPosts]);

  // Chart series (up to 12 real posts; chronological in line mode, active sort order in bar mode)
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

  // Donut (Circle) Channel Share computed strictly from real `posts`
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

    const activeSlices = slices.filter((s) => s.value > 0).length;
    return { useImpressions, total, slices, activeSlices };
  }, [posts]);

  const resolvedActiveIdx =
    activeIdx !== null && chartPosts[activeIdx] ? activeIdx : chartPosts.length > 0 ? 0 : null;
  const activePost = resolvedActiveIdx !== null ? chartPosts[resolvedActiveIdx] : null;

  const headlineMetricValue = useMemo(() => {
    if (metric === 'impressions') return totals.impressions.toLocaleString('en-US');
    if (metric === 'reactions') return totals.reactions.toLocaleString('en-US');
    return totals.avgRate !== null ? `${totals.avgRate}%` : '—';
  }, [metric, totals]);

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

  // SVG Layout Constants
  const svgW = 600;
  const svgH = 224;
  const padL = 44;
  const padR = 16;
  const padT = 34;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const safeMax = maxChartValue > 0 ? maxChartValue : 1;

  // Donut Ring Constants
  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  return (
    <div>
      {/* Page Header matching Compose / Planning / Media */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">{t.title}</h1>
          <p className="text-sm text-[#52637A] mt-0.5">{t.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="min-h-[40px] px-3.5 rounded-xl border border-[#D5E2EC] bg-white/90 hover:bg-[#E8F1F6] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-all active:scale-[0.98]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />
          <span>{t.refresh}</span>
        </button>
      </div>

      {!configured ? (
        <div className="card-calm rounded-2xl p-8 max-w-xl">
          <div className="flex items-center gap-2.5 text-base font-bold text-[#0F172A]">
            <Plug className="h-5 w-5 text-[#D94E00]" strokeWidth={1.5} />
            <span>{t.notConnectedTitle}</span>
          </div>
          <p className="text-sm text-[#52637A] mt-2 leading-relaxed">{t.notConnectedDesc}</p>
          <button
            type="button"
            onClick={onOpenConnector}
            className="mt-5 min-h-[42px] px-4 rounded-xl bg-[#D94E00] hover:bg-[#BF4300] text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            {t.openConnector}
          </button>
        </div>
      ) : (
        <>
          {error && (
            <div
              role="alert"
              className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
            >
              {error}
            </div>
          )}

          {/* Clean Tactile Channel Filter Pills + Sort Toolbar */}
          <div className="card-calm rounded-xl p-3 mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter platform">
              <button
                type="button"
                aria-pressed={platformFilter === 'all'}
                onClick={() => {
                  setPlatformFilter('all');
                  setActiveIdx(null);
                }}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border cursor-pointer transition-all active:scale-[0.98] ${
                  platformFilter === 'all'
                    ? 'border-[#0ABAB5]/55 bg-[#E6F7F7]/85 text-[#0F172A]'
                    : 'border-[#D5E2EC] bg-white/85 text-[#52637A] hover:text-[#0F172A]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    platformFilter === 'all' ? 'bg-[#0ABAB5]' : 'bg-transparent'
                  }`}
                />
                <span>{t.allPlatforms}</span>
                <span className="text-[11px] font-medium text-[#52637A] tabular-nums">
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
                    aria-pressed={active}
                    onClick={() => {
                      setPlatformFilter((cur) => (cur === plat ? 'all' : plat));
                      setActiveIdx(null);
                    }}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border cursor-pointer transition-all active:scale-[0.98] ${
                      active
                        ? 'border-[#0ABAB5]/55 bg-[#E6F7F7]/85 text-[#0F172A]'
                        : 'border-[#D5E2EC] bg-white/85 text-[#52637A] hover:text-[#0F172A]'
                    }`}
                  >
                    <PlatformIcon platform={plat} size={15} />
                    <span>{PLATFORM_LABEL[plat]}</span>
                    <span className="text-[11px] font-medium text-[#52637A] tabular-nums">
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
                setActiveIdx(null);
              }}
              aria-label="Sort analytics"
              className="min-h-[38px] px-3 rounded-xl border border-[#D5E2EC] bg-white text-xs font-semibold text-[#0F172A]"
            >
              <option value="best">{t.sortBest}</option>
              <option value="worst">{t.sortWorst}</option>
              <option value="impressions">{t.sortImpressions}</option>
              <option value="newest">{t.sortNewest}</option>
            </select>
          </div>

          {/* Primary 2-Column Editorial Chart Grid */}
          {posts.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(290px,1fr)] gap-5 mb-5">
              {/* Performance Card (21st.dev Advanced Stats / Weekly KPI Chart style) */}
              <div
                style={{ animationDelay: '0ms' }}
                className="animate-card-reveal card-calm rounded-2xl p-6 flex flex-col justify-between"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#52637A]">
                      {locale === 'nl' ? 'Prestaties' : 'Performance'} · {metricLabel}
                    </div>
                    <div className="text-3xl font-bold text-[#0F172A] mt-1 tabular-nums tracking-tight">
                      {headlineMetricValue}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex bg-[#E8F1F6] border border-[#D5E2EC] rounded-xl p-0.5">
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
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-all ${
                            metric === m.id
                              ? 'bg-white text-[#0F172A] shadow-xs'
                              : 'text-[#52637A] hover:text-[#0F172A]'
                          }`}
                        >
                          {m[locale]}
                        </button>
                      ))}
                    </div>

                    <div className="inline-flex bg-[#E8F1F6] border border-[#D5E2EC] rounded-xl p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setChartType('line');
                          setActiveIdx(null);
                        }}
                        aria-label="Line chart"
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-all ${
                          chartType === 'line'
                            ? 'bg-white text-[#0F172A] shadow-xs'
                            : 'text-[#52637A] hover:text-[#0F172A]'
                        }`}
                      >
                        <TrendingUp className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>{locale === 'nl' ? 'Lijn' : 'Line'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setChartType('bar');
                          setActiveIdx(null);
                        }}
                        aria-label="Bar chart"
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-all ${
                          chartType === 'bar'
                            ? 'bg-white text-[#0F172A] shadow-xs'
                            : 'text-[#52637A] hover:text-[#0F172A]'
                        }`}
                      >
                        <BarChart3 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>{locale === 'nl' ? 'Staaf' : 'Bar'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {chartPosts.length === 0 || maxChartValue === 0 ? (
                  <div className="h-[210px] rounded-xl bg-[#F0F6FA] border border-dashed border-[#D5E2EC] flex items-center justify-center p-6 text-center text-xs text-[#52637A]">
                    {chartPosts.length === 0
                      ? locale === 'nl'
                        ? 'Geen berichten gevonden voor dit kanaalfilter.'
                        : 'No sent posts found for this channel filter.'
                      : locale === 'nl'
                      ? `Nog geen ${metricLabel.toLowerCase()}-cijfers gesynchroniseerd.`
                      : `Metrics not synced yet for ${metricLabel.toLowerCase()}.`}
                  </div>
                ) : (
                  <div key={chartType} className="animate-view-enter">
                    <svg
                      viewBox={`0 0 ${svgW} ${svgH}`}
                      className="w-full h-[218px] overflow-visible select-none"
                      role="img"
                      aria-label={metricLabel}
                    >
                      <defs>
                        <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#0ABAB5" stopOpacity="0.22" />
                          <stop offset="100%" stopColor="#0ABAB5" stopOpacity="0" />
                        </linearGradient>
                      </defs>

                      {/* Quiet Horizontal Hairline Gridlines */}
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
                              stroke="#E2ECF4"
                              strokeDasharray={frac === 0 ? undefined : '4 4'}
                            />
                            <text
                              x={padL - 8}
                              y={y + 4}
                              textAnchor="end"
                              className="fill-[#52637A] text-[10px] tabular-nums"
                            >
                              {metric === 'engagementRate'
                                ? `${tickVal.toFixed(1)}%`
                                : Math.round(tickVal).toLocaleString('en-US')}
                            </text>
                          </g>
                        );
                      })}

                      {chartType === 'line' ? (
                        (() => {
                          const coords = chartPosts.map((post, idx) => {
                            const x =
                              chartPosts.length === 1
                                ? padL + plotW / 2
                                : padL + (idx / (chartPosts.length - 1)) * plotW;
                            const val = chartValues[idx];
                            const y = padT + plotH - (val / safeMax) * plotH;
                            return { x, y, post, val };
                          });

                          const smoothD = buildSmoothPath(coords);
                          const baseBottom = padT + plotH;
                          const areaD =
                            coords.length > 1
                              ? `${smoothD} L ${coords[coords.length - 1].x} ${baseBottom} L ${coords[0].x} ${baseBottom} Z`
                              : '';

                          return (
                            <>
                              {areaD && <path d={areaD} fill={`url(#${areaGradId})`} />}
                              {coords.length > 1 && (
                                <path
                                  d={smoothD}
                                  fill="none"
                                  stroke="#0891B2"
                                  strokeWidth="2.2"
                                  strokeLinecap="round"
                                />
                              )}
                              {coords.map((c, idx) => {
                                const isActive = resolvedActiveIdx === idx;
                                const dateText = c.post.dueAt
                                  ? c.post.dueAt.slice(5, 10)
                                  : `#${idx + 1}`;
                                const slotW = plotW / Math.max(1, coords.length);
                                const labelVal = formatMetricValue(c.val, metric);
                                const pillW = Math.max(40, labelVal.length * 7 + 16);
                                const pillX = Math.min(
                                  Math.max(c.x - pillW / 2, padL),
                                  svgW - padR - pillW
                                );
                                const pillY = Math.max(2, c.y - 30);

                                return (
                                  <g
                                    key={c.post.id}
                                    tabIndex={0}
                                    role="button"
                                    aria-label={`${c.post.text || c.post.id}: ${labelVal}`}
                                    onMouseEnter={() => setActiveIdx(idx)}
                                    onFocus={() => setActiveIdx(idx)}
                                    onClick={() => setActiveIdx(idx)}
                                    className="cursor-pointer outline-none"
                                  >
                                    <rect
                                      x={c.x - slotW / 2}
                                      y={padT}
                                      width={slotW}
                                      height={plotH + padB}
                                      fill="transparent"
                                    />
                                    {isActive && (
                                      <line
                                        x1={c.x}
                                        x2={c.x}
                                        y1={padT}
                                        y2={baseBottom}
                                        stroke="#CBD5E1"
                                        strokeDasharray="3 3"
                                      />
                                    )}
                                    <circle
                                      cx={c.x}
                                      cy={c.y}
                                      r={isActive ? 5.5 : 3.5}
                                      fill={isActive ? '#0891B2' : '#FFFFFF'}
                                      stroke="#0891B2"
                                      strokeWidth="2"
                                    />
                                    {isActive && (
                                      <g>
                                        <rect
                                          x={pillX}
                                          y={pillY}
                                          width={pillW}
                                          height={20}
                                          rx={6}
                                          fill="#0F172A"
                                        />
                                        <text
                                          x={pillX + pillW / 2}
                                          y={pillY + 13.5}
                                          textAnchor="middle"
                                          className="fill-white text-[10.5px] font-semibold tabular-nums"
                                        >
                                          {labelVal}
                                        </text>
                                      </g>
                                    )}
                                    <text
                                      x={c.x}
                                      y={svgH - 8}
                                      textAnchor="middle"
                                      className={`text-[10px] tabular-nums ${
                                        isActive
                                          ? 'fill-[#0F172A] font-semibold'
                                          : 'fill-[#52637A]'
                                      }`}
                                    >
                                      {dateText}
                                    </text>
                                  </g>
                                );
                              })}
                            </>
                          );
                        })()
                      ) : (
                        chartPosts.map((post, idx) => {
                          const val = chartValues[idx];
                          const slotW = plotW / chartPosts.length;
                          const barW = Math.min(32, Math.max(12, slotW * 0.52));
                          const cx = padL + slotW * idx + slotW / 2;
                          const x = cx - barW / 2;
                          const barH = Math.max(val > 0 ? 5 : 0, (val / safeMax) * plotH);
                          const y = padT + plotH - barH;
                          const isActive = resolvedActiveIdx === idx;
                          const dateText = post.dueAt ? post.dueAt.slice(5, 10) : `#${idx + 1}`;
                          const labelVal = formatMetricValue(val, metric);
                          const pillW = Math.max(40, labelVal.length * 7 + 16);
                          const pillX = Math.min(
                            Math.max(cx - pillW / 2, padL),
                            svgW - padR - pillW
                          );
                          const pillY = Math.max(2, y - 28);

                          return (
                            <g
                              key={`${post.id}-${metric}`}
                              tabIndex={0}
                              role="button"
                              aria-label={`${post.text || post.id}: ${labelVal}`}
                              onMouseEnter={() => setActiveIdx(idx)}
                              onFocus={() => setActiveIdx(idx)}
                              onClick={() => setActiveIdx(idx)}
                              className="cursor-pointer outline-none"
                            >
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
                                fill={isActive ? '#0891B2' : '#D4E3EE'}
                                style={{ animationDelay: `${idx * 30}ms` }}
                                className="animate-bar-rise transition-colors duration-150"
                              />
                              {isActive && (
                                <g>
                                  <rect
                                    x={pillX}
                                    y={pillY}
                                    width={pillW}
                                    height={20}
                                    rx={6}
                                    fill="#0F172A"
                                  />
                                  <text
                                    x={pillX + pillW / 2}
                                    y={pillY + 13.5}
                                    textAnchor="middle"
                                    className="fill-white text-[10.5px] font-semibold tabular-nums"
                                  >
                                    {labelVal}
                                  </text>
                                </g>
                              )}
                              <text
                                x={cx}
                                y={svgH - 8}
                                textAnchor="middle"
                                className={`text-[10px] tabular-nums ${
                                  isActive
                                    ? 'fill-[#0F172A] font-semibold'
                                    : 'fill-[#52637A]'
                                }`}
                              >
                                {dateText}
                              </text>
                            </g>
                          );
                        })
                      )}
                    </svg>

                    {/* Always-Visible Active Post Summary Strip */}
                    {activePost && (
                      <div className="mt-3 p-3 rounded-xl bg-[#E8F1F6]/85 border border-[#D5E2EC] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 text-xs overflow-hidden">
                        <div className="w-full sm:w-auto sm:flex-1 flex items-center gap-2 min-w-0">
                          {platformFilter === 'all' ? (
                            <span
                              aria-label={locale === 'nl' ? 'Alle kanalen' : 'All channels'}
                              title={locale === 'nl' ? 'Alle kanalen' : 'All channels'}
                              className="h-[18px] w-[18px] rounded-[5px] bg-[#E6F7F7] border border-[#99E2DF] text-[#0F766E] inline-flex items-center justify-center shrink-0"
                            >
                              <Layers className="h-3 w-3" strokeWidth={2} />
                            </span>
                          ) : (
                            <PlatformIcon platform={platformFilter} size={15} className="shrink-0" />
                          )}
                          <span className="font-semibold text-[#0F172A] truncate min-w-0 flex-1">
                            {activePost.text || activePost.id}
                          </span>
                          <span className="text-[11px] text-[#52637A] shrink-0 tabular-nums">
                            {activePost.dueAt ? activePost.dueAt.slice(0, 10) : '—'}
                          </span>
                        </div>
                        <div className="w-full sm:w-auto flex flex-wrap items-center gap-1.5 sm:shrink-0 tabular-nums">
                          <span className="px-2 py-0.5 rounded-md bg-white border border-[#D5E2EC] text-[#52637A]">
                            <strong className="text-[#0F172A]">
                              {activePost.impressions !== null
                                ? activePost.impressions.toLocaleString('en-US')
                                : '—'}
                            </strong>{' '}
                            {locale === 'nl' ? 'weerg.' : 'imp.'}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-white border border-[#D5E2EC] text-[#52637A]">
                            <strong className="text-[#0F172A]">
                              {activePost.reactions !== null
                                ? activePost.reactions.toLocaleString('en-US')
                                : '—'}
                            </strong>{' '}
                            react.
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-white border border-[#D5E2EC] text-[#52637A]">
                            <strong className="text-[#0F172A]">
                              {activePost.comments !== null
                                ? activePost.comments.toLocaleString('en-US')
                                : '—'}
                            </strong>{' '}
                            comm.
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-white border border-[#D5E2EC] font-semibold text-[#0F172A]">
                            {activePost.engagementRate !== null
                              ? `${activePost.engagementRate.toFixed(1)}%`
                              : '—'}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Channel Share Card (Clean Minimal Ring + Legend) */}
              <div
                style={{ animationDelay: '60ms' }}
                className="animate-card-reveal card-calm rounded-2xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#52637A]">
                    {locale === 'nl' ? 'Kanaalverdeling' : 'Channel Share'}
                  </div>
                  <p className="text-xs text-[#52637A] mt-1">
                    {donutData.useImpressions
                      ? locale === 'nl'
                        ? 'Op basis van weergaven'
                        : 'By impressions'
                      : locale === 'nl'
                      ? 'Op basis van berichten'
                      : 'By posts'}
                  </p>
                </div>

                {/* Airy SVG Donut Ring */}
                <div className="my-5 flex items-center justify-center">
                  <div className="relative w-[152px] h-[152px] flex items-center justify-center">
                    <svg viewBox="0 0 144 144" className="w-full h-full -rotate-90">
                      <circle
                        cx="72"
                        cy="72"
                        r={radius}
                        fill="none"
                        stroke="#E8F1F6"
                        strokeWidth="10"
                      />
                      {donutData.total > 0 &&
                        donutData.slices.reduce<{ offset: number; elements: React.ReactNode[] }>(
                          (acc, slice) => {
                            if (slice.value <= 0) return acc;
                            const rawDash = (slice.value / donutData.total) * circumference;
                            const gap = donutData.activeSlices > 1 ? 6 : 0;
                            const drawDash = Math.max(2, rawDash - gap);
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
                                strokeWidth="10"
                                strokeLinecap={donutData.activeSlices > 1 ? 'round' : 'butt'}
                                strokeDasharray={`${drawDash} ${circumference}`}
                                strokeDashoffset={-(acc.offset + gap / 2)}
                                opacity={isDimmed ? 0.25 : 1}
                                onClick={() =>
                                  setPlatformFilter((cur) =>
                                    cur === slice.platform ? 'all' : slice.platform
                                  )
                                }
                                className="cursor-pointer transition-opacity duration-200"
                              />
                            );
                            return {
                              offset: acc.offset + rawDash,
                              elements: [...acc.elements, el],
                            };
                          },
                          { offset: 0, elements: [] }
                        ).elements}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                      <span className="text-xl font-bold text-[#0F172A] tabular-nums leading-tight">
                        {donutData.total.toLocaleString('en-US')}
                      </span>
                      <span className="text-[11px] font-medium text-[#52637A] mt-0.5">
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

                {/* Minimalist Interactive Legend Rows */}
                <div className="space-y-2">
                  {donutData.slices.map((slice) => {
                    const active = platformFilter === slice.platform;
                    return (
                      <button
                        key={slice.platform}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setPlatformFilter((cur) =>
                            cur === slice.platform ? 'all' : slice.platform
                          )
                        }
                        className={`w-full px-3 py-2 rounded-xl text-xs cursor-pointer transition-colors space-y-1.5 border ${
                          active
                            ? 'bg-[#E6F7F7]/85 border-[#0ABAB5]/55 font-semibold'
                            : 'bg-white/85 border-[#D5E2EC] hover:bg-[#EFF6FA]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2 min-w-0">
                            <PlatformIcon platform={slice.platform} size={15} className="shrink-0" />
                            <span className="text-[#0F172A] truncate font-medium">
                              {slice.label}
                            </span>
                          </span>
                          <span className="flex items-center gap-2 shrink-0 tabular-nums">
                            <span className="font-semibold text-[#0F172A]">
                              {slice.value.toLocaleString('en-US')}
                            </span>
                            <span className="text-[#52637A] w-9 text-right">
                              {slice.pct.toFixed(0)}%
                            </span>
                          </span>
                        </div>
                        <div className="h-1 w-full rounded-full bg-[#E8F1F6] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(slice.pct > 0 ? 4 : 0, slice.pct)}%`,
                              backgroundColor: slice.color,
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Unified 4-Column Horizontal KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
            {(
              [
                {
                  key: 'impressions',
                  delay: '80ms',
                  label: t.kpiImpressions,
                  value: totals.impressions.toLocaleString('en-US'),
                  sub: platformFilter === 'all' ? t.allPlatforms : PLATFORM_LABEL[platformFilter],
                  subClass: 'text-[#52637A]',
                  icon: Eye,
                  echoClass: 'text-[#0284C7]',
                  glowClass: 'bg-[#0284C7]',
                },
                {
                  key: 'posts',
                  delay: '120ms',
                  label: t.kpiPosts,
                  value: sortedPosts.length,
                  sub: locale === 'nl' ? 'Verzonden berichten' : 'Published posts',
                  subClass: 'text-[#52637A]',
                  icon: Send,
                  echoClass: 'text-[#6366F1]',
                  glowClass: 'bg-[#6366F1]',
                },
                {
                  key: 'reactions',
                  delay: '160ms',
                  label: t.kpiReactions,
                  value: totals.reactions.toLocaleString('en-US'),
                  sub: `${totals.comments.toLocaleString('en-US')} ${
                    locale === 'nl' ? 'reacties & opm.' : 'comments'
                  }`,
                  subClass: 'text-[#52637A]',
                  icon: Heart,
                  echoClass: 'text-[#E11D48]',
                  glowClass: 'bg-[#E11D48]',
                },
                {
                  key: 'engagement',
                  delay: '200ms',
                  label: t.kpiAvgEng,
                  value: totals.avgRate !== null ? `${totals.avgRate}%` : '—',
                  sub: locale === 'nl' ? 'Gemiddelde interactie' : 'Average rate',
                  subClass: 'text-[#0F766E] font-medium',
                  icon: TrendingUp,
                  echoClass: 'text-[#0F766E]',
                  glowClass: 'bg-[#0F766E]',
                },
              ] as const
            ).map((kpi) => {
              const KpiIcon = kpi.icon;
              return (
                <div
                  key={kpi.key}
                  style={{ animationDelay: kpi.delay }}
                  className="group relative overflow-hidden animate-card-reveal card-calm rounded-2xl p-5 pr-14"
                >
                  <div className="min-w-0 relative z-10">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#52637A] truncate">
                      {kpi.label}
                    </div>
                    <div className="text-2xl font-bold text-[#0F172A] mt-1.5 tabular-nums tracking-tight leading-tight">
                      {kpi.value}
                    </div>
                    <div className={`text-xs mt-1 truncate tabular-nums ${kpi.subClass}`}>
                      {kpi.sub}
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute -right-4 -bottom-4 h-24 w-24 rounded-full blur-2xl opacity-0 group-hover:opacity-25 transition-opacity duration-300 ${kpi.glowClass}`}
                  />
                  <KpiIcon
                    aria-hidden="true"
                    className={`pointer-events-none absolute right-2.5 bottom-2 h-14 w-14 opacity-[0.13] group-hover:opacity-[0.36] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110 group-hover:-rotate-3 ${kpi.echoClass}`}
                    strokeWidth={1.5}
                  />
                </div>
              );
            })}
          </div>

          {sortedPosts.length === 0 ? (
            <div className="card-calm rounded-2xl p-10 text-center text-sm text-[#52637A]">
              {t.emptyPosts}
            </div>
          ) : (
            <div className="card-calm-static rounded-2xl overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#EFF6FA] border-b border-[#D5E2EC] text-[11px] font-semibold uppercase tracking-wider text-[#52637A]">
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
                    <tr
                      key={p.id}
                      className="border-b border-[#E8F1F6] last:border-none hover:bg-[#EFF6FA]/80 transition-colors"
                    >
                      <td className="py-3.5 px-4 max-w-sm truncate font-medium text-[#0F172A]">
                        {p.text || p.id}
                      </td>
                      <td className="py-3.5 px-4 capitalize">
                        <span className="inline-flex items-center gap-2">
                          <PlatformIcon platform={p.platform} size={16} />
                          <span>{p.platform}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums text-[#52637A]">
                        {p.dueAt ? p.dueAt.slice(0, 10) : '—'}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums font-semibold text-[#0F172A]">
                        {p.impressions !== null ? p.impressions.toLocaleString('en-US') : '—'}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums text-[#0F172A]">
                        {p.reactions !== null ? p.reactions.toLocaleString('en-US') : '—'}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums text-[#0F172A]">
                        {p.comments !== null ? p.comments.toLocaleString('en-US') : '—'}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums font-bold text-[#0F172A]">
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
