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

export interface PlatformSlide extends LocalMediaItem {
  altText: string;
}

interface PlatformComposerState {
  enabled: boolean;
  postType: PlatformPostType;
  media: PlatformSlide[];
  caption: string;
  extra: string;
  documentTitle: string;
}

interface ComposerViewProps {
  locale: Locale;
  initialDraft?: LocalScheduledPost | null;
  onClearDraft?: () => void;
  pendingMediaAttachment?: { platform: Platform; item: LocalMediaItem } | null;
  onConsumePendingMedia?: () => void;
  onUploadSingleFile: (file: File) => Promise<LocalMediaItem | null>;
  onOpenMediaForPlatform: (platform: Platform) => void;
  onSavePost: (post: LocalScheduledPost, mode: 'draft' | 'schedule' | 'now') => Promise<boolean>;
  onToast: (msg: string) => void;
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
    { value: 'carousel', nl: 'Carrousel (max 10 slides)', en: 'Carousel (up to 10 slides)' },
    { value: 'reel', nl: 'Reel', en: 'Reel' },
    { value: 'story', nl: 'Story', en: 'Story' },
  ],
};

const CHAR_LIMITS: Record<Platform, number> = {
  linkedin: 3000,
  facebook: 63206,
  instagram: 2200,
};

function createDefaultComposers(): Record<Platform, PlatformComposerState> {
  return {
    linkedin: {
      enabled: true,
      postType: 'standard' as LinkedInPostType,
      media: [],
      caption: '',
      extra: 'https://www.goossensheftrucks.be/aanbod/',
      documentTitle: '',
    },
    facebook: {
      enabled: true,
      postType: 'post' as FacebookPostType,
      media: [],
      caption: '',
      extra: 'Lochristi · 09 356 39 69',
      documentTitle: '',
    },
    instagram: {
      enabled: true,
      postType: 'post' as InstagramPostType,
      media: [],
      caption: '',
      extra: '#goossensheftrucks #heftruck #still #ep #lochristi',
      documentTitle: '',
    },
  };
}

function getAcceptForPlatformType(plat: Platform, postType: PlatformPostType): string {
  if (plat === 'linkedin' && postType === 'document') return 'application/pdf,.pdf';
  if (postType === 'video' || postType === 'reel') return 'video/mp4,video/quicktime';
  if (
    (plat === 'instagram' && (postType === 'post' || postType === 'carousel')) ||
    (plat === 'facebook' && postType === 'album')
  ) {
    return 'image/*';
  }
  return 'image/*,video/mp4,video/quicktime';
}

function isMultiMode(plat: Platform, postType: PlatformPostType): boolean {
  return (
    (plat === 'instagram' && postType === 'carousel') ||
    (plat === 'facebook' && postType === 'album') ||
    (plat === 'linkedin' && postType === 'standard')
  );
}

