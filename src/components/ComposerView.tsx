'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FileText,
  Film,
  Image as ImageIcon,
  Plus,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { COPY, type Locale, type LocalMediaItem, type LocalScheduledPost } from '@/lib/i18n';
import type {
  FacebookPostType,
  InstagramPostType,
  LinkedInPostType,
  Platform,
  PlatformPostType,
} from '@/lib/publishers/types';

interface ComposerViewProps {
  locale: Locale;
  selectedMedia: LocalMediaItem[];
  initialDraft?: LocalScheduledPost | null;
  onClearDraft?: () => void;
  onSelectMedia: (items: LocalMediaItem[]) => void;
  onUploadSingleFile: (file: File) => Promise<LocalMediaItem | null>;
  onGoToMedia: () => void;
  onSavePost: (post: LocalScheduledPost, mode: 'draft' | 'schedule' | 'now') => Promise<boolean>;
  onToast: (msg: string) => void;
}

interface PlatformDraftState {
  enabled: boolean;
  postType: PlatformPostType;
  caption: string;
  extra: string;
  altText: string;
}

const MAX_CAROUSEL_SLIDES = 10;

const POST_TYPE_OPTIONS: Record<
  Platform,
  Array<{ value: PlatformPostType; nl: string; en: string }>
> = {
  linkedin: [
    { value: 'standard', nl: 'Standaard bericht', en: 'Standard Post' },
    { value: 'document', nl: 'Document (PDF)', en: 'Document (PDF)' },
    { value: 'video', nl: 'Video', en: 'Video' },
  ],
  facebook: [
    { value: 'post', nl: 'Feed bericht', en: 'Feed Post' },
    { value: 'reel', nl: 'Reel', en: 'Reel' },
    { value: 'album', nl: 'Foto-album', en: 'Photo Album' },
  ],
  instagram: [
    { value: 'post', nl: 'Feed post', en: 'Feed Post' },
    { value: 'reel', nl: 'Reel', en: 'Reel' },
    { value: 'carousel', nl: 'Carrousel', en: 'Carousel' },
    { value: 'story', nl: 'Story', en: 'Story' },
  ],
};

const CHAR_LIMITS: Record<Platform, number> = {
  linkedin: 3000,
  facebook: 63206,
  instagram: 2200,
};

