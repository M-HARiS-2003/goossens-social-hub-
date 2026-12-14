'use client';

import { useCallback, useRef, useState } from 'react';
import {
  Activity,
  Calendar,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  FileEdit,
  Image as ImageIcon,
  Layers,
  PenSquare,
  Plug,
  QrCode,
} from 'lucide-react';
import { COPY, type Locale, type ViewId } from '@/lib/i18n';

interface SidebarProps {
  isOpen: boolean;
  locale: Locale;
  workspace: 'social' | 'machines';
  onSelectWorkspace: (ws: 'social' | 'machines') => void;
  qrTab: 'submissions' | 'qr';
  onSelectQrTab: (tab: 'submissions' | 'qr') => void;
  submissionCount: number;
  activeView: ViewId;
  planningMode: 'list' | 'calendar';
  planningFilter: 'all' | 'scheduled' | 'draft';
  onSelectNav: (
    view: ViewId,
    opts?: { planningMode?: 'list' | 'calendar'; planningFilter?: 'all' | 'scheduled' | 'draft' }
  ) => void;
  bufferConfigured: boolean;
  onOpenConnector: () => void;
  planCount: number;
  draftCount: number;
  mediaCount: number;
}

export function Sidebar({
  isOpen,
  locale,
  workspace,
  onSelectWorkspace,
  qrTab,
  onSelectQrTab,
  submissionCount,
  activeView,
  planningMode,
  planningFilter,
  onSelectNav,
  bufferConfigured,
  onOpenConnector,
  planCount,
  draftCount,
  mediaCount,
}: SidebarProps) {
  const t = COPY[locale];
  const [wsOpen, setWsOpen] = useState(false);
  const [planningOpen, setPlanningOpen] = useState(true);

  // Spring-like gliding hover highlight across primary & secondary nav buttons
  const navContainerRef = useRef<HTMLDivElement | null>(null);
  const [hoverRect, setHoverRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    visible: boolean;
  }>({ top: 0, left: 0, width: 0, height: 40, visible: false });

  const handleNavHover = useCallback((el: HTMLElement | null) => {
    if (!el || !navContainerRef.current) return;
    const containerRect = navContainerRef.current.getBoundingClientRect();
    const itemRect = el.getBoundingClientRect();
    setHoverRect({
      top: itemRect.top - containerRect.top + navContainerRef.current.scrollTop,
      left: itemRect.left - containerRect.left,
      width: itemRect.width,
      height: itemRect.height,
      visible: true,
    });
  }, []);

  const clearNavHover = useCallback(() => {
    setHoverRect((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  }, []);

  const mobileItems: Array<{ id: ViewId; label: string; icon: React.ElementType }> = [
    { id: 'compose', label: t.nav.compose, icon: PenSquare },
    { id: 'planning', label: t.nav.planning, icon: Calendar },
    { id: 'media', label: t.nav.media, icon: ImageIcon },
    { id: 'analytics', label: t.nav.analytics, icon: Activity },
  ];

  const primaryBase =
    'group relative min-h-[42px] w-full flex items-center justify-between px-3 rounded-xl text-sm transition-all duration-200 cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/25';
  const primaryActive =
    'bg-gradient-to-r from-[#D94E00]/16 via-[#1C1F2A] to-[#161922] text-white font-semibold border border-white/[0.09] shadow-[0_4px_14px_rgba(0,0,0,0.28)]';
  const primaryIdle =
    'text-gray-300 hover:text-white border border-transparent font-medium';

  return (
    <>
      {/* Clean Legacy Dark Graphite Sidebar (#0E0F12) with 21st.dev Spring Hover & Micro-motion */}
      <aside
        className={`hidden md:block h-screen sticky top-0 shrink-0 overflow-hidden bg-[#0E0F12] text-white border-r border-[#1F222A] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isOpen ? 'w-[256px] opacity-100' : 'w-0 opacity-0 border-r-0'
        }`}
      >
        <div className="w-[256px] h-full flex flex-col p-4">
          {/* Clean Logo Directly on Dark Graphite Surface */}
          <div className="relative px-2 pb-4 mb-4 border-b border-[#1F222A]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/goossens-logo-white.png"
              alt="Goossens Heftrucks"
              className="h-9 w-auto object-contain"
            />
            <button
              type="button"
              onClick={() => setWsOpen((v) => !v)}
              className="mt-2.5 w-full flex items-center justify-between text-xs text-gray-400 hover:text-gray-200 transition-colors cursor-pointer"
            >
              <span>{workspace === 'machines' ? 'Machines & QR · Lochristi' : t.brandSub}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-gray-500 transition-transform duration-200 ${
                  wsOpen ? 'rotate-180' : ''
                }`}
                strokeWidth={1.5}
              />
            </button>

            {wsOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setWsOpen(false)} />
                <div className="animate-panel-pop absolute top-[74px] left-0 w-full bg-[#15171E] border border-[#262A36] rounded-xl shadow-xl z-40 p-1.5 flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectWorkspace('social');
                      setWsOpen(false);
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-between cursor-pointer text-left transition-colors ${
                      workspace === 'social'
                        ? 'bg-[#1F232D] text-white'
                        : 'text-gray-300 hover:bg-[#1A1D26] hover:text-white'
                    }`}
                  >
                    <span>Social Hub</span>
                    {workspace === 'social' && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#D94E00]/20 text-[#FF7A33]">
                        {locale === 'nl' ? 'Actief' : 'Active'}
                      </span>
                    )}
                  </button>
                  <div className="h-px bg-[#262A36] my-1 mx-1" />
                  <button
                    type="button"
                    onClick={() => {
                      onSelectWorkspace('machines');
                      setWsOpen(false);
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-between cursor-pointer text-left transition-colors ${
                      workspace === 'machines'
                        ? 'bg-[#1F232D] text-white'
                        : 'text-gray-300 hover:bg-[#1A1D26] hover:text-white'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>Machines & QR</span>
                    </span>
                    {workspace === 'machines' ? (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#D94E00]/20 text-[#FF7A33]">
                        {locale === 'nl' ? 'Actief' : 'Active'}
                      </span>
                    ) : submissionCount > 0 ? (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#252935] text-gray-300 tabular-nums">
                        {submissionCount}
                      </span>
                    ) : null}
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Grouped Navigation with Gliding Spring Highlight */}
          <nav
            ref={navContainerRef}
            onMouseLeave={clearNavHover}
            aria-label="Primary navigation"
            className="relative flex-1 overflow-y-auto no-scrollbar space-y-5"
          >
            {/* Gliding Spring Highlight Pill */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 rounded-xl bg-white/[0.06] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: `translate3d(${hoverRect.left}px, ${hoverRect.top}px, 0)`,
                width: hoverRect.width > 0 ? `${hoverRect.width}px` : '100%',
                height: `${hoverRect.height}px`,
                opacity: hoverRect.visible ? 1 : 0,
              }}
            />

            {workspace === 'machines' ? (
              <div className="relative space-y-1">
                <div className="px-2.5 mb-2 text-[10px] font-semibold tracking-[0.12em] text-gray-500 uppercase">
                  {locale === 'nl' ? 'Service & QR' : 'Service & QR'}
                </div>

                <button
                  type="button"
                  onMouseEnter={(e) => handleNavHover(e.currentTarget)}
                  onClick={() => onSelectQrTab('submissions')}
                  className={`${primaryBase} ${
                    qrTab === 'submissions' ? primaryActive : primaryIdle
                  }`}
                >
                  {qrTab === 'submissions' && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-full bg-[#D94E00] shadow-[0_0_10px_rgba(217,78,0,0.8)]"
                    />
                  )}
                  <span className="flex items-center gap-2.5 transition-transform duration-200 group-hover:translate-x-0.5">
                    <ClipboardList
                      className={`w-[17px] h-[17px] transition-colors duration-200 ${
                        qrTab === 'submissions'
                          ? 'text-[#FF7A33]'
                          : 'text-gray-400 group-hover:text-white'
                      }`}
                      strokeWidth={1.5}
                    />
                    <span>{locale === 'nl' ? 'Meldingen' : 'Submissions'}</span>
                  </span>
                  {submissionCount > 0 && (
                    <span
                      className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${
                        qrTab === 'submissions'
                          ? 'bg-[#D94E00]/20 text-[#FF7A33]'
                          : 'bg-[#252935] text-gray-300'
                      }`}
                    >
                      {submissionCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onMouseEnter={(e) => handleNavHover(e.currentTarget)}
                  onClick={() => onSelectQrTab('qr')}
                  className={`${primaryBase} ${qrTab === 'qr' ? primaryActive : primaryIdle}`}
                >
                  {qrTab === 'qr' && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-full bg-[#D94E00] shadow-[0_0_10px_rgba(217,78,0,0.8)]"
                    />
                  )}
                  <span className="flex items-center gap-2.5 transition-transform duration-200 group-hover:translate-x-0.5">
                    <QrCode
                      className={`w-[17px] h-[17px] transition-colors duration-200 ${
                        qrTab === 'qr'
                          ? 'text-[#FF7A33]'
                          : 'text-gray-400 group-hover:text-white'
                      }`}
                      strokeWidth={1.5}
                    />
                    <span>{locale === 'nl' ? 'QR-code' : 'QR Code'}</span>
                  </span>
                </button>
              </div>
            ) : (
              <>
                {/* Group 1: Publishing */}
                <div className="relative space-y-1">
              <div className="px-2.5 mb-2 text-[10px] font-semibold tracking-[0.12em] text-gray-500 uppercase">
                {locale === 'nl' ? 'Publiceren' : 'Publishing'}
              </div>

              <button
                type="button"
                onMouseEnter={(e) => handleNavHover(e.currentTarget)}
                onClick={() => onSelectNav('compose')}
                className={`${primaryBase} ${activeView === 'compose' ? primaryActive : primaryIdle}`}
              >
                {activeView === 'compose' && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-full bg-[#D94E00] shadow-[0_0_10px_rgba(217,78,0,0.8)]"
                  />
                )}
                <span className="flex items-center gap-2.5 transition-transform duration-200 group-hover:translate-x-0.5">
                  <PenSquare
                    className={`w-[17px] h-[17px] transition-colors duration-200 ${
                      activeView === 'compose'
                        ? 'text-[#FF7A33]'
                        : 'text-gray-400 group-hover:text-white'
                    }`}
                    strokeWidth={1.5}
                  />
                  <span>{t.nav.compose}</span>
                </span>
              </button>

              {/* Expandable Planning Item */}
              <div>
                <button
                  type="button"
                  onMouseEnter={(e) => handleNavHover(e.currentTarget)}
                  onClick={() => {
                    setPlanningOpen((v) => !v);
                    if (activeView !== 'planning') {
                      onSelectNav('planning', { planningMode: 'list', planningFilter: 'all' });
                    }
                  }}
                  className={`${primaryBase} ${
                    activeView === 'planning'
                      ? 'bg-[#191C25] text-white font-semibold border border-white/[0.08]'
                      : primaryIdle
                  }`}
                >
                  <span className="flex items-center gap-2.5 transition-transform duration-200 group-hover:translate-x-0.5">
                    <Calendar
                      className={`w-[17px] h-[17px] transition-colors duration-200 ${
                        activeView === 'planning'
                          ? 'text-[#FF7A33]'
                          : 'text-gray-400 group-hover:text-white'
                      }`}
                      strokeWidth={1.5}
                    />
                    <span>{t.nav.planning}</span>
                  </span>
                  <ChevronRight
                    className={`w-3.5 h-3.5 text-gray-500 transition-transform duration-200 ${
                      planningOpen ? 'rotate-90 text-gray-300' : ''
                    }`}
                    strokeWidth={1.75}
                  />
                </button>

                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    planningOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden min-h-0 relative flex flex-col gap-0.5 mt-1 pl-[28px] pr-0.5 py-0.5">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-2 bottom-2 left-[20px] w-px bg-white/[0.08]"
                    />

                    {(
                      [
                        {
                          key: 'all',
                          label: locale === 'nl' ? 'Alle berichten' : 'Queue List',
                          icon: Layers,
                          badge: planCount > 0 ? planCount : undefined,
                          active:
                            activeView === 'planning' &&
                            planningMode === 'list' &&
                            planningFilter !== 'draft',
                          onClick: () =>
                            onSelectNav('planning', { planningMode: 'list', planningFilter: 'all' }),
                        },
                        {
                          key: 'calendar',
                          label: t.planning.calendar,
                          icon: CalendarDays,
                          badge: undefined,
                          active: activeView === 'planning' && planningMode === 'calendar',
                          onClick: () =>
                            onSelectNav('planning', {
                              planningMode: 'calendar',
                              planningFilter: 'all',
                            }),
                        },
                        {
                          key: 'draft',
                          label: t.planning.groups.draft,
                          icon: FileEdit,
                          badge: draftCount > 0 ? draftCount : undefined,
                          active:
                            activeView === 'planning' &&
                            planningMode === 'list' &&
                            planningFilter === 'draft',
                          onClick: () =>
                            onSelectNav('planning', {
                              planningMode: 'list',
                              planningFilter: 'draft',
                            }),
                        },
                      ] as const
                    ).map((sub, idx) => {
                      const SubIcon = sub.icon;
                      return (
                        <button
                          key={sub.key}
                          type="button"
                          onMouseEnter={(e) => handleNavHover(e.currentTarget)}
                          onClick={sub.onClick}
                          style={{ transitionDelay: planningOpen ? `${idx * 45}ms` : '0ms' }}
                          className={`group relative w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/25 ${
                            planningOpen
                              ? 'opacity-100 translate-y-0'
                              : 'opacity-0 -translate-y-1.5 pointer-events-none'
                          } ${
                            sub.active
                              ? 'bg-white/[0.08] text-white font-semibold border border-white/[0.08]'
                              : 'text-gray-400 hover:text-white border border-transparent'
                          }`}
                        >
                          {/* Active Indicator Pill Centered on Guide Rail (no horizontal dashes) */}
                          {sub.active && (
                            <span
                              aria-hidden="true"
                              className="absolute -left-[9px] top-1/2 -translate-y-1/2 w-[2.5px] h-4 rounded-full bg-[#D94E00] shadow-[0_0_8px_rgba(217,78,0,0.85)]"
                            />
                          )}
                          <span className="flex items-center gap-2.5 transition-transform duration-200 group-hover:translate-x-0.5">
                            <SubIcon
                              className={`w-3.5 h-3.5 transition-colors duration-200 ${
                                sub.active
                                  ? 'text-[#FF7A33]'
                                  : 'text-gray-500 group-hover:text-gray-200'
                              }`}
                              strokeWidth={1.5}
                            />
                            <span>{sub.label}</span>
                          </span>
                          {sub.badge !== undefined && (
                            <span
                              className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums transition-colors ${
                                sub.active
                                  ? 'bg-[#D94E00]/20 text-[#FF7A33]'
                                  : 'bg-[#252935] text-gray-300'
                              }`}
                            >
                              {sub.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Group 2: Library & Insights */}
            <div className="relative space-y-1 border-t border-white/[0.06] pt-4">
              <div className="px-2.5 mb-2 text-[10px] font-semibold tracking-[0.12em] text-gray-500 uppercase">
                {locale === 'nl' ? 'Bibliotheek' : 'Library & Insights'}
              </div>

              <button
                type="button"
                onMouseEnter={(e) => handleNavHover(e.currentTarget)}
                onClick={() => onSelectNav('media')}
                className={`${primaryBase} ${activeView === 'media' ? primaryActive : primaryIdle}`}
              >
                {activeView === 'media' && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-full bg-[#D94E00] shadow-[0_0_10px_rgba(217,78,0,0.8)]"
                  />
                )}
                <span className="flex items-center gap-2.5 transition-transform duration-200 group-hover:translate-x-0.5">
                  <ImageIcon
                    className={`w-[17px] h-[17px] transition-colors duration-200 ${
                      activeView === 'media'
                        ? 'text-[#FF7A33]'
                        : 'text-gray-400 group-hover:text-white'
                    }`}
                    strokeWidth={1.5}
                  />
                  <span>{t.nav.media}</span>
                </span>
                {mediaCount > 0 && (
                  <span
                    className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${
                      activeView === 'media'
                        ? 'bg-[#D94E00]/20 text-[#FF7A33]'
                        : 'bg-[#252935] text-gray-300'
                    }`}
                  >
                    {mediaCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onMouseEnter={(e) => handleNavHover(e.currentTarget)}
                onClick={() => onSelectNav('analytics')}
                className={`${primaryBase} ${
                  activeView === 'analytics' ? primaryActive : primaryIdle
                }`}
              >
                {activeView === 'analytics' && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-full bg-[#D94E00] shadow-[0_0_10px_rgba(217,78,0,0.8)]"
                  />
                )}
                <span className="flex items-center gap-2.5 transition-transform duration-200 group-hover:translate-x-0.5">
                  <Activity
                    className={`w-[17px] h-[17px] transition-colors duration-200 ${
                      activeView === 'analytics'
                        ? 'text-[#FF7A33]'
                        : 'text-gray-400 group-hover:text-white'
                    }`}
                    strokeWidth={1.5}
                  />
                  <span>{t.nav.analytics}</span>
                </span>
              </button>
            </div>
              </>
            )}
          </nav>

          {/* Refined Bottom Channel Status Button with Pulsing Indicator */}
          <div className="mt-auto pt-3 border-t border-[#1F222A] space-y-2.5">
            {workspace === 'social' && (
              <button
                type="button"
                onClick={onOpenConnector}
                className="group w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#15171E] hover:bg-[#191C26] border border-[#262A36] hover:border-white/[0.14] text-left cursor-pointer transition-all duration-200 active:scale-[0.98]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-8 w-8 rounded-lg bg-white/[0.05] text-gray-300 group-hover:text-white inline-flex items-center justify-center shrink-0 transition-colors">
                    <Plug className="h-4 w-4" strokeWidth={1.5} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {t.bufferCard.title}
                    </div>
                    <div className="text-[11px] text-gray-400 flex items-center gap-1.5 mt-0.5">
                      <span className="relative flex h-2 w-2 shrink-0">
                        {bufferConfigured && (
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-65" />
                        )}
                        <span
                          className={`relative inline-flex rounded-full h-2 w-2 ${
                            bufferConfigured ? 'bg-emerald-400' : 'bg-amber-400'
                          }`}
                        />
                      </span>
                      <span>{bufferConfigured ? t.bufferCard.connected : t.bufferCard.waiting}</span>
                    </div>
                  </div>
                </div>
                <ChevronRight
                  className="w-3.5 h-3.5 text-gray-500 group-hover:text-gray-300 group-hover:translate-x-0.5 transition-all duration-200 shrink-0"
                  strokeWidth={1.5}
                />
              </button>
            )}

            <div className="px-1 text-[11px] text-gray-500">
              Goossens BV · 09 356 39 69
            </div>
          </div>
        </div>
      </aside>

      {/* Sliding Pill Mobile Bottom Nav (tabs-08 inspired) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#0E0F12]/95 backdrop-blur-md border-t border-white/[0.08] px-2 py-2"
        aria-label="Mobile navigation"
      >
        {workspace === 'machines' ? (
          <div className="relative grid grid-cols-2">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-1/2 p-0.5 transition-transform duration-250 ease-[cubic-bezier(0.34,1.25,0.64,1)]"
              style={{
                transform: `translateX(${qrTab === 'qr' ? 100 : 0}%)`,
              }}
            >
              <div className="relative h-full w-full rounded-xl bg-gradient-to-b from-[#D94E00]/22 to-[#D94E00]/8 border border-[#D94E00]/35">
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-[2px] rounded-full bg-[#D94E00]" />
              </div>
            </div>

            {(
              [
                {
                  id: 'submissions' as const,
                  label: locale === 'nl' ? 'Meldingen' : 'Submissions',
                  icon: ClipboardList,
                },
                {
                  id: 'qr' as const,
                  label: locale === 'nl' ? 'QR-code' : 'QR Code',
                  icon: QrCode,
                },
              ] as const
            ).map((item) => {
              const active = qrTab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectQrTab(item.id)}
                  className={`relative z-10 min-h-[44px] px-2 flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium rounded-xl transition-colors active:scale-95 cursor-pointer ${
                    active ? 'text-white font-semibold' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] transition-colors ${
                      active ? 'text-[#FF7A33]' : ''
                    }`}
                    strokeWidth={1.5}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="relative grid grid-cols-4">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-1/4 p-0.5 transition-transform duration-250 ease-[cubic-bezier(0.34,1.25,0.64,1)]"
              style={{
                transform: `translateX(${Math.max(
                  0,
                  mobileItems.findIndex((m) => m.id === activeView)
                ) * 100}%)`,
              }}
            >
              <div className="relative h-full w-full rounded-xl bg-gradient-to-b from-[#D94E00]/22 to-[#D94E00]/8 border border-[#D94E00]/35">
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-[2px] rounded-full bg-[#D94E00]" />
              </div>
            </div>

            {mobileItems.map((item) => {
              const active = activeView === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectNav(item.id)}
                  className={`relative z-10 min-h-[44px] px-2 flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium rounded-xl transition-colors active:scale-95 cursor-pointer ${
                    active ? 'text-white font-semibold' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] transition-colors ${
                      active ? 'text-[#FF7A33]' : ''
                    }`}
                    strokeWidth={1.5}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </nav>
    </>
  );
}