export function ComposerView({
  locale,
  initialDraft,
  onClearDraft,
  pendingMediaAttachment,
  onConsumePendingMedia,
  onUploadSingleFile,
  onOpenMediaForPlatform,
  onSavePost,
  onToast,
}: ComposerViewProps) {
  const t = COPY[locale].compose;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<Platform>('linkedin');
  const [composers, setComposers] = useState<Record<Platform, PlatformComposerState>>(
    createDefaultComposers
  );
  const [selectedSlideByPlat, setSelectedSlideByPlat] = useState<Record<Platform, number>>({
    linkedin: 0,
    facebook: 0,
    instagram: 0,
  });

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
  const [submitting, setSubmitting] = useState(false);

  // Restore saved draft into independent platform states
  useEffect(() => {
    if (!initialDraft) return;
    setComposers(() => {
      const base = createDefaultComposers();
      (['linkedin', 'facebook', 'instagram'] as Platform[]).forEach((p) => {
        base[p].enabled = false;
      });

      for (const p of initialDraft.platforms || []) {
        const slides: PlatformSlide[] = (p.slides || []).map((s, idx) => ({
          id: `draft_slide_${p.platform}_${idx}_${Date.now()}`,
          filename: s.filename || `Slide ${idx + 1}`,
          machineRef: initialDraft.title,
          mediaType:
            p.mediaType === 'video'
              ? 'video'
              : p.mediaType === 'document'
              ? 'document'
              : 'image',
          mimeType:
            p.mediaType === 'video'
              ? 'video/mp4'
              : p.mediaType === 'document'
              ? 'application/pdf'
              : 'image/jpeg',
          sizeLabel: 'Saved',
          publicUrl: s.url,
          previewUrl: p.mediaType === 'document' ? undefined : s.url,
          createdAt: initialDraft.createdAt,
          altText: s.altText || p.altText || '',
        }));

        base[p.platform] = {
          enabled: true,
          postType: p.postType,
          media: slides,
          caption: p.caption || '',
          extra: p.extra ?? base[p.platform].extra,
          documentTitle: p.documentTitle || '',
        };
      }
      return base;
    });

    if (initialDraft.platforms?.[0]?.platform) {
      setActiveTab(initialDraft.platforms[0].platform);
    }
    onClearDraft?.();
  }, [initialDraft, onClearDraft]);

  // Attach asset picked from Media Library directly into the requesting platform
  useEffect(() => {
    if (!pendingMediaAttachment) return;
    const { platform, item } = pendingMediaAttachment;

    setComposers((prev) => {
      const current = prev[platform];
      const slide: PlatformSlide = { ...item, altText: '' };
      let nextMedia: PlatformSlide[];
      let nextPostType = current.postType;

      if (item.mediaType === 'video') {
        nextMedia = [slide];
        nextPostType = platform === 'linkedin' ? 'video' : 'reel';
      } else if (item.mediaType === 'document') {
        nextMedia = [slide];
        if (platform === 'linkedin') nextPostType = 'document';
      } else if (isMultiMode(platform, current.postType)) {
        const existingImages = current.media.filter((m) => m.mediaType === 'image');
        if (
          existingImages.some((m) => m.id === item.id) ||
          existingImages.length >= MAX_CAROUSEL_SLIDES
        ) {
          nextMedia = existingImages;
        } else {
          nextMedia = [...existingImages, slide];
        }
      } else {
        nextMedia = [slide];
      }

      return {
        ...prev,
        [platform]: {
          ...current,
          postType: nextPostType,
          media: nextMedia,
          documentTitle:
            item.mediaType === 'document' && !current.documentTitle
              ? item.machineRef
              : current.documentTitle,
        },
      };
    });

    setActiveTab(platform);
    onConsumePendingMedia?.();
  }, [pendingMediaAttachment, onConsumePendingMedia]);

  function updateComposer(plat: Platform, patch: Partial<PlatformComposerState>) {
    setComposers((prev) => ({
      ...prev,
      [plat]: { ...prev[plat], ...patch },
    }));
  }

  function handleChangePostType(plat: Platform, nextType: PlatformPostType) {
    setComposers((prev) => {
      const current = prev[plat];
      // Filter incompatible media silently or keep compatible items
      let nextMedia = current.media;
      if (plat === 'linkedin' && nextType === 'document') {
        nextMedia = current.media.filter((m) => m.mediaType === 'document').slice(0, 1);
      } else if (nextType === 'video' || nextType === 'reel') {
        nextMedia = current.media.filter((m) => m.mediaType === 'video').slice(0, 1);
      } else if (
        (plat === 'instagram' && (nextType === 'post' || nextType === 'carousel')) ||
        (plat === 'facebook' && nextType === 'album')
      ) {
        nextMedia = current.media.filter((m) => m.mediaType === 'image');
        if (nextType === 'post') nextMedia = nextMedia.slice(0, 1);
      }

      return {
        ...prev,
        [plat]: {
          ...current,
          postType: nextType,
          media: nextMedia,
        },
      };
    });
    setSelectedSlideByPlat((prev) => ({ ...prev, [plat]: 0 }));
  }

  async function handleFileChosen(files: FileList | null) {
    if (!files || files.length === 0) return;
    const plat = activeTab;
    const currentType = composers[plat].postType;
    const allowMultiple = isMultiMode(plat, currentType);
    const chosen = allowMultiple ? Array.from(files) : [files[0]];

    setUploadingMedia(true);
    try {
      let currentImages = allowMultiple
        ? composers[plat].media.filter((m) => m.mediaType === 'image')
        : [];

      for (const file of chosen) {
        const isVideo = file.type.startsWith('video/');
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

        // Enforce format expectations for the selected post type
        if (plat === 'linkedin' && currentType === 'document' && !isPdf) {
          onToast(
            locale === 'nl'
              ? 'Kies een .pdf bestand voor LinkedIn Document (PDF).'
              : 'Select a .pdf file for LinkedIn Document (PDF).'
          );
          continue;
        }
        if ((currentType === 'video' || currentType === 'reel') && !isVideo) {
          onToast(
            locale === 'nl'
              ? 'Kies een MP4- of MOV-video voor dit berichttype.'
              : 'Select an MP4 or MOV video for this post type.'
          );
          continue;
        }
        if (
          ((plat === 'instagram' && (currentType === 'post' || currentType === 'carousel')) ||
            (plat === 'facebook' && currentType === 'album')) &&
          (isVideo || isPdf)
        ) {
          onToast(
            locale === 'nl'
              ? 'Dit berichttype ondersteunt enkel foto’s (JPG/PNG/WEBP).'
              : 'This post type only accepts photos (JPG/PNG/WEBP).'
          );
          continue;
        }

        if (!isVideo && !isPdf && allowMultiple && currentImages.length >= MAX_CAROUSEL_SLIDES) {
          onToast(
            locale === 'nl'
              ? `Maximaal ${MAX_CAROUSEL_SLIDES} slides toegestaan.`
              : `Maximum ${MAX_CAROUSEL_SLIDES} slides allowed.`
          );
          break;
        }

        const uploaded = await onUploadSingleFile(file);
        if (!uploaded) continue;

        const slide: PlatformSlide = { ...uploaded, altText: '' };

        if (uploaded.mediaType === 'video' || uploaded.mediaType === 'document') {
          updateComposer(plat, {
            media: [slide],
            documentTitle:
              uploaded.mediaType === 'document' && !composers[plat].documentTitle
                ? uploaded.machineRef
                : composers[plat].documentTitle,
          });
          setSelectedSlideByPlat((prev) => ({ ...prev, [plat]: 0 }));
          return;
        }

        if (allowMultiple) {
          currentImages = [...currentImages, slide];
        } else {
          updateComposer(plat, { media: [slide] });
          setSelectedSlideByPlat((prev) => ({ ...prev, [plat]: 0 }));
          return;
        }
      }

      if (allowMultiple && currentImages.length > 0) {
        updateComposer(plat, { media: currentImages });
        setSelectedSlideByPlat((prev) => ({
          ...prev,
          [plat]: Math.max(0, currentImages.length - 1),
        }));
      }
    } finally {
      setUploadingMedia(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function removeSlide(plat: Platform, id: string) {
    const next = composers[plat].media.filter((m) => m.id !== id);
    updateComposer(plat, { media: next });
    setSelectedSlideByPlat((prev) => ({
      ...prev,
      [plat]: Math.min(prev[plat], Math.max(0, next.length - 1)),
    }));
  }

  function moveSlide(plat: Platform, index: number, direction: -1 | 1) {
    const list = composers[plat].media;
    const target = index + direction;
    if (target < 0 || target >= list.length) return;
    const next = [...list];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    updateComposer(plat, { media: next });
    setSelectedSlideByPlat((prev) => ({ ...prev, [plat]: target }));
  }

  function updateSlideAltText(plat: Platform, slideIndex: number, altText: string) {
    setComposers((prev) => {
      const media = prev[plat].media.map((s, idx) =>
        idx === slideIndex ? { ...s, altText } : s
      );
      return {
        ...prev,
        [plat]: { ...prev[plat], media },
      };
    });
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

      updateComposer('linkedin', { caption: data.captions.linkedin });
      updateComposer('facebook', { caption: data.captions.facebook });
      updateComposer('instagram', { caption: data.captions.instagram });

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

  function handleSyncCaptionToEnabled() {
    const text = composers[activeTab].caption;
    setComposers((prev) => {
      const next = { ...prev };
      (['linkedin', 'facebook', 'instagram'] as Platform[]).forEach((p) => {
        if (next[p].enabled) {
          next[p] = { ...next[p], caption: text };
        }
      });
      return next;
    });
    onToast(
      locale === 'nl'
        ? 'Tekst gekopieerd naar alle ingeschakelde kanalen.'
        : 'Copied caption to all enabled channels.'
    );
  }

  function getMediaTypeForComposer(c: PlatformComposerState): 'none' | 'image' | 'carousel' | 'video' | 'document' {
    if (c.media.length === 0) return 'none';
    if (c.media[0].mediaType === 'video') return 'video';
    if (c.media[0].mediaType === 'document') return 'document';
    if (c.media.length > 1) return 'carousel';
    return 'image';
  }

  function validatePlatform(plat: Platform, c: PlatformComposerState): string | null {
    if (plat === 'instagram') {
      if (c.media.length === 0) {
        return t.igWarn;
      }
      if (c.postType === 'carousel' && c.media.filter((m) => m.mediaType === 'image').length < 2) {
        return locale === 'nl'
          ? 'Instagram Carrousel vereist minstens 2 foto’s.'
          : 'Instagram Carousel requires at least 2 photos.';
      }
      if (c.postType === 'reel' && c.media[0]?.mediaType !== 'video') {
        return locale === 'nl'
          ? 'Instagram Reel vereist een MP4/MOV-video.'
          : 'Instagram Reel requires an MP4/MOV video.';
      }
    }

    if (plat === 'facebook') {
      if (c.postType === 'album' && c.media.filter((m) => m.mediaType === 'image').length < 2) {
        return locale === 'nl'
          ? 'Facebook Foto-album vereist minstens 2 foto’s.'
          : 'Facebook Photo Album requires at least 2 photos.';
      }
      if (c.postType === 'reel' && c.media[0]?.mediaType !== 'video') {
        return locale === 'nl'
          ? 'Facebook Reel vereist een MP4/MOV-video.'
          : 'Facebook Reel requires an MP4/MOV video.';
      }
    }

    if (plat === 'linkedin') {
      if (c.postType === 'document' && c.media[0]?.mediaType !== 'document') {
        return t.liPdfWarn;
      }
      if (c.postType === 'video' && c.media[0]?.mediaType !== 'video') {
        return locale === 'nl'
          ? 'LinkedIn Video vereist een MP4/MOV-video.'
          : 'LinkedIn Video requires an MP4/MOV video.';
      }
    }

    return null;
  }

  async function handleSubmit(mode: 'draft' | 'schedule' | 'now') {
    const enabledPlatforms = (['linkedin', 'facebook', 'instagram'] as Platform[]).filter(
      (p) => composers[p].enabled
    );
    if (enabledPlatforms.length === 0) {
      onToast(locale === 'nl' ? 'Selecteer minstens 1 kanaal.' : 'Select at least 1 channel.');
      return;
    }

    if (mode !== 'draft') {
      for (const plat of enabledPlatforms) {
        const err = validatePlatform(plat, composers[plat]);
        if (err) {
          setActiveTab(plat);
          onToast(err);
          return;
        }
      }
    }

    const scheduledAt =
      mode === 'schedule'
        ? new Date(`${schedDate}T${schedTime}:00`).toISOString()
        : mode === 'now'
        ? new Date().toISOString()
        : null;

    const primaryComposer = composers[activeTab].enabled
      ? composers[activeTab]
      : composers[enabledPlatforms[0]];

    const allUrls = Array.from(
      new Set(
        enabledPlatforms.flatMap((p) =>
          composers[p].media.map((m) => m.publicUrl).filter((u): u is string => Boolean(u))
        )
      )
    );

    const mediaSummaryParts = enabledPlatforms.map((p) => {
      const m = composers[p].media;
      if (m.length === 0) return `${p}: tekst`;
      if (m.length > 1) return `${p}: ${m.length} slides`;
      return `${p}: ${m[0].filename}`;
    });

    const newPost: LocalScheduledPost = {
      id: `post_${Date.now()}`,
      title:
        primaryComposer.media[0]?.machineRef ||
        primaryComposer.caption.slice(0, 48) ||
        'Goossens bericht',
      scheduledAt,
      status: mode === 'draft' ? 'draft' : mode === 'now' ? 'published' : 'scheduled',
      mediaLabel: mediaSummaryParts.join(' · '),
      mediaUrls: allUrls,
      createdAt: new Date().toISOString(),
      platforms: enabledPlatforms.map((p) => {
        const c = composers[p];
        const mType = getMediaTypeForComposer(c);
        return {
          platform: p,
          postType: c.postType,
          caption: c.caption,
          extra: c.extra,
          altText: c.media[0]?.altText || '',
          mediaType: mType,
          mediaUrls: c.media.map((s) => s.publicUrl).filter((u): u is string => Boolean(u)),
          slides: c.media
            .filter((s) => Boolean(s.publicUrl))
            .map((s) => ({
              url: s.publicUrl!,
              filename: s.filename,
              altText: s.altText,
            })),
          documentTitle: c.documentTitle,
        };
      }),
    };

    setSubmitting(true);
    try {
      const ok = await onSavePost(newPost, mode);
      if (ok && mode !== 'draft') {
        setComposers(createDefaultComposers());
        setSelectedSlideByPlat({ linkedin: 0, facebook: 0, instagram: 0 });
      }
    } finally {
      setSubmitting(false);
    }
  }

  const current = composers[activeTab];
  const activeSlideIndex = Math.min(
    selectedSlideByPlat[activeTab] || 0,
    Math.max(0, current.media.length - 1)
  );
  const currentSlide = current.media[activeSlideIndex] || null;
  const allowMultiple = isMultiMode(activeTab, current.postType);
  const acceptAttr = getAcceptForPlatformType(activeTab, current.postType);
  const isStory = activeTab === 'instagram' && current.postType === 'story';
  const isDocument = activeTab === 'linkedin' && current.postType === 'document';
  const isVideoType = current.postType === 'video' || current.postType === 'reel';
  const isImageList =
    (activeTab === 'instagram' && current.postType === 'carousel') ||
    (activeTab === 'facebook' && current.postType === 'album') ||
    (activeTab === 'linkedin' && current.postType === 'standard');

  const canAddMoreSlides =
    allowMultiple &&
    current.media.length > 0 &&
    current.media.every((m) => m.mediaType === 'image') &&
    current.media.length < MAX_CAROUSEL_SLIDES;

  const isVerticalPreview =
    currentSlide?.mediaType === 'video' ||
    current.postType === 'reel' ||
    current.postType === 'story';

  const currentTypeLabel =
    POST_TYPE_OPTIONS[activeTab].find((o) => o.value === current.postType)?.[locale] || '';

  const validationWarning = current.enabled ? validatePlatform(activeTab, current) : null;

  const uploadPromptText = (() => {
    if (uploadingMedia) {
      return locale === 'nl'
        ? 'Bezig met uploaden naar Supabase...'
        : 'Uploading to Supabase Storage...';
    }
    if (isDocument) {
      return locale === 'nl'
        ? 'Sleep of kies een PDF-bestand (brochure / fiche) voor LinkedIn'
        : 'Drop or select a PDF document for LinkedIn';
    }
    if (isVideoType) {
      return locale === 'nl'
        ? 'Sleep of kies een MP4/MOV-video (tot 50 MB)'
        : 'Drop or select an MP4/MOV video (up to 50 MB)';
    }
    if (activeTab === 'instagram' && current.postType === 'carousel') {
      return locale === 'nl'
        ? 'Sleep of kies tot 10 foto’s voor je Instagram Carrousel (elk met eigen alt-tekst)'
        : 'Drop or select up to 10 photos for your Instagram Carousel (each with its own alt text)';
    }
    if (activeTab === 'facebook' && current.postType === 'album') {
      return locale === 'nl'
        ? 'Sleep of kies meerdere foto’s voor je Facebook Foto-album'
        : 'Drop or select multiple photos for your Facebook Photo Album';
    }
    return t.mediaDrop;
  })();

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
        {/* Left Column: Independent Per-Platform Composers */}
        <div className="flex flex-col gap-5">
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

          {/* Platform Switcher + Adaptive Independent Composer */}
          <div className="bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden">
            <div className="grid grid-cols-3 gap-2 p-3 bg-[#F5F5F4] border-b border-gray-200">
              {(['linkedin', 'facebook', 'instagram'] as Platform[]).map((plat) => {
                const label = plat.charAt(0).toUpperCase() + plat.slice(1);
                const isActive = activeTab === plat;
                const c = composers[plat];
                const typeShort =
                  POST_TYPE_OPTIONS[plat].find((o) => o.value === c.postType)?.[locale].split(' ')[0] ||
                  '';

                return (
                  <div
                    key={plat}
                    onClick={() => setActiveTab(plat)}
                    role="tab"
                    aria-selected={isActive}
                    className={`min-h-[48px] px-3 py-2 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-white border-[#D94E00] shadow-[inset_0_-2px_0_#D94E00]'
                        : 'bg-white/70 border-gray-200 hover:bg-white'
                    } ${!c.enabled ? 'opacity-65' : ''}`}
                  >
                    <label
                      className="flex items-center gap-2 text-sm font-semibold text-[#14161F] cursor-pointer min-w-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={c.enabled}
                        onChange={(e) => updateComposer(plat, { enabled: e.target.checked })}
                        className="h-4 w-4 accent-[#D94E00] cursor-pointer shrink-0"
                      />
                      <span onClick={() => setActiveTab(plat)} className="truncate">
                        {label}
                      </span>
                    </label>
                    <span className="hidden sm:inline-block text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F5F5F4] text-gray-600 shrink-0 tabular-nums">
                      {typeShort}
                      {c.media.length > 1 ? ` (${c.media.length})` : ''}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Active Platform's Dedicated Adaptive Composer */}
            <div className="p-5 space-y-5">
              {/* 1. Post Type Selector */}
              <div>
                <label
                  htmlFor={`type-${activeTab}`}
                  className="block text-xs font-semibold text-gray-700 mb-1.5"
                >
                  {t.postTypeLabel} ({activeTab.charAt(0).toUpperCase() + activeTab.slice(1)})
                </label>
                <select
                  id={`type-${activeTab}`}
                  value={current.postType}
                  onChange={(e) =>
                    handleChangePostType(activeTab, e.target.value as PlatformPostType)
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

              {/* 2. Platform-Specific Media Uploader & Per-Slide Controls */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-gray-700">
                    {locale === 'nl' ? 'Media voor' : 'Media for'}{' '}
                    {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}
                    {isImageList && current.media.length > 0 && (
                      <span className="ml-1.5 text-[#D94E00] tabular-nums">
                        ({current.media.length} / {MAX_CAROUSEL_SLIDES})
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenMediaForPlatform(activeTab)}
                    className="text-xs font-semibold text-[#D94E00] hover:underline cursor-pointer"
                  >
                    {t.mediaFromLib}
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple={allowMultiple}
                  accept={acceptAttr}
                  className="hidden"
                  onChange={(e) => void handleFileChosen(e.target.files)}
                />

                {current.media.length === 0 ? (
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
                    className={`w-full border border-dashed rounded-lg p-5 flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition-colors disabled:opacity-60 ${
                      isDragging
                        ? 'border-[#D94E00] bg-[#FFF3EC]'
                        : 'border-gray-300 bg-[#F5F5F4] hover:bg-gray-100'
                    }`}
                  >
                    <Upload className="h-5 w-5 text-gray-500" />
                    <span className="text-sm text-gray-700 font-medium">{uploadPromptText}</span>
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
                    className={`rounded-lg border p-3 transition-colors space-y-3 ${
                      isDragging ? 'border-[#D94E00] bg-[#FFF3EC]' : 'border-gray-200 bg-[#F5F5F4]'
                    }`}
                  >
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                      {current.media.map((item, idx) => (
                        <div
                          key={item.id}
                          onClick={() =>
                            setSelectedSlideByPlat((prev) => ({ ...prev, [activeTab]: idx }))
                          }
                          className={`group relative rounded-lg border bg-white overflow-hidden cursor-pointer ${
                            activeSlideIndex === idx
                              ? 'border-[#D94E00] ring-1 ring-[#D94E00]'
                              : 'border-gray-200'
                          }`}
                        >
                          <div className="h-24 bg-[#0E0F12] flex items-center justify-center overflow-hidden">
                            {item.mediaType === 'image' && item.previewUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.previewUrl}
                                alt={item.altText || item.filename}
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
                              removeSlide(activeTab, item.id);
                            }}
                            aria-label="Remove media"
                            className="absolute top-1.5 right-1.5 h-6 w-6 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-red-600 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>

                          <div className="px-2 py-1.5 flex items-center justify-between gap-1 text-[11px] text-gray-600">
                            <span className="truncate font-medium">{item.filename}</span>
                            {current.media.length > 1 && (
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveSlide(activeTab, idx, -1);
                                  }}
                                  aria-label="Move slide left"
                                  className="p-0.5 rounded hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowLeft className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === current.media.length - 1}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveSlide(activeTab, idx, 1);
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
                              ? 'Slide toevoegen'
                              : 'Add slide'}
                          </span>
                          <span className="text-[11px] text-gray-500 tabular-nums">
                            {current.media.length} / {MAX_CAROUSEL_SLIDES}
                          </span>
                        </button>
                      )}
                    </div>

                    {/* Per-Slide Alt Text Input (for image slides, e.g. 10 distinct Alt Texts on IG Carousel) */}
                    {currentSlide && currentSlide.mediaType === 'image' && (
                      <div className="pt-2 border-t border-gray-200">
                        <label
                          htmlFor={`slide-alt-${activeTab}`}
                          className="block text-xs font-semibold text-gray-700 mb-1"
                        >
                          {locale === 'nl'
                            ? `Alt-tekst voor slide ${activeSlideIndex + 1} (${currentSlide.filename})`
                            : `Alt text for slide ${activeSlideIndex + 1} (${currentSlide.filename})`}
                        </label>
                        <input
                          id={`slide-alt-${activeTab}`}
                          type="text"
                          value={currentSlide.altText}
                          onChange={(e) =>
                            updateSlideAltText(activeTab, activeSlideIndex, e.target.value)
                          }
                          placeholder={
                            locale === 'nl'
                              ? 'Beschrijf wat er op deze foto te zien is...'
                              : 'Describe what is visible on this slide...'
                          }
                          className="w-full min-h-[38px] px-3 rounded-lg border border-gray-300 bg-white text-xs"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 3. Adaptive Format-Specific Fields */}
              {isDocument && (
                <div>
                  <label
                    htmlFor="li-doc-title"
                    className="block text-xs font-semibold text-gray-700 mb-1.5"
                  >
                    {locale === 'nl' ? 'Documenttitel op LinkedIn' : 'LinkedIn Document Title'}
                  </label>
                  <input
                    id="li-doc-title"
                    type="text"
                    value={current.documentTitle}
                    onChange={(e) => updateComposer('linkedin', { documentTitle: e.target.value })}
                    placeholder="Bv. Still RX20-16 Technische Fiche"
                    className="w-full min-h-[42px] px-3 rounded-lg border border-gray-300 text-sm"
                  />
                </div>
              )}

              {/* Caption & Hashtags (hidden for Instagram Story which is media-only) */}
              {!isStory ? (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor={`caption-${activeTab}`}
                        className="text-xs font-semibold text-gray-700"
                      >
                        {activeTab === 'instagram' && current.postType === 'carousel'
                          ? locale === 'nl'
                            ? 'Carrousel beschrijving (gedeeld voor alle slides)'
                            : 'Carousel caption (shared across slides)'
                          : t.captionLabel}
                      </label>
                      <button
                        type="button"
                        onClick={handleSyncCaptionToEnabled}
                        className="text-xs font-semibold text-[#D94E00] hover:underline cursor-pointer"
                      >
                        {t.syncAll}
                      </button>
                    </div>
                    <textarea
                      id={`caption-${activeTab}`}
                      rows={5}
                      value={current.caption}
                      onChange={(e) => updateComposer(activeTab, { caption: e.target.value })}
                      className="w-full p-3 rounded-lg border border-gray-300 bg-white text-sm text-[#14161F] leading-relaxed"
                    />
                    <div className="text-right text-xs text-gray-500 mt-1 tabular-nums">
                      {current.caption.length} / {CHAR_LIMITS[activeTab]}
                    </div>
                  </div>

                  {activeTab === 'instagram' ? (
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
                        value={current.extra}
                        onChange={(e) => updateComposer('instagram', { extra: e.target.value })}
                        className="w-full min-h-[42px] px-3 rounded-lg border border-gray-300 text-sm"
                      />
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
                        value={current.extra}
                        onChange={(e) => updateComposer(activeTab, { extra: e.target.value })}
                        className="w-full min-h-[42px] px-3 rounded-lg border border-gray-300 text-sm"
                      />
                    </div>
                  )}
                </>
              ) : (
                <div className="p-3 rounded-lg bg-[#F5F5F4] border border-gray-200 text-xs text-gray-600">
                  {locale === 'nl'
                    ? 'Instagram Stories gebruiken enkel foto of video (geen feed-tekst of hashtags).'
                    : 'Instagram Stories publish media only (no feed caption or hashtags needed).'}
                </div>
              )}

              {validationWarning && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  {validationWarning}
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

        {/* Right Column: Live Per-Platform Preview */}
        <aside className="lg:sticky lg:top-6 bg-white border border-gray-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[#14161F]">
              {t.previewTitle} {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}
            </h2>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#F5F5F4] border border-gray-200 text-gray-700">
              {currentTypeLabel}
              {current.media.length > 1 ? ` · ${current.media.length} slides` : ''}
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

            {currentSlide && (
              <div
                className={`relative bg-[#0E0F12] text-white flex items-center justify-center overflow-hidden ${
                  isVerticalPreview ? 'aspect-[9/12] max-h-[340px] w-full' : 'aspect-[4/3] w-full'
                }`}
              >
                {currentSlide.mediaType === 'image' && currentSlide.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={currentSlide.previewUrl}
                    alt={currentSlide.altText || currentSlide.filename}
                    className="h-full w-full object-cover"
                  />
                ) : currentSlide.mediaType === 'video' && currentSlide.previewUrl ? (
                  <video
                    src={currentSlide.previewUrl}
                    controls
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="p-6 text-center">
                    <FileText className="h-8 w-8 text-[#D94E00] mx-auto mb-2" />
                    <div className="text-sm font-semibold">
                      {current.documentTitle || currentSlide.filename}
                    </div>
                  </div>
                )}

                {current.media.length > 1 && (
                  <>
                    <span className="absolute top-2.5 right-2.5 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-black/70 text-white tabular-nums">
                      {activeSlideIndex + 1} / {current.media.length}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedSlideByPlat((prev) => ({
                          ...prev,
                          [activeTab]: Math.max(0, activeSlideIndex - 1),
                        }))
                      }
                      disabled={activeSlideIndex === 0}
                      aria-label="Previous slide"
                      className="absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedSlideByPlat((prev) => ({
                          ...prev,
                          [activeTab]: Math.min(current.media.length - 1, activeSlideIndex + 1),
                        }))
                      }
                      disabled={activeSlideIndex === current.media.length - 1}
                      aria-label="Next slide"
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <div className="absolute bottom-2.5 left-0 right-0 flex justify-center gap-1.5">
                      {current.media.map((m, idx) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setSelectedSlideByPlat((prev) => ({ ...prev, [activeTab]: idx }))
                          }
                          aria-label={`Slide ${idx + 1}`}
                          className={`h-2 w-2 rounded-full cursor-pointer ${
                            idx === activeSlideIndex ? 'bg-[#D94E00]' : 'bg-white/60'
                          }`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {!isStory && (
              <>
                <div className="p-3.5 text-sm text-[#14161F] whitespace-pre-wrap break-words">
                  {current.caption || (
                    <span className="text-gray-400">{t.previewEmpty}</span>
                  )}
                </div>

                {activeTab === 'instagram' && current.extra.trim() && (
                  <div className="px-3.5 pb-3 text-xs font-medium text-indigo-700">
                    {current.extra}
                  </div>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
