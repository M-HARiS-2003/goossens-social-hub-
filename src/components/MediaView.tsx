'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, FileText, Film, Image as ImageIcon, Loader2, Trash2, Upload } from 'lucide-react';
import { COPY, type Locale, type LocalMediaItem } from '@/lib/i18n';
import {
  getDefaultFolderFilter,
  getMediaRuleSummary,
  isMediaKindAllowed,
  type MediaPickerContext,
} from '@/lib/media-rules';
import { type ActiveUploadState, FileUploadProgressCard } from './FileUploadProgressCard';

interface MediaViewProps {
  locale: Locale;
  items: LocalMediaItem[];
  uploading?: boolean;
  activeUpload?: ActiveUploadState | null;
  pickerContext?: MediaPickerContext | null;
  onUploadFiles: (files: FileList) => void;
  onUseItems: (items: LocalMediaItem[]) => void;
  onCancelPicker?: () => void;
  onDeleteItem: (id: string) => void;
}

type FolderFilter = 'all' | 'image' | 'video' | 'document';

export function MediaView({
  locale,
  items,
  uploading = false,
  activeUpload = null,
  pickerContext = null,
  onUploadFiles,
  onUseItems,
  onCancelPicker,
  onDeleteItem,
}: MediaViewProps) {
  const t = COPY[locale].media;
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState<FolderFilter>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [justDropped, setJustDropped] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const rule = pickerContext?.rule;
  const ruleKindsKey = rule?.allowedKinds.join(',') || 'all';

  useEffect(() => {
    setSelectedIds([]);
    if (rule) {
      setFolderFilter(getDefaultFolderFilter(rule));
    } else {
      setFolderFilter('all');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickerContext?.scope, pickerContext?.postType, ruleKindsKey]);

  const isMultiMode = Boolean(rule?.allowMultiple);
  const existingSet = useMemo(
    () => new Set(pickerContext?.existingIds || []),
    [pickerContext]
  );
  const maxSlides = rule?.maxItems ?? 1;
  const remainingSlots = isMultiMode ? Math.max(0, maxSlides - existingSet.size) : 1;

  function isCompatible(item: LocalMediaItem): boolean {
    if (!rule) return true;
    return isMediaKindAllowed(rule, item.mediaType);
  }

  function toggleSelect(item: LocalMediaItem) {
    if (!isMultiMode || !isCompatible(item) || existingSet.has(item.id)) return;
    setSelectedIds((prev) => {
      if (prev.includes(item.id)) {
        return prev.filter((id) => id !== item.id);
      }
      if (prev.length >= remainingSlots) return prev;
      return [...prev, item.id];
    });
  }

  function handleConfirmSelected() {
    if (!isMultiMode || selectedIds.length === 0) return;
    const byId = new Map(items.map((item) => [item.id, item]));
    const ordered = selectedIds
      .map((id) => byId.get(id))
      .filter((item): item is LocalMediaItem => Boolean(item))
      .filter((item) => isCompatible(item))
      .slice(0, remainingSlots);
    if (ordered.length > 0) {
      onUseItems(ordered);
      setSelectedIds([]);
    }
  }

  const targetSummary = useMemo(() => {
    if (!pickerContext || pickerContext.scope === 'shared') {
      return locale === 'nl' ? 'Algemeen (Alle)' : 'Shared (All)';
    }
    const platName =
      pickerContext.scope.charAt(0).toUpperCase() + pickerContext.scope.slice(1);
    const typeLabel =
      pickerContext.postType === 'carousel'
        ? locale === 'nl'
          ? 'Carrousel'
          : 'Carousel'
        : pickerContext.postType === 'album'
        ? locale === 'nl'
          ? 'Foto-album'
          : 'Album'
        : pickerContext.postType === 'document'
        ? 'PDF'
        : pickerContext.postType === 'standard'
        ? locale === 'nl'
          ? 'Standaard'
          : 'Standard'
        : pickerContext.postType === 'post'
        ? 'Feed'
        : pickerContext.postType === 'reel'
        ? 'Reel'
        : pickerContext.postType === 'story'
        ? 'Story'
        : pickerContext.postType === 'video'
        ? 'Video'
        : '';
    return typeLabel ? `${platName} · ${typeLabel}` : platName;
  }, [pickerContext, locale]);

  const ruleSummary = rule ? getMediaRuleSummary(rule, locale) : '';

  useEffect(() => {
    if (!justDropped) return;
    const id = setTimeout(() => setJustDropped(false), 450);
    return () => clearTimeout(id);
  }, [justDropped]);

  const images = useMemo(
    () => items.filter((item) => item.mediaType === 'image'),
    [items]
  );
  const videos = useMemo(
    () => items.filter((item) => item.mediaType === 'video'),
    [items]
  );
  const documents = useMemo(
    () => items.filter((item) => item.mediaType === 'document'),
    [items]
  );

  const filtered = items.filter((item) => {
    if (folderFilter !== 'all' && item.mediaType !== folderFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.filename.toLowerCase().includes(q) ||
      item.machineRef.toLowerCase().includes(q)
    );
  });

  const uploadingLabel = locale === 'nl' ? 'Uploaden...' : 'Uploading...';

  const folders: Array<{
    key: 'image' | 'video' | 'document';
    label: string;
    shortLabel?: string;
    count: number;
    backTone: string;
    sheets: Array<{ url?: string; label?: string }>;
  }> = [
    {
      key: 'image',
      label: locale === 'nl' ? 'Foto’s' : 'Photos',
      count: images.length,
      backTone: 'from-[#DFF1FC] to-[#C8E6FA]',
      sheets: [0, 1, 2].map((i) => ({ url: images[i]?.previewUrl })),
    },
    {
      key: 'video',
      label: locale === 'nl' ? 'Video’s' : 'Videos',
      count: videos.length,
      backTone: 'from-[#1E293B] to-[#0F172A]',
      sheets: [0, 1, 2].map((i) => ({ label: videos[i]?.filename })),
    },
    {
      key: 'document',
      label: locale === 'nl' ? 'Documenten' : 'PDFs',
      shortLabel: locale === 'nl' ? 'PDF’s' : 'PDFs',
      count: documents.length,
      backTone: 'from-[#DCF7F5] to-[#BFECE9]',
      sheets: [0, 1, 2].map((i) => ({ label: documents[i]?.filename })),
    },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">{t.title}</h1>
          <p className="text-sm text-[#52637A] mt-0.5">{t.subtitle}</p>
        </div>
        <div>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/*,video/mp4,video/quicktime,application/pdf"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) onUploadFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="min-h-[40px] px-4 rounded-xl bg-[#D94E00] hover:bg-[#BF4300] hover:shadow-[0_6px_18px_-6px_rgba(217,78,0,0.45)] text-white text-sm font-semibold shadow-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-70 transition-all active:scale-[0.98]"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
            ) : (
              <Upload className="h-4 w-4" strokeWidth={1.75} />
            )}
            <span>{uploading ? uploadingLabel : t.uploadBtn}</span>
          </button>
        </div>
      </div>

      {/* Lightweight Pure-CSS Glass Folder Cards (Single 3-Col Row on Mobile & Desktop) */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-5 sm:mb-6">
        {folders.map((folder) => {
          const isActive = folderFilter === folder.key;
          return (
            <button
              key={folder.key}
              type="button"
              data-active={isActive ? 'true' : undefined}
              onClick={() =>
                setFolderFilter((cur) => (cur === folder.key ? 'all' : folder.key))
              }
              className="glass-folder group relative h-[100px] sm:h-[126px] w-full text-left cursor-pointer focus-visible:outline-none"
            >
              {/* Back Pocket */}
              <span
                className={`block absolute inset-x-0 top-2 sm:top-3 bottom-0 rounded-xl sm:rounded-2xl bg-gradient-to-br ${folder.backTone} border border-[#D5E2EC] overflow-visible`}
              >
                {/* Peeking File Sheets */}
                <span className="absolute inset-x-1.5 sm:inset-x-3 top-1 h-11 sm:h-16 flex items-end justify-center gap-1 sm:gap-1.5 pointer-events-none">
                  {folder.sheets.map((sheet, idx) => (
                    <span
                      key={idx}
                      className={`glass-folder-sheet glass-folder-sheet-${idx} w-1/3 h-10 sm:h-14 rounded-md sm:rounded-lg border shadow-xs overflow-hidden flex items-center justify-center ${
                        folder.key === 'video'
                          ? 'bg-[#0F172A] border-white/15 text-[#0ABAB5]'
                          : 'bg-white border-[#D5E2EC] text-[#52637A]'
                      }`}
                    >
                      {folder.key === 'image' && sheet.url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={sheet.url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : folder.key === 'video' ? (
                        <Film className="h-3.5 w-3.5 sm:h-4 sm:w-4 opacity-85" strokeWidth={1.5} />
                      ) : folder.key === 'document' ? (
                        <span className="block w-full p-1 sm:p-2 space-y-0.5 sm:space-y-1">
                          <span className="block h-0.5 sm:h-1 w-4/5 rounded-full bg-[#0ABAB5]/45" />
                          <span className="block h-0.5 sm:h-1 w-3/5 rounded-full bg-[#D5E2EC]" />
                          <span className="block h-0.5 sm:h-1 w-2/3 rounded-full bg-[#D5E2EC]" />
                        </span>
                      ) : (
                        <ImageIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4 opacity-40" strokeWidth={1.5} />
                      )}
                    </span>
                  ))}
                </span>
              </span>

              {/* Frosted Front Hinged Panel */}
              <span
                className={`glass-folder-front absolute inset-x-0 bottom-0 h-[62px] sm:h-[78px] rounded-xl sm:rounded-2xl px-2.5 py-2 sm:px-4 sm:py-3 flex items-end justify-between gap-1 border shadow-[0_8px_22px_-12px_rgba(15,37,64,0.18)] ${
                  isActive
                    ? 'bg-[#E6F7F7]/85 border-[#0ABAB5]/65 ring-1 ring-[#0ABAB5]/30'
                    : 'bg-white/75 border-[#D5E2EC] group-hover:border-[#0ABAB5]/55'
                }`}
              >
                <span className="block min-w-0">
                  {folder.shortLabel ? (
                    <>
                      <span className="sm:hidden block text-xs font-bold text-[#0F172A] truncate">
                        {folder.shortLabel}
                      </span>
                      <span className="hidden sm:block text-sm font-bold text-[#0F172A] truncate">
                        {folder.label}
                      </span>
                    </>
                  ) : (
                    <span className="block text-xs sm:text-sm font-bold text-[#0F172A] truncate">
                      {folder.label}
                    </span>
                  )}
                  <span className="block text-[10px] sm:text-[11px] font-medium text-[#52637A] tabular-nums truncate">
                    {folder.count}{' '}
                    {folder.count === 1
                      ? locale === 'nl'
                        ? 'bestand'
                        : 'item'
                      : locale === 'nl'
                      ? 'bestanden'
                      : 'items'}
                  </span>
                </span>
                <span
                  className={`h-5 w-5 sm:h-7 sm:w-7 rounded-md sm:rounded-lg inline-flex items-center justify-center shrink-0 transition-colors ${
                    isActive
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-[#E8F1F6] text-[#0F172A] group-hover:bg-[#E6F7F7] group-hover:text-[#0891B2]'
                  }`}
                >
                  {folder.key === 'image' ? (
                    <ImageIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" strokeWidth={1.75} />
                  ) : folder.key === 'video' ? (
                    <Film className="h-3 w-3 sm:h-3.5 sm:w-3.5" strokeWidth={1.75} />
                  ) : (
                    <FileText className="h-3 w-3 sm:h-3.5 sm:w-3.5" strokeWidth={1.75} />
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Compact CSS File-Drop Physics Upload Bar */}
      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          setJustDropped(true);
          if (e.dataTransfer.files?.length) onUploadFiles(e.dataTransfer.files);
        }}
        className={`group w-full mb-5 rounded-2xl border border-dashed px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] disabled:opacity-70 ${
          justDropped ? 'animate-drop-bounce' : ''
        } ${
          isDragging
            ? 'scale-[1.008] border-[#0ABAB5] bg-[#E6F7F7]/90 shadow-[0_12px_28px_-14px_rgba(10,186,181,0.35)]'
            : 'border-[#C4D5E2] bg-white/75 backdrop-blur-md hover:bg-white hover:border-[#0ABAB5]/60'
        }`}
      >
        <span className="flex items-center gap-3">
          <span className="relative h-9 w-12 flex items-center justify-center shrink-0">
            <span
              aria-hidden="true"
              className={`absolute h-7 w-6 rounded-md bg-white border border-[#D5E2EC] transition-transform duration-300 ${
                isDragging
                  ? '-translate-x-2.5 -rotate-12'
                  : '-translate-x-1 -rotate-6 group-hover:-translate-x-2 group-hover:-rotate-12'
              }`}
            />
            <span
              className={`relative z-10 h-8 w-8 rounded-xl border flex items-center justify-center transition-all duration-300 ${
                isDragging
                  ? 'bg-[#0ABAB5] border-[#0ABAB5] text-white scale-110'
                  : 'bg-[#E6F7F7] border-[#99E2DF] text-[#0891B2]'
              }`}
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
              ) : (
                <Upload className="h-4 w-4" strokeWidth={1.6} />
              )}
            </span>
          </span>
          <span className="block">
            <span className="block text-xs font-semibold text-[#0F172A]">
              {uploading
                ? uploadingLabel
                : isDragging
                ? locale === 'nl'
                  ? 'Laat los om te uploaden'
                  : 'Drop files to upload'
                : locale === 'nl'
                ? 'Sleep media hierheen of klik om toe te voegen'
                : 'Drag media here or click to upload'}
            </span>
            <span className="block text-[11px] text-[#52637A]">
              JPG · PNG · MP4 · MOV · PDF
            </span>
          </span>
        </span>

        {uploading && (
          <span className="block w-36 h-1.5 rounded-full bg-slate-200 overflow-hidden">
            <span className="block h-full w-2/5 rounded-full bg-gradient-to-r from-[#0ABAB5] to-[#0284C7] animate-upload-shimmer" />
          </span>
        )}
      </button>

      {activeUpload && (
        <div className="mb-5">
          <FileUploadProgressCard upload={activeUpload} locale={locale} />
        </div>
      )}

      {pickerContext && isMultiMode && (
        <div className="mb-5 rounded-2xl border border-[#99E2DF] bg-[#E6F7F7]/85 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-white text-[#0F766E] border border-[#99E2DF]">
                {targetSummary}
              </span>
              <span className="text-sm font-bold text-[#0F172A] tabular-nums">
                {existingSet.size + selectedIds.length}/{maxSlides}{' '}
                {locale === 'nl' ? 'slides gekozen' : 'slides selected'}
              </span>
            </div>
            <p className="text-xs text-[#52637A] mt-1">
              {locale === 'nl'
                ? 'Klik op foto’s om slides in volgorde te selecteren'
                : 'Click photos to select slides in order'}{' '}
              ({ruleSummary})
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onCancelPicker && (
              <button
                type="button"
                onClick={onCancelPicker}
                className="min-h-[38px] px-3.5 rounded-xl border border-[#D5E2EC] bg-white hover:bg-[#F8FBFD] text-xs font-semibold text-[#52637A] cursor-pointer transition-colors"
              >
                {locale === 'nl' ? 'Terug' : 'Back'}
              </button>
            )}
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={handleConfirmSelected}
              className="min-h-[38px] px-4 rounded-xl bg-[#D94E00] hover:bg-[#BF4300] text-white text-xs font-semibold shadow-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-all active:scale-[0.98]"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2} />
              <span>
                {locale === 'nl'
                  ? `${selectedIds.length} slide${selectedIds.length === 1 ? '' : 's'} toevoegen`
                  : `Add ${selectedIds.length} slide${selectedIds.length === 1 ? '' : 's'}`}
              </span>
            </button>
          </div>
        </div>
      )}

      {pickerContext && !isMultiMode && (
        <div className="mb-5 rounded-2xl border border-[#D5E2EC] bg-white/85 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#E8F1F6] text-[#0F172A] border border-[#D5E2EC]">
              {targetSummary}
            </span>
            <span className="text-xs font-semibold text-[#52637A]">
              {ruleSummary} ·{' '}
              {locale === 'nl'
                ? 'enkel 1 bestand toegestaan'
                : 'single-item selection'}
            </span>
          </div>
          {onCancelPicker && (
            <button
              type="button"
              onClick={onCancelPicker}
              className="min-h-[34px] px-3 rounded-xl border border-[#D5E2EC] bg-[#F8FBFD] hover:bg-[#E8F1F6] text-xs font-semibold text-[#52637A] cursor-pointer transition-colors shrink-0"
            >
              {locale === 'nl' ? 'Terug' : 'Back'}
            </button>
          )}
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-2.5">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.searchPlaceholder}
          className="w-full max-w-md min-h-[42px] px-3.5 rounded-xl border border-[#D5E2EC] bg-white/90 text-sm text-[#0F172A]"
        />
        {folderFilter !== 'all' && (
          <button
            type="button"
            onClick={() => setFolderFilter('all')}
            className="min-h-[38px] px-3 rounded-xl bg-[#E6F7F7] border border-[#99E2DF] text-xs font-semibold text-[#0F766E] hover:bg-[#D5F2F2] cursor-pointer transition-colors"
          >
            {locale === 'nl' ? 'Alle media tonen' : 'All media'} ×
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="card-calm rounded-2xl p-10 text-center text-sm text-[#52637A]">
          {t.empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item, idx) => {
            const compatible = isCompatible(item);
            const alreadyInPost = existingSet.has(item.id);
            const selectedIndex = selectedIds.indexOf(item.id);
            const isSelected = selectedIndex !== -1;
            const atLimit = !isSelected && remainingSlots <= selectedIds.length;
            const incompatibleLabel =
              ruleKindsKey === 'image'
                ? locale === 'nl'
                  ? 'Alleen foto’s'
                  : 'Photos only'
                : ruleKindsKey === 'video'
                ? locale === 'nl'
                  ? 'Alleen video'
                  : 'Videos only'
                : ruleKindsKey === 'document'
                ? locale === 'nl'
                  ? 'Alleen PDF'
                  : 'PDF only'
                : ruleKindsKey === 'image,video'
                ? locale === 'nl'
                  ? 'Geen PDF'
                  : 'Photo / video only'
                : locale === 'nl'
                ? 'Niet compatibel'
                : 'Not supported';

            return (
              <div
                key={item.id}
                style={{ animationDelay: `${Math.min(idx * 35, 245)}ms` }}
                className={`group animate-card-reveal card-calm rounded-2xl overflow-hidden flex flex-col justify-between transition-all duration-200 ${
                  isSelected
                    ? 'ring-2 ring-[#0ABAB5] border-[#0ABAB5] shadow-[0_12px_28px_-12px_rgba(10,186,181,0.35)] -translate-y-0.5'
                    : !compatible
                    ? 'opacity-55'
                    : 'hover:-translate-y-1'
                }`}
              >
                <div
                  onClick={() => {
                    if (isMultiMode && compatible && !alreadyInPost) {
                      toggleSelect(item);
                    }
                  }}
                  className={`relative h-44 bg-[#0E0F12] text-white flex items-center justify-center overflow-hidden ${
                    isMultiMode && compatible && !alreadyInPost ? 'cursor-pointer' : ''
                  }`}
                >
                  {item.mediaType === 'image' && item.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.previewUrl}
                      alt={item.filename}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : item.mediaType === 'video' ? (
                    <Film className="h-8 w-8 text-[#0ABAB5]" strokeWidth={1.5} />
                  ) : item.mediaType === 'document' ? (
                    <FileText className="h-8 w-8 text-[#0ABAB5]" strokeWidth={1.5} />
                  ) : (
                    <ImageIcon className="h-8 w-8 text-[#0ABAB5]" strokeWidth={1.5} />
                  )}

                  {isMultiMode && isSelected && (
                    <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0ABAB5] text-white text-[11px] font-bold shadow-sm tabular-nums">
                      <Check className="h-3 w-3" strokeWidth={2.5} />#{existingSet.size + selectedIndex + 1}
                    </span>
                  )}

                  {isMultiMode && alreadyInPost && (
                    <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0F766E] text-white text-[11px] font-semibold shadow-sm">
                      <Check className="h-3 w-3" strokeWidth={2.5} />
                      {locale === 'nl' ? 'Toegevoegd' : 'In post'}
                    </span>
                  )}
                </div>
                <div className="p-4 flex flex-col gap-3">
                  <div
                    onClick={() => {
                      if (isMultiMode && compatible && !alreadyInPost) {
                        toggleSelect(item);
                      }
                    }}
                    className={
                      isMultiMode && compatible && !alreadyInPost ? 'cursor-pointer' : ''
                    }
                  >
                    <div className="text-sm font-semibold text-[#0F172A] truncate">
                      {item.filename}
                    </div>
                    <div className="text-xs text-[#52637A] mt-0.5">
                      {item.mimeType} · {item.sizeLabel}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isMultiMode ? (
                      <button
                        type="button"
                        disabled={!compatible || alreadyInPost || atLimit}
                        onClick={() => toggleSelect(item)}
                        className={`min-h-[38px] flex-1 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] ${
                          alreadyInPost
                            ? 'bg-[#E6F7F7] border-[#99E2DF] text-[#0F766E] cursor-default'
                            : isSelected
                            ? 'bg-[#0ABAB5] border-[#0ABAB5] text-white cursor-pointer'
                            : !compatible || atLimit
                            ? 'bg-slate-100 border-[#D5E2EC] text-[#52637A] cursor-not-allowed'
                            : 'border-[#D5E2EC] bg-[#E8F1F6] hover:bg-[#E6F7F7] hover:border-[#99E2DF] text-[#0F172A] cursor-pointer'
                        }`}
                      >
                        {alreadyInPost ? (
                          locale === 'nl' ? 'Al in carrousel' : 'In post'
                        ) : !compatible ? (
                          incompatibleLabel
                        ) : isSelected ? (
                          <>
                            <Check className="h-3.5 w-3.5" strokeWidth={2.25} />
                            <span>
                              #{existingSet.size + selectedIndex + 1} ·{' '}
                              {locale === 'nl' ? 'Geselecteerd' : 'Selected'}
                            </span>
                          </>
                        ) : atLimit ? (
                          `Max ${maxSlides}`
                        ) : locale === 'nl' ? (
                          '+ Selecteer slide'
                        ) : (
                          '+ Select slide'
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!compatible}
                        onClick={() => onUseItems([item])}
                        className={`min-h-[38px] flex-1 rounded-xl border text-xs font-semibold transition-all active:scale-[0.98] ${
                          !compatible
                            ? 'bg-slate-100 border-[#D5E2EC] text-[#52637A] cursor-not-allowed'
                            : 'border-[#D5E2EC] bg-[#E8F1F6] hover:bg-[#E6F7F7] hover:border-[#99E2DF] text-[#0F172A] cursor-pointer'
                        }`}
                      >
                        {compatible ? t.useBtn : incompatibleLabel}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      aria-label="Delete"
                      className="min-h-[38px] px-2.5 rounded-xl border border-[#D5E2EC] text-[#52637A] hover:text-red-600 hover:border-red-200 cursor-pointer transition-all active:scale-[0.98]"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
