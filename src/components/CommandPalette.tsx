'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Calendar,
  Command,
  FileText,
  Film,
  Globe,
  Image as ImageIcon,
  Layers,
  PenSquare,
  Plug,
  Search,
  X,
} from 'lucide-react';
import type { Locale, LocalMediaItem, LocalScheduledPost, ViewId } from '@/lib/i18n';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  posts: LocalScheduledPost[];
  mediaItems: LocalMediaItem[];
  onNavigate: (
    view: ViewId,
    opts?: { planningMode?: 'list' | 'calendar'; planningFilter?: 'all' | 'scheduled' | 'draft' }
  ) => void;
  onOpenConnector: () => void;
  onToggleLocale: () => void;
  onSelectDraft: (post: LocalScheduledPost) => void;
  onUseMedia: (item: LocalMediaItem) => void;
}

export function CommandPalette({
  open,
  onClose,
  locale,
  posts,
  mediaItems,
  onNavigate,
  onOpenConnector,
  onToggleLocale,
  onSelectDraft,
  onUseMedia,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const actions = useMemo(
    () => [
      {
        id: 'compose',
        label: locale === 'nl' ? 'Nieuw bericht maken' : 'Create New Post',
        hint: locale === 'nl' ? 'Componist' : 'Composer',
        icon: PenSquare,
        run: () => onNavigate('compose'),
      },
      {
        id: 'planning-list',
        label: locale === 'nl' ? 'Planning · Alle berichten' : 'Schedule · Queue List',
        hint: locale === 'nl' ? 'Overzicht' : 'List',
        icon: Layers,
        run: () => onNavigate('planning', { planningMode: 'list', planningFilter: 'all' }),
      },
      {
        id: 'planning-calendar',
        label: locale === 'nl' ? 'Kalender openen' : 'Open Calendar View',
        hint: locale === 'nl' ? 'Maandoverzicht' : 'Month view',
        icon: Calendar,
        run: () => onNavigate('planning', { planningMode: 'calendar', planningFilter: 'all' }),
      },
      {
        id: 'media',
        label: locale === 'nl' ? 'Mijn media openen' : 'Open Media Library',
        hint: locale === 'nl' ? 'Supabase Opslag' : 'Supabase Storage',
        icon: ImageIcon,
        run: () => onNavigate('media'),
      },
      {
        id: 'analytics',
        label: locale === 'nl' ? 'Statistieken bekijken' : 'View Analytics',
        hint: 'Buffer API',
        icon: Activity,
        run: () => onNavigate('analytics'),
      },
      {
        id: 'connector',
        label: locale === 'nl' ? 'Buffer koppeling testen' : 'Test Buffer Connector',
        hint: locale === 'nl' ? 'Kanalen' : 'Channels',
        icon: Plug,
        run: () => onOpenConnector(),
      },
      {
        id: 'locale',
        label: locale === 'nl' ? 'Wissel taal naar Engels (EN)' : 'Switch language to Dutch (NL)',
        hint: 'NL / EN',
        icon: Globe,
        run: () => onToggleLocale(),
      },
    ],
    [locale, onNavigate, onOpenConnector, onToggleLocale]
  );

  const q = query.trim().toLowerCase();

  const filteredActions = useMemo(() => {
    if (!q) return actions;
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q)
    );
  }, [actions, q]);

  const filteredPosts = useMemo(() => {
    if (!q) return posts.slice(0, 3);
    return posts
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.mediaLabel || '').toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [posts, q]);

  const filteredMedia = useMemo(() => {
    if (!q) return mediaItems.slice(0, 3);
    return mediaItems
      .filter(
        (m) =>
          m.filename.toLowerCase().includes(q) ||
          m.machineRef.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [mediaItems, q]);

  if (!open) return null;

  const hasResults =
    filteredActions.length > 0 || filteredPosts.length > 0 || filteredMedia.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-[#14161F]/25 backdrop-blur-sm px-4"
      role="dialog"
      aria-modal="true"
      aria-label={locale === 'nl' ? 'Snel zoeken' : 'Quick search'}
    >
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative w-full max-w-xl bg-white border border-black/[0.08] rounded-2xl shadow-2xl overflow-hidden">
        {/* Search Input Row */}
        <div className="flex items-center px-4 border-b border-black/[0.06]">
          <Search
            className="w-[18px] h-[18px] text-gray-400 mr-3 shrink-0"
            strokeWidth={1.5}
          />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              locale === 'nl'
                ? 'Zoek berichten, machinereferenties of acties...'
                : 'Search posts, machine refs, or quick actions...'
            }
            className="flex-1 bg-transparent py-4 outline-none border-none shadow-none focus-visible:shadow-none text-sm text-[#14161F] placeholder:text-gray-400"
          />
          <kbd
            onClick={onClose}
            className="hidden sm:inline-flex items-center justify-center h-5 px-1.5 ml-2 text-[10px] font-medium font-mono text-gray-500 bg-[#F3F2EE] border border-black/[0.08] rounded cursor-pointer hover:text-[#14161F] transition-colors"
          >
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="ml-2 p-1.5 rounded-lg text-gray-400 hover:bg-[#F3F2EE] hover:text-[#14161F] transition-colors cursor-pointer"
          >
            <X className="w-[18px] h-[18px]" strokeWidth={1.5} />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[420px] overflow-y-auto no-scrollbar p-2 space-y-3">
          {!hasResults ? (
            <div className="py-10 flex flex-col items-center justify-center text-center">
              <Command className="w-6 h-6 text-gray-300 mb-2" strokeWidth={1.5} />
              <p className="text-xs font-medium text-gray-500">
                {locale === 'nl'
                  ? 'Geen resultaten gevonden.'
                  : 'No matching posts, media, or actions found.'}
              </p>
            </div>
          ) : (
            <>
              {filteredActions.length > 0 && (
                <div>
                  <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                    {locale === 'nl' ? 'Snelle acties' : 'Quick Actions'}
                  </div>
                  <div className="space-y-0.5">
                    {filteredActions.map((act) => {
                      const Icon = act.icon;
                      return (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => {
                            act.run();
                            onClose();
                          }}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-[13px] text-[#14161F] hover:bg-[#F3F2EE] transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className="w-4 h-4 text-gray-500 shrink-0"
                              strokeWidth={1.5}
                            />
                            <span className="truncate font-medium">{act.label}</span>
                          </span>
                          <span className="text-[11px] text-gray-400 shrink-0 ml-3">
                            {act.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {filteredPosts.length > 0 && (
                <div>
                  <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                    {locale === 'nl' ? 'Berichten' : 'Posts'}
                  </div>
                  <div className="space-y-0.5">
                    {filteredPosts.map((post) => (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => {
                          if (post.status === 'draft') {
                            onSelectDraft(post);
                          } else {
                            onNavigate('planning', {
                              planningMode: 'list',
                              planningFilter: post.status === 'scheduled' ? 'scheduled' : 'all',
                            });
                          }
                          onClose();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-[13px] text-[#14161F] hover:bg-[#F3F2EE] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Calendar
                            className="w-4 h-4 text-[#D94E00] shrink-0"
                            strokeWidth={1.5}
                          />
                          <span className="truncate font-medium">{post.title}</span>
                        </span>
                        <span className="text-[11px] text-gray-500 capitalize shrink-0 ml-3">
                          {post.status === 'draft'
                            ? locale === 'nl'
                              ? 'Concept'
                              : 'Draft'
                            : post.status === 'scheduled'
                            ? locale === 'nl'
                              ? 'Ingepland'
                              : 'Scheduled'
                            : locale === 'nl'
                            ? 'Gepubliceerd'
                            : 'Published'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {filteredMedia.length > 0 && (
                <div>
                  <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                    {locale === 'nl' ? 'Mijn media' : 'Media Library'}
                  </div>
                  <div className="space-y-0.5">
                    {filteredMedia.map((item) => {
                      const MediaIcon =
                        item.mediaType === 'video'
                          ? Film
                          : item.mediaType === 'document'
                          ? FileText
                          : ImageIcon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onUseMedia(item);
                            onClose();
                          }}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-[13px] text-[#14161F] hover:bg-[#F3F2EE] transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <MediaIcon
                              className="w-4 h-4 text-gray-500 shrink-0"
                              strokeWidth={1.5}
                            />
                            <span className="truncate font-medium">{item.filename}</span>
                          </span>
                          <span className="text-[11px] text-gray-400 shrink-0 ml-3 tabular-nums">
                            {item.sizeLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
