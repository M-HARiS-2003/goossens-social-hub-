'use client';

import { useState } from 'react';
import {
  Activity,
  Calendar,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  FileEdit,
  Image as ImageIcon,
  Layers,
  PenSquare,
  Plug,
  QrCode,
  Search,
} from 'lucide-react';
import { COPY, type Locale, type ViewId } from '@/lib/i18n';

interface SidebarProps {
  isOpen: boolean;
  locale: Locale;
  activeView: ViewId;
  planningMode: 'list' | 'calendar';
  planningFilter: 'all' | 'scheduled' | 'draft';
  onSelectNav: (
    view: ViewId,
    opts?: { planningMode?: 'list' | 'calendar'; planningFilter?: 'all' | 'scheduled' | 'draft' }
  ) => void;
  onOpenSearch: () => void;
  bufferConfigured: boolean;
  onOpenConnector: () => void;
  planCount: number;
  draftCount: number;
  mediaCount: number;
}

export function Sidebar({
  isOpen,
  locale,
  activeView,
  planningMode,
  planningFilter,
  onSelectNav,
  onOpenSearch,
  bufferConfigured,
  onOpenConnector,
  planCount,
  draftCount,
  mediaCount,
}: SidebarProps) {
  const t = COPY[locale];
  const [wsOpen, setWsOpen] = useState(false);
  const [planningOpen, setPlanningOpen] = useState(true);

  const mobileItems: Array<{ id: ViewId; label: string; icon: React.ElementType }> = [
    { id: 'compose', label: t.nav.compose, icon: PenSquare },
    { id: 'planning', label: t.nav.planning, icon: Calendar },
    { id: 'media', label: t.nav.media, icon: ImageIcon },
    { id: 'analytics', label: t.nav.analytics, icon: Activity },
  ];

  return (
    <>
      {/* Collapsible Calm Light Sidebar */}
      <aside
        className={`hidden md:block h-screen sticky top-0 shrink-0 overflow-hidden bg-[#F3F2EE] border-r border-black/[0.06] transition-all duration-300 ease-in-out ${
          isOpen ? 'w-[256px] opacity-100' : 'w-0 opacity-0 border-r-0'
        }`}
      >
        <div className="w-[256px] h-full flex flex-col p-3.5">
          {/* Workspace Switcher */}
          <div className="relative mb-3">
            <button
              type="button"
              onClick={() => setWsOpen((v) => !v)}
              className="w-full flex items-center justify-between px-2 py-2 rounded-xl hover:bg-black/[0.04] transition-colors cursor-pointer group text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {/* Single brand mark */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/goossens-icon.jpg"
                  alt="Goossens Heftrucks"
                  className="w-8 h-8 rounded-lg object-cover ring-1 ring-black/10 shrink-0"
                />
                <div className="flex flex-col min-w-0">
                  <span className="text-[13px] font-semibold leading-tight text-[#14161F] truncate">
                    Goossens Heftrucks
                  </span>
                  <span className="text-[11px] text-gray-500 leading-tight mt-0.5 truncate">
                    Social Hub · Lochristi
                  </span>
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-gray-400 group-hover:text-[#14161F] transition-transform shrink-0 ${
                  wsOpen ? 'rotate-180' : ''
                }`}
                strokeWidth={1.5}
              />
            </button>

            {wsOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setWsOpen(false)} />
                <div className="absolute top-[52px] left-0 w-full bg-white border border-black/[0.08] rounded-xl shadow-xl z-40 p-1.5 flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => setWsOpen(false)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#D94E00]/10 text-[#D94E00] text-xs font-semibold flex items-center justify-between cursor-pointer text-left"
                  >
                    <span>Social Hub</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-white text-[#D94E00]">
                      {locale === 'nl' ? 'Actief' : 'Active'}
                    </span>
                  </button>
                  <div className="h-px bg-black/[0.06] my-1 mx-1" />
                  <div className="px-2.5 py-2 rounded-lg text-xs text-gray-400 flex items-center justify-between cursor-default">
                    <span className="inline-flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>Machines & QR</span>
                    </span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#F3F2EE] text-gray-500">
                      {locale === 'nl' ? 'Binnenkort' : 'Soon'}
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Search Trigger */}
          <button
            type="button"
            onClick={onOpenSearch}
            className="group w-full flex items-center justify-between px-2.5 py-2 mb-4 rounded-xl bg-white/75 hover:bg-white border border-black/[0.06] text-gray-500 hover:text-[#14161F] transition-all cursor-pointer"
          >
            <span className="flex items-center gap-2 text-[13px]">
              <Search className="w-[15px] h-[15px] text-gray-400" strokeWidth={1.5} />
              <span>{locale === 'nl' ? 'Zoeken...' : 'Search...'}</span>
            </span>
            <kbd className="inline-flex items-center justify-center h-5 px-1.5 text-[10px] font-medium font-mono text-gray-400 bg-[#F3F2EE] border border-black/[0.06] rounded">
              ⌘K
            </kbd>
          </button>

          {/* Grouped Navigation */}
          <div className="flex-1 overflow-y-auto no-scrollbar space-y-5">
            {/* Group 1: Publishing */}
            <div className="space-y-0.5">
              <div className="px-2.5 mb-1.5 text-[11px] font-semibold tracking-wider text-gray-400 uppercase">
                {locale === 'nl' ? 'Publiceren' : 'Publishing'}
              </div>

              <button
                type="button"
                onClick={() => onSelectNav('compose')}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                  activeView === 'compose'
                    ? 'bg-white text-[#14161F] font-semibold shadow-xs ring-1 ring-black/[0.05]'
                    : 'text-gray-600 hover:bg-black/[0.04] hover:text-[#14161F] font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <PenSquare
                    className={`w-4 h-4 ${
                      activeView === 'compose' ? 'text-[#D94E00]' : 'text-gray-400'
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
                  onClick={() => {
                    setPlanningOpen((v) => !v);
                    if (activeView !== 'planning') {
                      onSelectNav('planning', { planningMode: 'list', planningFilter: 'all' });
                    }
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                    activeView === 'planning'
                      ? 'bg-white/80 text-[#14161F] font-semibold'
                      : 'text-gray-600 hover:bg-black/[0.04] hover:text-[#14161F] font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Calendar
                      className={`w-4 h-4 ${
                        activeView === 'planning' ? 'text-[#D94E00]' : 'text-gray-400'
                      }`}
                      strokeWidth={1.5}
                    />
                    <span>{t.nav.planning}</span>
                  </span>
                  <ChevronRight
                    className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-200 ${
                      planningOpen ? 'rotate-90' : ''
                    }`}
                    strokeWidth={1.75}
                  />
                </button>

                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                    planningOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden min-h-0 relative flex flex-col gap-0.5 mt-0.5 pl-4">
                    <div className="absolute top-1 bottom-1 left-[17px] border-l border-black/[0.08]" />

                    <button
                      type="button"
                      onClick={() =>
                        onSelectNav('planning', { planningMode: 'list', planningFilter: 'all' })
                      }
                      className={`w-full flex items-center justify-between pl-3 pr-2.5 py-1.5 rounded-lg text-[12.5px] transition-colors cursor-pointer ${
                        activeView === 'planning' &&
                        planningMode === 'list' &&
                        planningFilter !== 'draft'
                          ? 'bg-white text-[#14161F] font-semibold shadow-xs ring-1 ring-black/[0.05]'
                          : 'text-gray-500 hover:bg-black/[0.04] hover:text-[#14161F]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Layers className="w-3.5 h-3.5 text-gray-400" strokeWidth={1.5} />
                        <span>{locale === 'nl' ? 'Alle berichten' : 'Queue List'}</span>
                      </span>
                      {planCount > 0 && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-black/[0.05] text-gray-600 tabular-nums">
                          {planCount}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onSelectNav('planning', {
                          planningMode: 'calendar',
                          planningFilter: 'all',
                        })
                      }
                      className={`w-full flex items-center justify-between pl-3 pr-2.5 py-1.5 rounded-lg text-[12.5px] transition-colors cursor-pointer ${
                        activeView === 'planning' && planningMode === 'calendar'
                          ? 'bg-white text-[#14161F] font-semibold shadow-xs ring-1 ring-black/[0.05]'
                          : 'text-gray-500 hover:bg-black/[0.04] hover:text-[#14161F]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <CalendarDays className="w-3.5 h-3.5 text-gray-400" strokeWidth={1.5} />
                        <span>{t.planning.calendar}</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onSelectNav('planning', {
                          planningMode: 'list',
                          planningFilter: 'draft',
                        })
                      }
                      className={`w-full flex items-center justify-between pl-3 pr-2.5 py-1.5 rounded-lg text-[12.5px] transition-colors cursor-pointer ${
                        activeView === 'planning' &&
                        planningMode === 'list' &&
                        planningFilter === 'draft'
                          ? 'bg-white text-[#14161F] font-semibold shadow-xs ring-1 ring-black/[0.05]'
                          : 'text-gray-500 hover:bg-black/[0.04] hover:text-[#14161F]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <FileEdit className="w-3.5 h-3.5 text-gray-400" strokeWidth={1.5} />
                        <span>{t.planning.groups.draft}</span>
                      </span>
                      {draftCount > 0 && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-black/[0.05] text-gray-600 tabular-nums">
                          {draftCount}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Group 2: Library & Insights */}
            <div className="space-y-0.5">
              <div className="px-2.5 mb-1.5 text-[11px] font-semibold tracking-wider text-gray-400 uppercase">
                {locale === 'nl' ? 'Bibliotheek' : 'Library & Insights'}
              </div>

              <button
                type="button"
                onClick={() => onSelectNav('media')}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                  activeView === 'media'
                    ? 'bg-white text-[#14161F] font-semibold shadow-xs ring-1 ring-black/[0.05]'
                    : 'text-gray-600 hover:bg-black/[0.04] hover:text-[#14161F] font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <ImageIcon
                    className={`w-4 h-4 ${
                      activeView === 'media' ? 'text-[#D94E00]' : 'text-gray-400'
                    }`}
                    strokeWidth={1.5}
                  />
                  <span>{t.nav.media}</span>
                </span>
                {mediaCount > 0 && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-black/[0.05] text-gray-600 tabular-nums">
                    {mediaCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onSelectNav('analytics')}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                  activeView === 'analytics'
                    ? 'bg-white text-[#14161F] font-semibold shadow-xs ring-1 ring-black/[0.05]'
                    : 'text-gray-600 hover:bg-black/[0.04] hover:text-[#14161F] font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Activity
                    className={`w-4 h-4 ${
                      activeView === 'analytics' ? 'text-[#D94E00]' : 'text-gray-400'
                    }`}
                    strokeWidth={1.5}
                  />
                  <span>{t.nav.analytics}</span>
                </span>
              </button>
            </div>
          </div>

          {/* Bottom Footer */}
          <div className="mt-auto pt-3 border-t border-black/[0.06] space-y-2.5">
            <button
              type="button"
              onClick={onOpenConnector}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/80 hover:bg-white border border-black/[0.06] text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Plug className="h-4 w-4 text-gray-500 shrink-0" strokeWidth={1.5} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#14161F] truncate">
                    {t.bufferCard.title}
                  </div>
                  <div className="text-[11px] text-gray-500 flex items-center gap-1.5 mt-0.5">
                    <span
                      className={`inline-block h-1.5 w-1.5 rounded-full ${
                        bufferConfigured ? 'bg-[#069991]' : 'bg-amber-500'
                      }`}
                    />
                    <span>{bufferConfigured ? t.bufferCard.connected : t.bufferCard.waiting}</span>
                  </div>
                </div>
              </div>
            </button>

            <div className="px-2 text-[11px] text-gray-400">
              Goossens Heftrucks BV · 09 356 39 69
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Light Frosted Bottom Nav */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-black/[0.08] px-2 py-1.5 flex justify-around"
        aria-label="Mobile navigation"
      >
        {mobileItems.map((item) => {
          const active = activeView === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectNav(item.id)}
              className={`min-h-[44px] px-3 flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium rounded-lg ${
                active ? 'text-[#D94E00]' : 'text-gray-500'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