export function ComposerView({
  locale,
  selectedMedia,
  initialDraft,
  onClearDraft,
  onSelectMedia,
  onUploadSingleFile,
  onGoToMedia,
  onSavePost,
  onToast,
}: ComposerViewProps) {
  const t = COPY[locale].compose;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<Platform>('linkedin');
  const [pubMode, setPubMode] = useState<'schedule' | 'now'>('schedule');
  const [schedDate, setSchedDate] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [schedTime, setSchedTime] = useState('09:00');
  const [aiSpec, setAiSpec] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiUsageLabel, setAiUsageLabel] = useState<string | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const [drafts, setDrafts] = useState<Record<Platform, PlatformDraftState>>({
    linkedin: {
      enabled: true,
      postType: 'standard' as LinkedInPostType,
      caption: '',
      extra: 'https://www.goossensheftrucks.be/aanbod/',
      altText: '',
    },
    facebook: {
      enabled: true,
      postType: 'post' as FacebookPostType,
      caption: '',
      extra: 'Lochristi · 09 356 39 69',
      altText: '',
    },
    instagram: {
      enabled: true,
      postType: 'post' as InstagramPostType,
      caption: '',
      extra: '#goossensheftrucks #heftruck #still #ep #lochristi',
      altText: '',
    },
  });

  useEffect(() => {
    if (!initialDraft) return;
    setDrafts((prev) => {
      const next: Record<Platform, PlatformDraftState> = {
        linkedin: { ...prev.linkedin, enabled: false },
        facebook: { ...prev.facebook, enabled: false },
        instagram: { ...prev.instagram, enabled: false },
      };
      for (const p of initialDraft.platforms || []) {
        next[p.platform] = {
          enabled: true,
          postType: p.postType,
          caption: p.caption || '',
          extra: p.extra ?? prev[p.platform].extra,
          altText: p.altText ?? '',
        };
      }
      return next;
    });
    if (initialDraft.platforms?.[0]?.platform) {
      setActiveTab(initialDraft.platforms[0].platform);
    }
    onClearDraft?.();
  }, [initialDraft, onClearDraft]);

  useEffect(() => {
    if (previewSlideIdx >= selectedMedia.length) {
      setPreviewSlideIdx(Math.max(0, selectedMedia.length - 1));
    }
  }, [selectedMedia.length, previewSlideIdx]);

  function updateDraft(plat: Platform, patch: Partial<PlatformDraftState>) {
    setDrafts((prev) => ({
      ...prev,
      [plat]: { ...prev[plat], ...patch },
    }));
  }

  async function handleFileChosen(files: FileList | null) {
    if (!files || files.length === 0) return;
    const chosen = Array.from(files);

    setUploadingMedia(true);
    try {
      let currentImages = selectedMedia.filter((m) => m.mediaType === 'image');

      for (const file of chosen) {
        const isVideo = file.type.startsWith('video/');
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

        if (!isVideo && !isPdf && currentImages.length >= MAX_CAROUSEL_SLIDES) {
          onToast(
            locale === 'nl'
              ? `Maximaal ${MAX_CAROUSEL_SLIDES} slides per carrousel.`
              : `Maximum ${MAX_CAROUSEL_SLIDES} slides per carousel.`
          );
          break;
        }

        const uploaded = await onUploadSingleFile(file);
        if (!uploaded) continue;

        if (uploaded.mediaType === 'video') {
          onSelectMedia([uploaded]);
          updateDraft('linkedin', { postType: 'video' });
          updateDraft('facebook', { postType: 'reel' });
          updateDraft('instagram', { postType: 'reel' });
          setPreviewSlideIdx(0);
          return;
        }

        if (uploaded.mediaType === 'document') {
          onSelectMedia([uploaded]);
          updateDraft('linkedin', { postType: 'document' });
          setPreviewSlideIdx(0);
          return;
        }

        currentImages = [...currentImages, uploaded];
      }

      if (currentImages.length > 0) {
        onSelectMedia(currentImages);
        if (currentImages.length >= 2) {
          updateDraft('instagram', { postType: 'carousel' });
          updateDraft('facebook', { postType: 'album' });
        }
      }
    } finally {
      setUploadingMedia(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function removeSlide(id: string) {
    onSelectMedia(selectedMedia.filter((m) => m.id !== id));
  }

  function moveSlide(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= selectedMedia.length) return;
    const next = [...selectedMedia];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onSelectMedia(next);
    setPreviewSlideIdx(target);
  }

  async function handleGenerateAiDraft() {
    const spec = aiSpec.trim();
    if (!spec) {
      onToast(
        locale === 'nl'
          ? 'Vul eerst een korte machinespecificatie in.'
          : 'Enter a short machine spec first.'
      );
      return;
    }

    setGeneratingAi(true);
    try {
      const res = await fetch('/api/ai/caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ spec }),
      });
      const data = (await res.json()) as {
        source?: 'gemini' | 'cache' | 'template';
        usedThisMonth?: number;
        monthlyCap?: number;
        captions?: { linkedin: string; facebook: string; instagram: string };
        error?: string;
      };

      if (!res.ok || !data.captions) {
        onToast(data.error || 'AI generation failed.');
        return;
      }

      updateDraft('linkedin', { caption: data.captions.linkedin });
      updateDraft('facebook', { caption: data.captions.facebook });
      updateDraft('instagram', { caption: data.captions.instagram });

      if (typeof data.usedThisMonth === 'number' && typeof data.monthlyCap === 'number') {
        setAiUsageLabel(`${data.usedThisMonth} / ${data.monthlyCap}`);
      }

      const sourceTag =
        data.source === 'gemini'
          ? 'Gemini 3.5 Flash-Lite'
          : data.source === 'cache'
          ? 'Cache (0 tokens)'
          : 'Template';

      onToast(
        locale === 'nl'
          ? `Vlaamse teksten gegenereerd (${sourceTag}).`
          : `Flemish captions generated (${sourceTag}).`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'AI request failed');
    } finally {
      setGeneratingAi(false);
    }
  }

  function handleSyncAllFromActive() {
    const text = drafts[activeTab].caption;
    (['linkedin', 'facebook', 'instagram'] as Platform[]).forEach((p) => {
      updateDraft(p, { caption: text });
    });
    onToast(
      locale === 'nl'
        ? 'Tekst gekopieerd naar LinkedIn, Facebook en Instagram.'
        : 'Copied caption to LinkedIn, Facebook, and Instagram.'
    );
  }

  async function handleSubmit(mode: 'draft' | 'schedule' | 'now') {
    const enabledPlatforms = (['linkedin', 'facebook', 'instagram'] as Platform[]).filter(
      (p) => drafts[p].enabled
    );
    if (enabledPlatforms.length === 0) {
      onToast(locale === 'nl' ? 'Selecteer minstens 1 kanaal.' : 'Select at least 1 channel.');
      return;
    }

    if (mode !== 'draft' && drafts.instagram.enabled && selectedMedia.length === 0) {
      onToast(t.igWarn);
      return;
    }

    const imageSlides = selectedMedia.filter((m) => m.mediaType === 'image');
    if (
      mode !== 'draft' &&
      drafts.instagram.enabled &&
      drafts.instagram.postType === 'carousel' &&
      imageSlides.length < 2
    ) {
      onToast(
        locale === 'nl'
          ? 'Instagram Carrousel vereist minstens 2 foto’s.'
          : 'Instagram Carousel requires at least 2 photos.'
      );
      return;
    }

    if (
      mode !== 'draft' &&
      drafts.facebook.enabled &&
      drafts.facebook.postType === 'album' &&
      imageSlides.length < 2
    ) {
      onToast(
        locale === 'nl'
          ? 'Facebook Foto-album vereist minstens 2 foto’s.'
          : 'Facebook Photo Album requires at least 2 photos.'
      );
      return;
    }

    const scheduledAt =
      mode === 'schedule'
        ? new Date(`${schedDate}T${schedTime}:00`).toISOString()
        : mode === 'now'
        ? new Date().toISOString()
        : null;

    const mediaUrls = selectedMedia
      .map((m) => m.publicUrl)
      .filter((u): u is string => Boolean(u));

    const mediaLabel =
      selectedMedia.length === 0
        ? locale === 'nl'
          ? 'Alleen tekst'
          : 'Text only'
        : selectedMedia.length > 1
        ? `${selectedMedia.length} slides`
        : selectedMedia[0].filename;

    const newPost: LocalScheduledPost = {
      id: `post_${Date.now()}`,
      title:
        selectedMedia[0]?.machineRef ||
        drafts[activeTab].caption.slice(0, 48) ||
        'Goossens bericht',
      scheduledAt,
      status: mode === 'draft' ? 'draft' : mode === 'now' ? 'published' : 'scheduled',
      mediaLabel,
      mediaUrls,
      createdAt: new Date().toISOString(),
      platforms: enabledPlatforms.map((p) => ({
        platform: p,
        postType: drafts[p].postType,
        caption: drafts[p].caption,
        extra: drafts[p].extra,
        altText: drafts[p].altText,
      })),
    };

    setSubmitting(true);
    try {
      const ok = await onSavePost(newPost, mode);
      if (ok && mode !== 'draft') {
        setDrafts((prev) => ({
          linkedin: { ...prev.linkedin, caption: '' },
          facebook: { ...prev.facebook, caption: '' },
          instagram: { ...prev.instagram, caption: '', altText: '' },
        }));
        onSelectMedia([]);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const activeDraft = drafts[activeTab];
  const currentPreviewMedia = selectedMedia[previewSlideIdx] || null;
  const isVerticalPreview =
    currentPreviewMedia?.mediaType === 'video' ||
    activeDraft.postType === 'reel' ||
    activeDraft.postType === 'story';

  const currentTypeLabel =
    POST_TYPE_OPTIONS[activeTab].find((o) => o.value === activeDraft.postType)?.[locale] || '';

  const isMultiImageMode =
    (drafts.instagram.enabled && drafts.instagram.postType === 'carousel') ||
    (drafts.facebook.enabled && drafts.facebook.postType === 'album');

  const canAddMoreSlides =
    selectedMedia.length > 0 &&
    selectedMedia.every((m) => m.mediaType === 'image') &&
    selectedMedia.length < MAX_CAROUSEL_SLIDES;

  const needsMoreSlidesForCarousel =
    isMultiImageMode &&
    selectedMedia.filter((m) => m.mediaType === 'image').length < 2;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 mb-6 border-b border-gray-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14161F]">{t.title}</h1>
          <p className="text-sm text-gray-500 mt-1">{t.subtitle}</p>
        </div>
        <span className="text-xs font-semibold text-gray-600 bg-white border border-gray-200 rounded-full px-3 py-1">
          {t.tz}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.95fr)] gap-6 items-start">
        {/* Left Column: Composer */}
        <div className="flex flex-col gap-5">
          {/* Step 1: Media & Multi-Slide Carousel Strip */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-semibold text-[#14161F]">
                {t.mediaTitle}
                {selectedMedia.length > 1 && (
                  <span className="ml-2 text-xs font-semibold text-[#D94E00] tabular-nums">
                    ({selectedMedia.length} / {MAX_CAROUSEL_SLIDES})
                  </span>
                )}
              </h2>
              <button
                type="button"
                onClick={onGoToMedia}
                className="text-xs font-semibold text-[#D94E00] hover:underline cursor-pointer"
              >
                {t.mediaFromLib}
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,video/mp4,video/quicktime,application/pdf"
              className="hidden"
              onChange={(e) => void handleFileChosen(e.target.files)}
            />

            {selectedMedia.length === 0 ? (
              <button
                type="button"
                disabled={uploadingMedia}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  void handleFileChosen(e.dataTransfer.files);
                }}
                className={`w-full border border-dashed rounded-lg p-6 flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition-colors disabled:opacity-60 ${
                  isDragging
                    ? 'border-[#D94E00] bg-[#FFF3EC]'
                    : 'border-gray-300 bg-[#F5F5F4] hover:bg-gray-100'
                }`}
              >
                <Upload className="h-5 w-5 text-gray-500" />
                <span className="text-sm text-gray-700 font-medium">
                  {uploadingMedia
                    ? locale === 'nl'
                      ? 'Bezig met uploaden naar Supabase...'
                      : 'Uploading to Supabase Storage...'
                    : isMultiImageMode
                    ? locale === 'nl'
                      ? 'Selecteer meerdere foto’s tegelijk (of sleep ze hierheen) voor je carrousel'
                      : 'Select multiple photos at once (or drag & drop) for your carousel'
                    : t.mediaDrop}
                </span>
              </button>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  void handleFileChosen(e.dataTransfer.files);
                }}
                className={`rounded-lg border p-3 transition-colors ${
                  isDragging ? 'border-[#D94E00] bg-[#FFF3EC]' : 'border-gray-200 bg-[#F5F5F4]'
                }`}
              >
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {selectedMedia.map((item, idx) => (
                    <div
                      key={item.id}
                      onClick={() => setPreviewSlideIdx(idx)}
                      className={`group relative rounded-lg border bg-white overflow-hidden cursor-pointer ${
                        previewSlideIdx === idx ? 'border-[#D94E00] ring-1 ring-[#D94E00]' : 'border-gray-200'
                      }`}
                    >
                      <div className="h-24 bg-[#0E0F12] flex items-center justify-center overflow-hidden">
                        {item.mediaType === 'image' && item.previewUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.previewUrl}
                            alt={item.filename}
                            className="h-full w-full object-cover"
                          />
                        ) : item.mediaType === 'video' ? (
                          <Film className="h-6 w-6 text-orange-400" />
                        ) : item.mediaType === 'document' ? (
                          <FileText className="h-6 w-6 text-orange-400" />
                        ) : (
                          <ImageIcon className="h-6 w-6 text-orange-400" />
                        )}
                      </div>

                      <span className="absolute top-1.5 left-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/75 text-white tabular-nums">
                        {idx + 1}
                      </span>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeSlide(item.id);
                        }}
                        aria-label="Remove slide"
                        className="absolute top-1.5 right-1.5 h-6 w-6 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-red-600 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>

                      <div className="px-2 py-1.5 flex items-center justify-between gap-1 text-[11px] text-gray-600">
                        <span className="truncate font-medium">{item.filename}</span>
                        {selectedMedia.length > 1 && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                moveSlide(idx, -1);
                              }}
                              aria-label="Move slide left"
                              className="p-0.5 rounded hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowLeft className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === selectedMedia.length - 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                moveSlide(idx, 1);
                              }}
                              aria-label="Move slide right"
                              className="p-0.5 rounded hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  {canAddMoreSlides && (
                    <button
                      type="button"
                      disabled={uploadingMedia}
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[122px] rounded-lg border border-dashed border-gray-300 bg-white hover:border-[#D94E00] hover:bg-[#FFF3EC] flex flex-col items-center justify-center gap-1.5 p-2 text-center cursor-pointer transition-colors disabled:opacity-60"
                    >
                      <Plus className="h-5 w-5 text-[#D94E00]" />
                      <span className="text-xs font-semibold text-[#14161F]">
                        {uploadingMedia
                          ? locale === 'nl'
                            ? 'Uploaden...'
                            : 'Uploading...'
                          : locale === 'nl'
                          ? `Slide toevoegen`
                          : `Add slide`}
                      </span>
                      <span className="text-[11px] text-gray-500 tabular-nums">
                        {selectedMedia.length} / {MAX_CAROUSEL_SLIDES}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Collapsible AI Helper */}
          <details className="bg-[#F5F5F4] border border-gray-200 rounded-xl px-4 py-3">
            <summary className="flex items-center justify-between cursor-pointer list-none text-sm font-semibold text-[#14161F]">
              <span className="inline-flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#D94E00]" />
                {t.aiSummary}
              </span>
              <span className="text-xs font-medium text-gray-500 tabular-nums">
                {aiUsageLabel ? `AI: ${aiUsageLabel}` : t.aiQuota}
              </span>
            </summary>
            <div className="mt-3 flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={aiSpec}
                onChange={(e) => setAiSpec(e.target.value)}
                placeholder={t.aiPlaceholder}
                className="flex-1 min-h-[42px] px-3 rounded-lg border border-gray-300 bg-white text-sm"
              />
              <button
                type="button"
                disabled={generatingAi}
                onClick={() => void handleGenerateAiDraft()}
                className="min-h-[42px] px-4 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-sm font-semibold text-[#14161F] cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {generatingAi ? (locale === 'nl' ? 'Bezig...' : 'Generating...') : t.aiGenerate}
              </button>
            </div>
          </details>

          {/* Step 2: Separate Per-Platform Tabs under One Card */}
          <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
            <div className="grid grid-cols-3 gap-2 p-3 bg-[#F5F5F4] border-b border-gray-200">
              {(['linkedin', 'facebook', 'instagram'] as Platform[]).map((plat) => {
                const label = plat.charAt(0).toUpperCase() + plat.slice(1);
                const isActive = activeTab === plat;
                const d = drafts[plat];
                return (
                  <div
                    key={plat}
                    onClick={() => setActiveTab(plat)}
                    role="tab"
                    aria-selected={isActive}
                    className={`min-h-[44px] px-3 py-2 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-white border-[#D94E00] shadow-[inset_0_-2px_0_#D94E00]'
                        : 'bg-white/70 border-gray-200 hover:bg-white'
                    }`}
                  >
                    <label
                      className="flex items-center gap-2 text-sm font-semibold text-[#14161F] cursor-pointer"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={d.enabled}
                        onChange={(e) => updateDraft(plat, { enabled: e.target.checked })}
                        className="h-4 w-4 accent-[#D94E00] cursor-pointer"
                      />
                      <span onClick={() => setActiveTab(plat)}>{label}</span>
                    </label>
                  </div>
                );
              })}
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label
                  htmlFor={`type-${activeTab}`}
                  className="block text-xs font-semibold text-gray-700 mb-1.5"
                >
                  {t.postTypeLabel} ({activeTab.charAt(0).toUpperCase() + activeTab.slice(1)})
                </label>
                <select
                  id={`type-${activeTab}`}
                  value={activeDraft.postType}
                  onChange={(e) =>
                    updateDraft(activeTab, { postType: e.target.value as PlatformPostType })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg border border-gray-300 bg-white text-sm font-medium text-[#14161F]"
                >
                  {POST_TYPE_OPTIONS[activeTab].map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt[locale]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor={`caption-${activeTab}`}
                    className="text-xs font-semibold text-gray-700"
                  >
                    {t.captionLabel}
                  </label>
                  <button
                    type="button"
                    onClick={handleSyncAllFromActive}
                    className="text-xs font-semibold text-[#D94E00] hover:underline cursor-pointer"
                  >
                    {t.syncAll}
                  </button>
                </div>
                <textarea
                  id={`caption-${activeTab}`}
                  rows={5}
                  value={activeDraft.caption}
                  onChange={(e) => updateDraft(activeTab, { caption: e.target.value })}
                  className="w-full p-3 rounded-lg border border-gray-300 bg-white text-sm text-[#14161F] leading-relaxed"
                />
                <div className="text-right text-xs text-gray-500 mt-1 tabular-nums">
                  {activeDraft.caption.length} / {CHAR_LIMITS[activeTab]}
                </div>
              </div>

              {activeTab === 'instagram' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="ig-tags"
                      className="block text-xs font-semibold text-gray-700 mb-1.5"
                    >
                      {t.igTags}
                    </label>
                    <input
                      id="ig-tags"
                      type="text"
                      value={activeDraft.extra}
                      onChange={(e) => updateDraft('instagram', { extra: e.target.value })}
                      className="w-full min-h-[42px] px-3 rounded-lg border border-gray-300 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ig-alt"
                      className="block text-xs font-semibold text-gray-700 mb-1.5"
                    >
                      {t.igAlt}
                    </label>
                    <input
                      id="ig-alt"
                      type="text"
                      value={activeDraft.altText}
                      onChange={(e) => updateDraft('instagram', { altText: e.target.value })}
                      className="w-full min-h-[42px] px-3 rounded-lg border border-gray-300 text-sm"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor={`extra-${activeTab}`}
                    className="block text-xs font-semibold text-gray-700 mb-1.5"
                  >
                    {activeTab === 'linkedin' ? t.liExtra : t.fbExtra}
                  </label>
                  <input
                    id={`extra-${activeTab}`}
                    type="text"
                    value={activeDraft.extra}
                    onChange={(e) => updateDraft(activeTab, { extra: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-lg border border-gray-300 text-sm"
                  />
                </div>
              )}

              {/* Compatibility Notices */}
              {drafts.instagram.enabled && selectedMedia.length === 0 && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  {t.igWarn}
                </div>
              )}
              {needsMoreSlidesForCarousel && selectedMedia.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  {locale === 'nl'
                    ? 'Carrousel / Foto-album vereist minstens 2 foto’s. Klik op "Slide toevoegen" hierboven om extra slides bij te voegen.'
                    : 'Carousel / Photo Album requires at least 2 photos. Click "Add slide" above to add more slides.'}
                </div>
              )}
              {drafts.linkedin.enabled &&
                drafts.linkedin.postType === 'document' &&
                selectedMedia[0]?.mediaType !== 'document' && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    {t.liPdfWarn}
                  </div>
                )}
            </div>
          </div>

          {/* Step 3: Schedule & Submit Bar */}
          <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex bg-[#F5F5F4] border border-gray-200 rounded-lg p-1">
                <button
                  type="button"
                  onClick={() => setPubMode('schedule')}
                  className={`min-h-[36px] px-3 rounded-md text-xs font-semibold cursor-pointer ${
                    pubMode === 'schedule'
                      ? 'bg-white text-[#14161F] shadow-xs'
                      : 'text-gray-500'
                  }`}
                >
                  {t.modeSchedule}
                </button>
                <button
                  type="button"
                  onClick={() => setPubMode('now')}
                  className={`min-h-[36px] px-3 rounded-md text-xs font-semibold cursor-pointer ${
                    pubMode === 'now' ? 'bg-white text-[#14161F] shadow-xs' : 'text-gray-500'
                  }`}
                >
                  {t.modeNow}
                </button>
              </div>

              {pubMode === 'schedule' && (
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={schedDate}
                    onChange={(e) => setSchedDate(e.target.value)}
                    aria-label="Date"
                    className="min-h-[40px] px-2.5 rounded-lg border border-gray-300 text-sm tabular-nums"
                  />
                  <input
                    type="time"
                    value={schedTime}
                    onChange={(e) => setSchedTime(e.target.value)}
                    aria-label="Time"
                    className="min-h-[40px] px-2.5 rounded-lg border border-gray-300 text-sm tabular-nums"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit('draft')}
                className="min-h-[44px] px-4 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-sm font-semibold text-[#14161F] cursor-pointer"
              >
                {t.saveDraft}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit(pubMode)}
                className="min-h-[44px] px-5 rounded-lg bg-[#D94E00] hover:bg-[#BF4300] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {pubMode === 'now' ? t.submitNow : t.submitSchedule}
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Live Branded Carousel / Post Preview */}
        <aside className="lg:sticky lg:top-6 bg-white border border-gray-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[#14161F]">
              {t.previewTitle} {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}
            </h2>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#F5F5F4] border border-gray-200 text-gray-700">
              {currentTypeLabel}
              {selectedMedia.length > 1 ? ` · ${selectedMedia.length} slides` : ''}
            </span>
          </div>

          <div className="border border-gray-200 rounded-lg overflow-hidden bg-white">
            <div className="p-3 flex items-center gap-2.5 border-b border-gray-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/goossens-icon.jpg"
                alt="Goossens"
                className="h-9 w-9 rounded-full object-cover border border-gray-200"
              />
              <div>
                <div className="text-sm font-bold text-[#14161F]">Goossens Heftrucks BV</div>
                <div className="text-xs text-gray-500">{t.previewSub}</div>
              </div>
            </div>

            {currentPreviewMedia && (
              <div
                className={`relative bg-[#0E0F12] text-white flex items-center justify-center overflow-hidden ${
                  isVerticalPreview ? 'aspect-[9/12] max-h-[340px] w-full' : 'aspect-[4/3] w-full'
                }`}
              >
                {currentPreviewMedia.mediaType === 'image' && currentPreviewMedia.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={currentPreviewMedia.previewUrl}
                    alt={currentPreviewMedia.filename}
                    className="h-full w-full object-cover"
                  />
                ) : currentPreviewMedia.mediaType === 'video' && currentPreviewMedia.previewUrl ? (
                  <video
                    src={currentPreviewMedia.previewUrl}
                    controls
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="p-6 text-center">
                    <FileText className="h-8 w-8 text-[#D94E00] mx-auto mb-2" />
                    <div className="text-sm font-semibold">{currentPreviewMedia.filename}</div>
                  </div>
                )}

                {selectedMedia.length > 1 && (
                  <>
                    <span className="absolute top-2.5 right-2.5 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-black/70 text-white tabular-nums">
                      {previewSlideIdx + 1} / {selectedMedia.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewSlideIdx((i) => Math.max(0, i - 1))}
                      disabled={previewSlideIdx === 0}
                      aria-label="Previous slide"
                      className="absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewSlideIdx((i) => Math.min(selectedMedia.length - 1, i + 1))
                      }
                      disabled={previewSlideIdx === selectedMedia.length - 1}
                      aria-label="Next slide"
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <div className="absolute bottom-2.5 left-0 right-0 flex justify-center gap-1.5">
                      {selectedMedia.map((m, idx) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPreviewSlideIdx(idx)}
                          aria-label={`Slide ${idx + 1}`}
                          className={`h-2 w-2 rounded-full cursor-pointer ${
                            idx === previewSlideIdx ? 'bg-[#D94E00]' : 'bg-white/60'
                          }`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="p-3.5 text-sm text-[#14161F] whitespace-pre-wrap break-words">
              {activeDraft.caption || (
                <span className="text-gray-400">{t.previewEmpty}</span>
              )}
            </div>

            {activeTab === 'instagram' && activeDraft.extra.trim() && (
              <div className="px-3.5 pb-3 text-xs font-medium text-indigo-700">
                {activeDraft.extra}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
