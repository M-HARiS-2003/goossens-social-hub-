'use client';

import { Calendar, Image as ImageIcon, LineChart, PenSquare, Plug } from 'lucide-react';
import { COPY, type Locale, type ViewId } from '@/lib/i18n';

interface SidebarProps {
  locale: Locale;
  onToggleLocale: (l: Locale) => void;
  activeView: ViewId;
  onSelectView: (v: ViewId) => void;
  bufferConfigured: boolean;
  onOpenConnector: () => void;
  planCount: number;
}

export function Sidebar({
  locale,
  onToggleLocale,
  activeView,
  onSelectView,
  bufferConfigured,
  onOpenConnector,
  planCount,
}: SidebarProps) {
  const t = COPY[locale];

  const items: Array<{ id: ViewId; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'compose', label: t.nav.compose, icon: <PenSquare className="h-[18px] w-[18px]" /> },
    {
      id: 'planning',
      label: t.nav.planning,
      icon: <Calendar className="h-[18px] w-[18px]" />,
      badge: planCount > 0 ? planCount : undefined,
    },
    { id: 'media', label: t.nav.media, icon: <ImageIcon className="h-[18px] w-[18px]" /> },
    { id: 'analytics', label: t.nav.analytics, icon: <LineChart className="h-[18px] w-[18px]" /> },
  ];

  return (
    <>
      <aside className="hidden md:flex md:w-64 md:flex-col md:justify-between bg-[#0E0F12] text-white border-r border-[#1F222A] p-4 sticky top-0 h-screen">
        <div>
          <div className="px-2 pb-5 mb-4 border-b border-[#1F222A]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/goossens-logo-white.png"
              alt="Goossens Heftrucks"
              className="h-9 w-auto object-contain"
            />
            <p className="mt-2 text-xs text-gray-400">{t.brandSub}</p>
          </div>

          <nav className="flex flex-col gap-1.5" aria-label="Primary navigation">
            {items.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  className={`min-h-[44px] w-full flex items-center gap-3 px-3 rounded-lg text-sm font-medium transition-colors text-left cursor-pointer ${
                    active
                      ? 'bg-[#1F232D] text-white border border-[#2D3240] shadow-[inset_3px_0_0_#D94E00]'
                      : 'text-gray-300 hover:bg-[#1A1D24] hover:text-white border border-transparent'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="ml-auto text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#252935] text-gray-200 tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-3 border-t border-[#1F222A] flex flex-col gap-3">
          <button
            type="button"
            onClick={onOpenConnector}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#15171E] hover:bg-[#1C1F28] border border-[#262A36] text-left cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Plug className="h-4 w-4 text-gray-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {t.bufferCard.title}
                </div>
                <div className="text-[11px] text-gray-400 flex items-center gap-1.5 mt-0.5">
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${
                      bufferConfigured ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  <span>{bufferConfigured ? t.bufferCard.connected : t.bufferCard.waiting}</span>
                </div>
              </div>
            </div>
          </button>

          <div className="flex items-center justify-between px-1 text-xs text-gray-400">
            <span>Goossens BV · 09 356 39 69</span>
            <div className="inline-flex rounded-md bg-[#15171E] p-0.5 border border-[#262A36]">
              <button
                type="button"
                onClick={() => onToggleLocale('nl')}
                className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                  locale === 'nl' ? 'bg-[#D94E00] text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                NL
              </button>
              <button
                type="button"
                onClick={() => onToggleLocale('en')}
                className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                  locale === 'en' ? 'bg-[#D94E00] text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Nav */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#0E0F12] border-t border-[#1F222A] px-2 py-1.5 flex justify-around"
        aria-label="Mobile navigation"
      >
        {items.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`min-h-[44px] px-3 flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium rounded-md ${
                active ? 'text-[#FF7A33]' : 'text-gray-300'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
