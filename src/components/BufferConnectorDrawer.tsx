'use client';

import { useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { COPY, type Locale } from '@/lib/i18n';
import type { BufferChannelInfo, Platform } from '@/lib/publishers/types';
import { PlatformIcon } from './PlatformIcon';

interface BufferConnectorDrawerProps {
  open: boolean;
  locale: Locale;
  configured: boolean;
  channels: BufferChannelInfo[];
  error?: string;
  loading: boolean;
  onRefresh: () => void;
  onClose: () => void;
}

const SOCIAL_META: Array<{
  id: Platform;
  label: string;
  accentBorder: string;
  accentBg: string;
}> = [
  {
    id: 'linkedin',
    label: 'LinkedIn',
    accentBorder: 'hover:border-[#0A66C2]/45',
    accentBg: 'hover:bg-[#0A66C2]/[0.06]',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    accentBorder: 'hover:border-[#1877F2]/45',
    accentBg: 'hover:bg-[#1877F2]/[0.06]',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    accentBorder: 'hover:border-[#DD2A7B]/45',
    accentBg: 'hover:bg-[#DD2A7B]/[0.06]',
  },
];

export function BufferConnectorDrawer({
  open,
  locale,
  configured,
  channels,
  error,
  loading,
  onRefresh,
  onClose,
}: BufferConnectorDrawerProps) {
  const [selectedService, setSelectedService] = useState<Platform | null>(null);

  if (!open) return null;
  const t = COPY[locale].connector;

  const visibleChannels = selectedService
    ? channels.filter((ch) => ch.service.toLowerCase().includes(selectedService))
    : channels;

  return (
    <div
      className="animate-backdrop-fade fixed inset-0 z-50 bg-[#14161F]/25 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-drawer-slide-in w-full max-w-md bg-gradient-to-b from-[#F6FAFD] to-[#EEF5FA] h-full shadow-2xl border-l border-[#D5E2EC] p-6 flex flex-col justify-between overflow-y-auto"
      >
        <div>
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#D5E2EC]">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">{t.title}</h2>
              <p className="text-sm text-[#52637A] mt-1">{t.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] min-w-[36px] rounded-xl border border-[#D5E2EC] bg-white/90 flex items-center justify-center text-[#52637A] hover:bg-[#E8F1F6] cursor-pointer transition-colors"
              aria-label={t.close}
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>

          <div className="mt-5 p-4 rounded-2xl border border-[#D5E2EC] bg-white/80 backdrop-blur-md shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    configured && !error ? 'bg-[#0ABAB5]' : 'bg-amber-500'
                  }`}
                />
                <span>{configured ? t.statusConnected : t.statusWaiting}</span>
              </div>
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-white border border-[#D5E2EC] hover:bg-[#E6F7F7] hover:border-[#99E2DF] cursor-pointer disabled:opacity-60 transition-colors"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />
                <span>{loading ? t.testing : t.refresh}</span>
              </button>
            </div>

            {!configured && (
              <div className="mt-3 text-xs text-slate-700 space-y-2">
                <p>{t.instructions}</p>
                <pre className="p-2.5 rounded-xl bg-[#0E0F12] text-gray-100 overflow-x-auto text-[11px]">
{`BUFFER_API_KEY=your_buffer_key_here
BUFFER_ORGANIZATION_ID=optional
BUFFER_LINKEDIN_CHANNEL_ID=optional
BUFFER_FACEBOOK_CHANNEL_ID=optional
BUFFER_INSTAGRAM_CHANNEL_ID=optional`}
                </pre>
              </div>
            )}

            {error && (
              <div className="mt-3 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {error}
              </div>
            )}
          </div>

          {/* Selective Social Icon Reveal Strip */}
          <div className="mt-5 grid grid-cols-3 gap-2.5">
            {SOCIAL_META.map((soc) => {
              const matched = channels.find((ch) =>
                ch.service.toLowerCase().includes(soc.id)
              );
              const isConnected = Boolean(matched && !matched.isDisconnected);
              const isSelected = selectedService === soc.id;
              const statusHint = matched
                ? matched.name
                : locale === 'nl'
                ? 'Niet verbonden'
                : 'Not connected';

              return (
                <button
                  key={soc.id}
                  type="button"
                  onClick={() =>
                    setSelectedService((cur) => (cur === soc.id ? null : soc.id))
                  }
                  className={`group relative p-3 rounded-2xl border flex flex-col items-center gap-1.5 cursor-pointer transition-all duration-200 ease-[cubic-bezier(0.34,1.4,0.64,1)] hover:-translate-y-1 ${
                    isSelected
                      ? 'bg-[#E6F7F7] border-[#0ABAB5]/60 shadow-sm'
                      : `bg-white/85 border-[#D5E2EC] ${soc.accentBorder} ${soc.accentBg}`
                  }`}
                >
                  {/* Floating Reveal Tooltip */}
                  <span className="pointer-events-none opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0 transition-all duration-200 absolute -top-8 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-[#0F172A] text-white text-[10px] font-medium whitespace-nowrap shadow-md z-20 max-w-[160px] truncate">
                    {statusHint}
                  </span>

                  <div className="relative">
                    <PlatformIcon platform={soc.id} size={22} />
                    <span
                      className={`absolute -top-0.5 -right-1 h-2 w-2 rounded-full ring-2 ring-white ${
                        isConnected ? 'bg-[#0ABAB5]' : 'bg-slate-300'
                      }`}
                    />
                  </div>
                  <span className="text-xs font-semibold text-[#0F172A]">{soc.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h3 className="text-sm font-semibold text-[#0F172A]">{t.discovered}</h3>
              {selectedService && (
                <button
                  type="button"
                  onClick={() => setSelectedService(null)}
                  className="text-[11px] font-semibold text-[#0891B2] hover:underline cursor-pointer"
                >
                  {locale === 'nl' ? 'Toon alles' : 'Show all'}
                </button>
              )}
            </div>
            {visibleChannels.length === 0 ? (
              <p className="text-sm text-[#52637A] py-4 border border-dashed border-[#D5E2EC] rounded-xl text-center bg-white/60">
                {t.noChannels}
              </p>
            ) : (
              <div className="space-y-2">
                {visibleChannels.map((ch) => (
                  <div
                    key={ch.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                      selectedService
                        ? 'bg-[#E6F7F7]/75 border-[#99E2DF]'
                        : 'bg-white/90 border-[#D5E2EC]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0F172A] truncate">{ch.name}</div>
                      <div className="text-xs text-[#52637A]">
                        {ch.service} · ID: <code className="text-[11px]">{ch.id}</code>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                        ch.isDisconnected
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {ch.isDisconnected ? 'Disconnected' : 'OK'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 min-h-[44px] w-full rounded-xl border border-[#D5E2EC] bg-white text-sm font-semibold text-[#0F172A] hover:bg-[#E8F1F6] cursor-pointer transition-colors"
        >
          {t.close}
        </button>
      </div>
    </div>
  );
}
