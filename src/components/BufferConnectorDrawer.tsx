'use client';

import { RefreshCw, X } from 'lucide-react';
import { COPY, type Locale } from '@/lib/i18n';
import type { BufferChannelInfo } from '@/lib/publishers/types';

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
  if (!open) return null;
  const t = COPY[locale].connector;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14161F]/25 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
    >
      <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-black/[0.08] p-6 flex flex-col justify-between overflow-y-auto">
        <div>
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-black/[0.06]">
            <div>
              <h2 className="text-lg font-bold text-[#14161F]">{t.title}</h2>
              <p className="text-sm text-gray-500 mt-1">{t.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] min-w-[36px] rounded-xl border border-black/[0.08] flex items-center justify-center text-gray-500 hover:bg-[#F3F2EE] cursor-pointer transition-colors"
              aria-label={t.close}
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>

          <div className="mt-5 p-4 rounded-2xl border border-black/[0.06] bg-[#F3F2EE]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#14161F]">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    configured && !error ? 'bg-[#069991]' : 'bg-amber-500'
                  }`}
                />
                <span>{configured ? t.statusConnected : t.statusWaiting}</span>
              </div>
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-white border border-black/[0.08] hover:bg-[#F7F6F3] cursor-pointer disabled:opacity-60 transition-colors"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />
                <span>{t.refresh}</span>
              </button>
            </div>

            {!configured && (
              <div className="mt-3 text-xs text-gray-700 space-y-2">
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

          <div className="mt-6">
            <h3 className="text-sm font-semibold text-[#14161F] mb-2.5">{t.discovered}</h3>
            {channels.length === 0 ? (
              <p className="text-sm text-gray-500 py-4 border border-dashed border-black/[0.1] rounded-xl text-center">
                {t.noChannels}
              </p>
            ) : (
              <div className="space-y-2">
                {channels.map((ch) => (
                  <div
                    key={ch.id}
                    className="p-3 rounded-xl border border-black/[0.07] bg-white flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#14161F] truncate">{ch.name}</div>
                      <div className="text-xs text-gray-500">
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
          className="mt-6 min-h-[44px] w-full rounded-xl border border-black/[0.1] text-sm font-semibold text-[#14161F] hover:bg-[#F3F2EE] cursor-pointer transition-colors"
        >
          {t.close}
        </button>
      </div>
    </div>
  );
}
