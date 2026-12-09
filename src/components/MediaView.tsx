'use client';

import { useRef, useState } from 'react';
import { FileText, Film, Image as ImageIcon, Trash2 } from 'lucide-react';
import { COPY, type Locale, type LocalMediaItem } from '@/lib/i18n';

interface MediaViewProps {
  locale: Locale;
  items: LocalMediaItem[];
  onUploadFiles: (files: FileList) => void;
  onUseItem: (item: LocalMediaItem) => void;
  onDeleteItem: (id: string) => void;
}

export function MediaView({ locale, items, onUploadFiles, onUseItem, onDeleteItem }: MediaViewProps) {
  const t = COPY[locale].media;
  const [search, setSearch] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const filtered = items.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.filename.toLowerCase().includes(q) ||
      item.machineRef.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14161F]">{t.title}</h1>
          <p className="text-sm text-gray-500 mt-1">{t.subtitle}</p>
        </div>
        <div>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/*,video/mp4,video/quicktime,application/pdf"
            className="hidden"
            onChange={(e) => e.target.files && onUploadFiles(e.target.files)}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="min-h-[40px] px-4 rounded-xl bg-[#D94E00] hover:bg-[#BF4300] text-white text-sm font-semibold shadow-xs cursor-pointer transition-colors"
          >
            {t.uploadBtn}
          </button>
        </div>
      </div>

      <div className="mb-5">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.searchPlaceholder}
          className="w-full max-w-md min-h-[42px] px-3.5 rounded-xl border border-black/[0.08] bg-white text-sm"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="card-calm rounded-2xl p-10 text-center text-sm text-gray-500">
          {t.empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="card-calm rounded-2xl overflow-hidden flex flex-col justify-between hover:-translate-y-0.5 transition-all duration-200"
            >
              <div className="h-44 bg-[#0E0F12] text-white flex items-center justify-center overflow-hidden">
                {item.mediaType === 'image' && item.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.previewUrl}
                    alt={item.filename}
                    className="h-full w-full object-cover"
                  />
                ) : item.mediaType === 'video' ? (
                  <Film className="h-8 w-8 text-[#D94E00]" strokeWidth={1.5} />
                ) : item.mediaType === 'document' ? (
                  <FileText className="h-8 w-8 text-[#D94E00]" strokeWidth={1.5} />
                ) : (
                  <ImageIcon className="h-8 w-8 text-[#D94E00]" strokeWidth={1.5} />
                )}
              </div>
              <div className="p-4 flex flex-col gap-3">
                <div>
                  <div className="text-sm font-semibold text-[#14161F] truncate">
                    {item.filename}
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    {item.mimeType} · {item.sizeLabel}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onUseItem(item)}
                    className="min-h-[38px] flex-1 rounded-xl border border-black/[0.08] bg-[#F7F6F3] hover:bg-[#F3F2EE] text-xs font-semibold text-[#14161F] cursor-pointer transition-colors"
                  >
                    {t.useBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteItem(item.id)}
                    aria-label="Delete"
                    className="min-h-[38px] px-2.5 rounded-xl border border-black/[0.07] text-gray-400 hover:text-red-600 hover:border-red-200 cursor-pointer transition-colors"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
