'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlignLeft,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Film,
  Hash,
  Image as ImageIcon,
  Link2,
  Loader2,
  Plus,
  RotateCcw,
  Send,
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
import {
  type ComposerScope,
  getIncompatibleMediaMessage,
  getMediaRule,
  isMediaKindAllowed,
  type MediaKind,
  type MediaPickerContext,
  sanitizeMediaForRule,
} from '@/lib/media-rules';
import { type ActiveUploadState, FileUploadProgressCard } from './FileUploadProgressCard';
import { GlassDatePicker } from './GlassDatePicker';
import { GoossensCheckbox } from './GoossensCheckbox';
import { PlatformIcon } from './PlatformIcon';

export interface PlatformSlide extends LocalMediaItem {
  altText: string;
}

export type { ComposerScope, MediaPickerContext };

interface SharedComposerState {
  media: PlatformSlide[];
  caption: string;
  documentTitle: string;
}

interface PlatformOverrideState {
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
  pendingMediaAttachment?: { scope: ComposerScope; items: LocalMediaItem[] } | null;
  onConsumePendingMedia?: () => void;
  onUploadSingleFile: (
    file: File,
    onProgress?: (pct: number) => void
  ) => Promise<LocalMediaItem | null>;
  onOpenMediaForScope: (ctx: MediaPickerContext) => void;
  onComposerContextChange?: (ctx: MediaPickerContext) => void;
  onSavePost: (post: LocalScheduledPost, mode: 'draft' | 'schedule' | 'now') => Promise<boolean>;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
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

const DEFAULT_EXTRA: Record<Platform, string> = {
  linkedin: 'https://www.goossensheftrucks.be/aanbod/',
  facebook: 'Lochristi · 09 356 39 69',
  instagram: '#goossensheftrucks #heftruck #still #ep #lochristi',
};

const CHAR_LIMITS: Record<Platform, number> = {
  linkedin: 3000,
  facebook: 63206,
  instagram: 2200,
};

function inferPostTypeFromMedia(plat: Platform, media: PlatformSlide[]): PlatformPostType {
  if (media.length === 0) {
    return plat === 'linkedin' ? ('standard' as LinkedInPostType) : ('post' as FacebookPostType | InstagramPostType);
  }
  if (media[0].mediaType === 'video') {
    return plat === 'linkedin' ? 'video' : 'reel';
  }
  if (media[0].mediaType === 'document') {
    return plat === 'linkedin' ? 'document' : 'post';
  }
  if (media.length > 1) {
    if (plat === 'instagram') return 'carousel';
    if (plat === 'facebook') return 'album';
  }
  return plat === 'linkedin' ? 'standard' : 'post';
}

export function ComposerView({
  locale,
  initialDraft,
  onClearDraft,
  pendingMediaAttachment,
  onConsumePendingMedia,
  onUploadSingleFile,
  onOpenMediaForScope,
  onComposerContextChange,
  onSavePost,
  onToast,
}: ComposerViewProps) {
  const t = COPY[locale].compose;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 1. Standalone platform selection (never combined with tab buttons)
  const [enabled, setEnabled] = useState<Record<Platform, boolean>>({
    linkedin: true,
    facebook: true,
    instagram: true,
  });

  // 2. Active composer tab ('shared' default, or a ticked platform)
  const [activeScope, setActiveScope] = useState<ComposerScope>('shared');
  const [previewPlatInShared, setPreviewPlatInShared] = useState<Platform>('linkedin');

  // 3. Shared master state + optional per-platform overrides
  const [shared, setShared] = useState<SharedComposerState>({
    media: [],
    caption: '',
    documentTitle: '',
  });
  const [overrides, setOverrides] = useState<Partial<Record<Platform, PlatformOverrideState>>>({});
  const [slideIdxByScope, setSlideIdxByScope] = useState<Record<ComposerScope, number>>({
    shared: 0,
    linkedin: 0,
    facebook: 0,
    instagram: 0,
  });

  const [pubMode, setPubMode] = useState<'schedule' | 'now'>('now');
  const [schedDate, setSchedDate] = useState('');
  const [schedTime, setSchedTime] = useState('09:00');
  const [aiSpec, setAiSpec] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiUsageLabel, setAiUsageLabel] = useState<string | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [activeUpload, setActiveUpload] = useState<ActiveUploadState | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [justDropped, setJustDropped] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const d = new Date(Date.now() + 86400000);
    setSchedDate(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`
    );
  }, []);

  useEffect(() => {
    if (!justDropped) return;
    const id = setTimeout(() => setJustDropped(false), 450);
    return () => clearTimeout(id);
  }, [justDropped]);

  const enabledList = (['linkedin', 'facebook', 'instagram'] as Platform[]).filter(
    (p) => enabled[p]
  );

  // Keep preview channel valid when platforms are toggled
  useEffect(() => {
    if (activeScope !== 'shared' && !enabled[activeScope]) {
      setActiveScope('shared');
    }
    if (!enabled[previewPlatInShared] && enabledList.length > 0) {
      setPreviewPlatInShared(enabledList[0]);
    }
  }, [enabled, activeScope, previewPlatInShared, enabledList]);

  function resolvePlatform(plat: Platform): PlatformOverrideState {
    const ov = overrides[plat];
    if (ov) return ov;
    return {
      postType: inferPostTypeFromMedia(plat, shared.media),
      media: shared.media,
      caption: shared.caption,
      extra: DEFAULT_EXTRA[plat],
      documentTitle: shared.documentTitle,
    };
  }

  // Restore saved draft
  useEffect(() => {
    if (!initialDraft) return;
    const nextEnabled: Record<Platform, boolean> = {
      linkedin: false,
      facebook: false,
      instagram: false,
    };
    const nextOverrides: Partial<Record<Platform, PlatformOverrideState>> = {};

    for (const p of initialDraft.platforms || []) {
      nextEnabled[p.platform] = true;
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

      nextOverrides[p.platform] = {
        postType: p.postType,
        media: slides,
        caption: p.caption || '',
        extra: p.extra ?? DEFAULT_EXTRA[p.platform],
        documentTitle: p.documentTitle || '',
      };
    }

    const firstPlat = initialDraft.platforms?.[0]?.platform;
    setEnabled(nextEnabled);
    if (firstPlat && nextOverrides[firstPlat]) {
      setShared({
        media: nextOverrides[firstPlat]!.media,
        caption: nextOverrides[firstPlat]!.caption,
        documentTitle: nextOverrides[firstPlat]!.documentTitle,
      });
    }
    setOverrides(nextOverrides);
    setActiveScope('shared');
    onClearDraft?.();
  }, [initialDraft, onClearDraft]);

  // Consume media item(s) picked from Media Library under live hierarchy rules
  useEffect(() => {
    if (!pendingMediaAttachment || pendingMediaAttachment.items.length === 0) return;
    const { scope, items } = pendingMediaAttachment;
    const slides: PlatformSlide[] = items.map((item) => ({ ...item, altText: '' }));

    if (scope === 'shared') {
      const rule = getMediaRule('shared', undefined, { linkedinEnabled: enabled.linkedin });
      const first = slides[0];
      if (!isMediaKindAllowed(rule, first.mediaType)) {
        onToast(getIncompatibleMediaMessage(rule, locale), 'error');
        onConsumePendingMedia?.();
        return;
      }
      if (first.mediaType === 'document') {
        setOverrides((prev) => ({
          ...prev,
          linkedin: {
            ...(prev.linkedin || resolvePlatform('linkedin')),
            postType: 'document',
            media: [first],
            documentTitle: first.machineRef,
          },
        }));
        setActiveScope('linkedin');
        onToast(
          locale === 'nl'
            ? 'PDF gekoppeld aan LinkedIn Document.'
            : 'PDF attached to LinkedIn Document.',
          'success'
        );
        onConsumePendingMedia?.();
        return;
      }
      setShared((prev) => ({
        ...prev,
        media: [first],
      }));
      setActiveScope('shared');
      onToast(
        locale === 'nl'
          ? `${first.filename} gekoppeld aan bericht.`
          : `Attached ${first.filename}.`,
        'success'
      );
      onConsumePendingMedia?.();
      return;
    }

    const baseSnapshot = overrides[scope] || resolvePlatform(scope);
    const rule = getMediaRule(scope, baseSnapshot.postType, {
      linkedinEnabled: enabled.linkedin,
    });
    const scopeTitle = scope.charAt(0).toUpperCase() + scope.slice(1);
    const compatible = slides.filter((s) => isMediaKindAllowed(rule, s.mediaType));

    if (compatible.length === 0) {
      onToast(getIncompatibleMediaMessage(rule, locale), 'error');
      setActiveScope(scope);
      onConsumePendingMedia?.();
      return;
    }

    if (rule.allowMultiple) {
      const merged = sanitizeMediaForRule([...baseSnapshot.media, ...compatible], rule);
      const addedCount = Math.max(0, merged.length - sanitizeMediaForRule(baseSnapshot.media, rule).length);
      setOverrides((prev) => {
        const cur = prev[scope] || resolvePlatform(scope);
        const curRule = getMediaRule(scope, cur.postType, {
          linkedinEnabled: enabled.linkedin,
        });
        return {
          ...prev,
          [scope]: {
            ...cur,
            media: sanitizeMediaForRule([...cur.media, ...compatible], curRule),
          },
        };
      });
      onToast(
        locale === 'nl'
          ? `${addedCount} slide${addedCount === 1 ? '' : 's'} toegevoegd aan ${scopeTitle} (${merged.length}/${rule.maxItems}).`
          : `Added ${addedCount} slide${addedCount === 1 ? '' : 's'} to ${scopeTitle} (${merged.length}/${rule.maxItems}).`,
        'success'
      );
    } else {
      const single = compatible[0];
      setOverrides((prev) => {
        const cur = prev[scope] || resolvePlatform(scope);
        return {
          ...prev,
          [scope]: {
            ...cur,
            media: [single],
            documentTitle:
              single.mediaType === 'document' && !cur.documentTitle
                ? single.machineRef
                : cur.documentTitle,
          },
        };
      });
      onToast(
        locale === 'nl'
          ? `${single.filename} gekoppeld aan ${scopeTitle}.`
          : `Attached ${single.filename} to ${scopeTitle}.`,
        'success'
      );
    }

    setActiveScope(scope);
    onConsumePendingMedia?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingMediaAttachment, onConsumePendingMedia]);

  function updateOverride(plat: Platform, updater: (cur: PlatformOverrideState) => PlatformOverrideState) {
    setOverrides((prev) => {
      const current = prev[plat] || resolvePlatform(plat);
      return {
        ...prev,
        [plat]: updater(current),
      };
    });
  }

  function handleChangePostType(plat: Platform, nextType: PlatformPostType) {
    const nextRule = getMediaRule(plat, nextType);
    updateOverride(plat, (cur) => ({
      ...cur,
      postType: nextType,
      media: sanitizeMediaForRule(cur.media, nextRule),
    }));
    setSlideIdxByScope((prev) => ({ ...prev, [plat]: 0 }));
  }

  async function handleFileChosen(files: FileList | null) {
    if (!files || files.length === 0) return;
    const scope = activeScope;
    const targetState = scope === 'shared' ? null : resolvePlatform(scope);
    const rule = getMediaRule(scope, targetState?.postType, {
      linkedinEnabled: enabled.linkedin,
    });

    if (!rule.allowMultiple && files.length > 1) {
      onToast(
        locale === 'nl'
          ? 'Dit berichttype accepteert maar 1 bestand (gebruik Carrousel/Album voor meerdere slides).'
          : 'Single posts accept 1 file only (use Carousel/Album for multiple slides).',
        'info'
      );
    }

    const chosen = rule.allowMultiple ? Array.from(files) : [files[0]];

    setUploadingMedia(true);
    try {
      const existingMedia = scope === 'shared' ? shared.media : targetState!.media;
      let currentSlides = rule.allowMultiple ? sanitizeMediaForRule(existingMedia, rule) : [];

      for (const file of chosen) {
        const isVideo = file.type.startsWith('video/');
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        const fileKind: MediaKind = isVideo ? 'video' : isPdf ? 'document' : 'image';

        if (!isMediaKindAllowed(rule, fileKind)) {
          onToast(getIncompatibleMediaMessage(rule, locale), 'error');
          continue;
        }

        if (rule.allowMultiple && currentSlides.length >= rule.maxItems) {
          onToast(
            locale === 'nl'
              ? `Maximaal ${rule.maxItems} slides toegestaan.`
              : `Maximum ${rule.maxItems} slides allowed.`,
            'error'
          );
          break;
        }

        const sizeLabel = `${(file.size / (1024 * 1024)).toFixed(1)} MB`;

        setActiveUpload({
          filename: file.name,
          sizeLabel,
          progress: 6,
          status: 'uploading',
          fileKind,
        });

        const uploaded = await onUploadSingleFile(file, (pct) => {
          setActiveUpload((prev) => (prev ? { ...prev, progress: pct } : prev));
        });

        if (!uploaded) {
          setActiveUpload({
            filename: file.name,
            sizeLabel,
            progress: 100,
            status: 'error',
            fileKind,
          });
          await new Promise((r) => setTimeout(r, 850));
          continue;
        }

        setActiveUpload({
          filename: file.name,
          sizeLabel,
          progress: 100,
          status: 'done',
          fileKind,
        });
        await new Promise((r) => setTimeout(r, 650));

        const slide: PlatformSlide = { ...uploaded, altText: '' };

        if (scope === 'shared' && uploaded.mediaType === 'document') {
          setEnabled((prev) => ({ ...prev, linkedin: true }));
          updateOverride('linkedin', (cur) => ({
            ...cur,
            postType: 'document',
            media: [slide],
            documentTitle: cur.documentTitle || uploaded.machineRef,
          }));
          setActiveScope('linkedin');
          setSlideIdxByScope((prev) => ({ ...prev, linkedin: 0 }));
          onToast(
            locale === 'nl'
              ? 'PDF geüpload en ingesteld als LinkedIn Document (PDF).'
              : 'PDF uploaded and opened in LinkedIn Document (PDF).',
            'success'
          );
          return;
        }

        if (rule.allowMultiple) {
          currentSlides = sanitizeMediaForRule([...currentSlides, slide], rule);
        } else if (scope === 'shared') {
          setShared((prev) => ({ ...prev, media: [slide] }));
          setSlideIdxByScope((prev) => ({ ...prev, shared: 0 }));
          return;
        } else {
          updateOverride(scope, (cur) => ({ ...cur, media: [slide] }));
          setSlideIdxByScope((prev) => ({ ...prev, [scope]: 0 }));
          return;
        }
      }

      if (rule.allowMultiple && currentSlides.length > 0 && scope !== 'shared') {
        updateOverride(scope, (cur) => ({ ...cur, media: currentSlides }));
        setSlideIdxByScope((prev) => ({
          ...prev,
          [scope]: Math.max(0, currentSlides.length - 1),
        }));
      }
    } finally {
      setUploadingMedia(false);
      setActiveUpload(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function removeSlide(scope: ComposerScope, id: string) {
    if (scope === 'shared') {
      const next = shared.media.filter((m) => m.id !== id);
      setShared((prev) => ({ ...prev, media: next }));
      setSlideIdxByScope((prev) => ({
        ...prev,
        shared: Math.min(prev.shared, Math.max(0, next.length - 1)),
      }));
    } else {
      updateOverride(scope, (cur) => {
        const next = cur.media.filter((m) => m.id !== id);
        setSlideIdxByScope((p) => ({
          ...p,
          [scope]: Math.min(p[scope], Math.max(0, next.length - 1)),
        }));
        return { ...cur, media: next };
      });
    }
  }

  function moveSlide(scope: ComposerScope, index: number, direction: -1 | 1) {
    const currentList = scope === 'shared' ? shared.media : resolvePlatform(scope).media;
    const target = index + direction;
    if (target < 0 || target >= currentList.length) return;
    const next = [...currentList];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);

    if (scope === 'shared') {
      setShared((prev) => ({ ...prev, media: next }));
    } else {
      updateOverride(scope, (cur) => ({ ...cur, media: next }));
    }
    setSlideIdxByScope((prev) => ({ ...prev, [scope]: target }));
  }

  function updateSlideAltText(scope: ComposerScope, slideIndex: number, altText: string) {
    if (scope === 'shared') {
      setShared((prev) => ({
        ...prev,
        media: prev.media.map((s, idx) => (idx === slideIndex ? { ...s, altText } : s)),
      }));
    } else {
      updateOverride(scope, (cur) => ({
        ...cur,
        media: cur.media.map((s, idx) => (idx === slideIndex ? { ...s, altText } : s)),
      }));
    }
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

      if (activeScope === 'shared') {
        setShared((prev) => ({ ...prev, caption: data.captions!.linkedin }));
        setOverrides((prev) => {
          const next = { ...prev };
          (['linkedin', 'facebook', 'instagram'] as Platform[]).forEach((p) => {
            if (enabled[p]) {
              const base = next[p] || resolvePlatform(p);
              next[p] = { ...base, caption: data.captions![p] };
            }
          });
          return next;
        });
      } else {
        updateOverride(activeScope, (cur) => ({
          ...cur,
          caption: data.captions![activeScope],
        }));
      }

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

  function validatePlatform(plat: Platform, c: PlatformOverrideState): string | null {
    const rule = getMediaRule(plat, c.postType);

    if (c.media.some((m) => !isMediaKindAllowed(rule, m.mediaType))) {
      return getIncompatibleMediaMessage(rule, locale);
    }

    if (c.media.length > rule.maxItems) {
      return locale === 'nl'
        ? `Maximaal ${rule.maxItems} mediabestand${rule.maxItems === 1 ? '' : 'en'} toegestaan voor dit berichttype.`
        : `Maximum ${rule.maxItems} media item${rule.maxItems === 1 ? '' : 's'} allowed for this post type.`;
    }

    if (plat === 'instagram') {
      if (c.media.length === 0) return t.igWarn;
      if (c.postType === 'carousel' && c.media.length < rule.minItems) {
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
      if (c.postType === 'album' && c.media.length < rule.minItems) {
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

  function getMediaTypeForSlides(media: PlatformSlide[]): 'none' | 'image' | 'carousel' | 'video' | 'document' {
    if (media.length === 0) return 'none';
    if (media[0].mediaType === 'video') return 'video';
    if (media[0].mediaType === 'document') return 'document';
    if (media.length > 1) return 'carousel';
    return 'image';
  }

  async function handleSubmit(mode: 'draft' | 'schedule' | 'now') {
    if (enabledList.length === 0) {
      onToast(locale === 'nl' ? 'Selecteer minstens 1 kanaal.' : 'Select at least 1 channel.');
      return;
    }

    const resolvedTargets = enabledList.map((plat) => ({
      plat,
      state: resolvePlatform(plat),
    }));

    if (mode !== 'draft') {
      for (const { plat, state } of resolvedTargets) {
        const err = validatePlatform(plat, state);
        if (err) {
          setActiveScope(plat);
          onToast(err);
          return;
        }
      }
    }

    const resolvedSchedDate =
      schedDate ||
      (() => {
        const d = new Date(Date.now() + 86400000);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`;
      })();

    const scheduledAt =
      mode === 'schedule'
        ? new Date(`${resolvedSchedDate}T${schedTime}:00`).toISOString()
        : mode === 'now'
        ? new Date().toISOString()
        : null;

    const allUrls = Array.from(
      new Set(
        resolvedTargets.flatMap((t) =>
          t.state.media.map((m) => m.publicUrl).filter((u): u is string => Boolean(u))
        )
      )
    );

    const mediaSummary =
      shared.media.length > 0 && Object.keys(overrides).length === 0
        ? shared.media.length > 1
          ? `${shared.media.length} slides`
          : shared.media[0].filename
        : resolvedTargets
            .map(({ plat, state }) =>
              state.media.length === 0
                ? `${plat}: tekst`
                : state.media.length > 1
                ? `${plat}: ${state.media.length} slides`
                : `${plat}: ${state.media[0].filename}`
            )
            .join(' · ');

    const newPost: LocalScheduledPost = {
      id: `post_${Date.now()}`,
      title:
        shared.media[0]?.machineRef ||
        resolvedTargets[0].state.media[0]?.machineRef ||
        shared.caption.slice(0, 48) ||
        resolvedTargets[0].state.caption.slice(0, 48) ||
        'Goossens bericht',
      scheduledAt,
      status: mode === 'draft' ? 'draft' : mode === 'now' ? 'published' : 'scheduled',
      mediaLabel: mediaSummary || (locale === 'nl' ? 'Alleen tekst' : 'Text only'),
      mediaUrls: allUrls,
      createdAt: new Date().toISOString(),
      platforms: resolvedTargets.map(({ plat, state }) => ({
        platform: plat,
        postType: state.postType,
        caption: state.caption,
        extra: state.extra,
        altText: state.media[0]?.altText || '',
        mediaType: getMediaTypeForSlides(state.media),
        mediaUrls: state.media.map((s) => s.publicUrl).filter((u): u is string => Boolean(u)),
        slides: state.media
          .filter((s) => Boolean(s.publicUrl))
          .map((s) => ({
            url: s.publicUrl!,
            filename: s.filename,
            altText: s.altText,
          })),
        documentTitle: state.documentTitle,
      })),
    };

    setSubmitting(true);
    try {
      const ok = await onSavePost(newPost, mode);
      if (ok && mode !== 'draft') {
        setShared({ media: [], caption: '', documentTitle: '' });
        setOverrides({});
        setActiveScope('shared');
        setSlideIdxByScope({ shared: 0, linkedin: 0, facebook: 0, instagram: 0 });
      }
    } finally {
      setSubmitting(false);
    }
  }

  // Active editor view helpers
  const isSharedScope = activeScope === 'shared';
  const activePlatformState = !isSharedScope ? resolvePlatform(activeScope) : null;
  const activeMedia = isSharedScope ? shared.media : activePlatformState!.media;
  const activeSlideIndex = Math.min(
    slideIdxByScope[activeScope] || 0,
    Math.max(0, activeMedia.length - 1)
  );
  const currentSlide = activeMedia[activeSlideIndex] || null;
  const activeRule = getMediaRule(activeScope, activePlatformState?.postType, {
    linkedinEnabled: enabled.linkedin,
  });
  const allowMultiple = activeRule.allowMultiple;
  const acceptAttr = activeRule.acceptAttr;
  const existingIdsKey = activeMedia.map((m) => m.id).join(',');
  const currentPickerContext: MediaPickerContext = {
    scope: activeScope,
    postType: activePlatformState?.postType,
    rule: activeRule,
    existingIds: activeMedia.map((m) => m.id),
  };

  useEffect(() => {
    onComposerContextChange?.({
      scope: activeScope,
      postType: activePlatformState?.postType,
      rule: getMediaRule(activeScope, activePlatformState?.postType, {
        linkedinEnabled: enabled.linkedin,
      }),
      existingIds: existingIdsKey ? existingIdsKey.split(',') : [],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeScope, activePlatformState?.postType, enabled.linkedin, existingIdsKey]);

  const canAddMoreSlides =
    allowMultiple &&
    activeMedia.length > 0 &&
    activeMedia.every((m) => isMediaKindAllowed(activeRule, m.mediaType)) &&
    activeMedia.length < activeRule.maxItems;

  const showDocumentTitle =
    (isSharedScope && shared.media[0]?.mediaType === 'document') ||
    (activeScope === 'linkedin' && activePlatformState?.postType === 'document');

  const isStory = activeScope === 'instagram' && activePlatformState?.postType === 'story';
  const isVideoType =
    !isSharedScope &&
    (activePlatformState?.postType === 'video' || activePlatformState?.postType === 'reel');

  const activeWarning =
    !isSharedScope && activePlatformState
      ? validatePlatform(activeScope, activePlatformState)
      : null;

  // Live Preview resolution
  const previewPlatform: Platform =
    activeScope === 'shared'
      ? enabled[previewPlatInShared]
        ? previewPlatInShared
        : enabledList[0] || 'linkedin'
      : activeScope;
  const previewState = resolvePlatform(previewPlatform);
  const previewSlideIdx = Math.min(
    slideIdxByScope[activeScope === 'shared' ? 'shared' : previewPlatform] || 0,
    Math.max(0, previewState.media.length - 1)
  );
  const previewSlide = previewState.media[previewSlideIdx] || null;
  const previewIsVertical =
    previewSlide?.mediaType === 'video' ||
    previewState.postType === 'reel' ||
    previewState.postType === 'story';
  const previewTypeLabel =
    POST_TYPE_OPTIONS[previewPlatform].find((o) => o.value === previewState.postType)?.[locale] || '';

  const uploadFormatChips = (() => {
    if (isSharedScope) {
      return enabled.linkedin
        ? ['JPG · PNG', 'MP4 · MOV', 'PDF (LinkedIn)']
        : ['JPG · PNG', 'MP4 · MOV', locale === 'nl' ? '1 bestand' : '1 file'];
    }
    if (activeScope === 'linkedin' && activePlatformState?.postType === 'document') {
      return ['PDF'];
    }
    if (isVideoType) {
      return ['MP4 · MOV', 'Max 50 MB'];
    }
    if (
      (activeScope === 'instagram' && activePlatformState?.postType === 'carousel') ||
      (activeScope === 'facebook' && activePlatformState?.postType === 'album')
    ) {
      return ['JPG · PNG', locale === 'nl' ? 'Max 10 slides' : 'Max 10 slides'];
    }
    return activeScope === 'linkedin' ? ['JPG · PNG', 'MP4', 'PDF'] : ['JPG · PNG', 'MP4'];
  })();

  const uploadingLabel = locale === 'nl' ? 'Uploaden...' : 'Uploading...';

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">{t.title}</h1>
          <p className="text-sm text-[#52637A] mt-0.5">{t.subtitle}</p>
        </div>
        <span className="text-xs font-medium text-[#52637A] bg-white/85 backdrop-blur-md border border-[#D5E2EC] rounded-full px-3 py-1 inline-flex items-center gap-1.5 shadow-2xs">
          <span className="h-1.5 w-1.5 rounded-full bg-[#0ABAB5]" />
          <span>{t.tz}</span>
        </span>
      </div>

      {/* 1. Standalone Channel Selector (ONLY place showing platform logos on Compose) */}
      <div className="card-calm rounded-2xl p-3.5 sm:p-4 mb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#52637A] uppercase tracking-wider">
            {locale === 'nl' ? 'Kanalen' : 'Channels'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {(['linkedin', 'facebook', 'instagram'] as Platform[]).map((plat) => {
              const label = plat.charAt(0).toUpperCase() + plat.slice(1);
              const isOn = enabled[plat];
              return (
                <label
                  key={plat}
                  className={`group min-h-[40px] px-3.5 rounded-xl border flex items-center gap-2.5 text-sm font-semibold cursor-pointer transition-all active:scale-[0.98] ${
                    isOn
                      ? 'border-[#0ABAB5]/55 bg-[#E6F7F7]/85 text-[#0F172A] shadow-xs'
                      : 'border-[#D5E2EC] bg-white/85 text-[#52637A] hover:border-[#94A3B8] hover:text-[#0F172A]'
                  }`}
                >
                  <GoossensCheckbox
                    checked={isOn}
                    ariaLabel={label}
                    onChange={(checked) =>
                      setEnabled((prev) => ({ ...prev, [plat]: checked }))
                    }
                  />
                  <PlatformIcon platform={plat} size={17} />
                  <span>{label}</span>
                </label>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.95fr)] gap-6 items-start">
        {/* Left Column */}
        <div className="flex flex-col gap-5">
          {/* Collapsible AI Helper */}
          <details className="card-calm rounded-2xl px-4 py-3">
            <summary className="flex items-center justify-between cursor-pointer list-none text-sm font-semibold text-[#0F172A]">
              <span className="inline-flex items-center gap-2">
                <span className="h-7 w-7 rounded-lg bg-[#E6F7F7] border border-[#99E2DF] text-[#0891B2] inline-flex items-center justify-center">
                  <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
                </span>
                <span>{t.aiSummary}</span>
              </span>
              <span className="text-[11px] font-semibold text-[#52637A] bg-[#E8F1F6] px-2.5 py-0.5 rounded-full tabular-nums">
                {aiUsageLabel ? `${aiUsageLabel}` : t.aiQuota}
              </span>
            </summary>
            <div className="mt-3 flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={aiSpec}
                onChange={(e) => setAiSpec(e.target.value)}
                placeholder={t.aiPlaceholder}
                className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#D5E2EC] bg-white text-sm text-[#0F172A]"
              />
              <button
                type="button"
                disabled={generatingAi}
                onClick={() => void handleGenerateAiDraft()}
                className="min-h-[42px] px-4 rounded-xl border border-[#D5E2EC] bg-[#E8F1F6] hover:bg-[#DCEAF2] text-sm font-semibold text-[#0F172A] cursor-pointer whitespace-nowrap disabled:opacity-60 transition-colors"
              >
                {generatingAi ? (locale === 'nl' ? 'Bezig...' : 'Generating...') : t.aiGenerate}
              </button>
            </div>
          </details>

          {/* 2. Hybrid Composer Card: Shared Default + Text-Only Per-Platform Adaptive Tabs */}
          <div className="card-calm-static rounded-2xl overflow-hidden">
            {/* Pure Segmented Text Tabs (zero repeated logos) */}
            <div
              className="flex flex-wrap items-center gap-1.5 p-2 bg-[#E8F1F6]/80 border-b border-[#D5E2EC]"
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                aria-selected={isSharedScope}
                onClick={() => setActiveScope('shared')}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition-all active:scale-[0.98] ${
                  isSharedScope
                    ? 'bg-white text-[#0F172A] shadow-xs ring-1 ring-[#0ABAB5]/25'
                    : 'text-[#52637A] hover:bg-white/60 hover:text-[#0F172A]'
                }`}
              >
                {locale === 'nl' ? 'Algemeen (Alle)' : 'Shared (All)'}
              </button>

              {enabledList.map((plat) => {
                const label = plat.charAt(0).toUpperCase() + plat.slice(1);
                const isActive = activeScope === plat;
                const isCustom = Boolean(overrides[plat]);
                return (
                  <button
                    key={plat}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveScope(plat)}
                    title={isCustom ? (locale === 'nl' ? 'Aangepast' : 'Custom') : undefined}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98] ${
                      isActive
                        ? 'bg-white text-[#0F172A] shadow-xs ring-1 ring-[#0ABAB5]/25'
                        : 'text-[#52637A] hover:bg-white/60 hover:text-[#0F172A]'
                    }`}
                  >
                    <span>{label}</span>
                    {isCustom && (
                      <span
                        aria-label={locale === 'nl' ? 'Aangepast' : 'Custom'}
                        className="h-1.5 w-1.5 rounded-full bg-[#0ABAB5]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div key={activeScope} className="animate-view-enter p-5 sm:p-6 space-y-5">
              {/* Header for Per-Platform Tab: Post Type + Reset to Shared */}
              {!isSharedScope && activePlatformState && (
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="flex-1 min-w-[220px]">
                    <label
                      htmlFor={`type-${activeScope}`}
                      className="block text-xs font-semibold text-[#52637A] mb-1.5"
                    >
                      {t.postTypeLabel} · {activeScope.charAt(0).toUpperCase() + activeScope.slice(1)}
                    </label>
                    <select
                      id={`type-${activeScope}`}
                      value={activePlatformState.postType}
                      onChange={(e) =>
                        handleChangePostType(activeScope, e.target.value as PlatformPostType)
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D5E2EC] bg-white text-sm font-medium text-[#0F172A]"
                    >
                      {POST_TYPE_OPTIONS[activeScope].map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt[locale]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {overrides[activeScope] && (
                    <button
                      type="button"
                      onClick={() =>
                        setOverrides((prev) => {
                          const next = { ...prev };
                          delete next[activeScope];
                          return next;
                        })
                      }
                      className="min-h-[42px] px-3.5 rounded-xl border border-[#D5E2EC] text-xs font-semibold text-[#52637A] hover:bg-[#E8F1F6] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{locale === 'nl' ? 'Herstel' : 'Reset'}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Shared OR Platform-Specific Media Uploader */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
                    <span className="h-6 w-6 rounded-lg bg-[#E8F1F6] text-[#52637A] inline-flex items-center justify-center">
                      <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </span>
                    <span>
                      {isSharedScope
                        ? t.mediaTitle
                        : `${t.mediaTitle} · ${
                            activeScope.charAt(0).toUpperCase() + activeScope.slice(1)
                          }`}
                    </span>
                    {activeMedia.length > 1 && (
                      <span className="text-[#0891B2] tabular-nums">
                        ({activeMedia.length}/{MAX_CAROUSEL_SLIDES})
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenMediaForScope(currentPickerContext)}
                    className="text-xs font-semibold text-[#0891B2] hover:text-[#0F766E] hover:underline cursor-pointer transition-colors"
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

                {activeMedia.length === 0 ? (
                  activeUpload || uploadingMedia ? (
                    <FileUploadProgressCard
                      upload={
                        activeUpload || {
                          filename: uploadingLabel,
                          sizeLabel: '...',
                          progress: 40,
                          status: 'uploading',
                          fileKind: 'image',
                        }
                      }
                      locale={locale}
                    />
                  ) : (
                    /* Lightweight CSS File-Drop Physics Zone */
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        setJustDropped(true);
                        void handleFileChosen(e.dataTransfer.files);
                      }}
                      className={`group w-full border border-dashed rounded-2xl p-6 flex flex-col items-center justify-center gap-3 text-center cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                        justDropped ? 'animate-drop-bounce' : ''
                      } ${
                        isDragging
                          ? 'scale-[1.01] border-[#0ABAB5] bg-[#E6F7F7]/90 shadow-[0_14px_30px_-14px_rgba(10,186,181,0.38)]'
                          : 'border-[#C4D5E2] bg-[#EFF6FA]/75 hover:bg-[#E8F4FA] hover:border-[#0ABAB5]/65'
                      }`}
                    >
                      {/* 3-Layer Stacked Mini Cards with Hover/Drag Spring Fan */}
                      <span className="relative h-14 w-24 flex items-center justify-center">
                        <span
                          aria-hidden="true"
                          className={`absolute h-10 w-8 rounded-lg bg-white border border-[#D5E2EC] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                            isDragging
                              ? '-translate-x-4 -translate-y-1.5 -rotate-14'
                              : '-translate-x-2 rotate-[-8deg] group-hover:-translate-x-3.5 group-hover:-rotate-12'
                          }`}
                        />
                        <span
                          aria-hidden="true"
                          className={`absolute h-10 w-8 rounded-lg bg-[#E6F7F7] border border-[#99E2DF] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                            isDragging
                              ? 'translate-x-4 -translate-y-1.5 rotate-14'
                              : 'translate-x-2 rotate-[8deg] group-hover:translate-x-3.5 group-hover:rotate-12'
                          }`}
                        />
                        <span
                          className={`relative z-10 w-11 h-11 rounded-2xl border shadow-xs flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                            isDragging
                              ? '-translate-y-1.5 scale-110 bg-[#0ABAB5] border-[#0ABAB5] text-white'
                              : 'bg-white border-[#D5E2EC] text-[#0891B2] group-hover:-translate-y-0.5'
                          }`}
                        >
                          <Upload className="h-5 w-5" strokeWidth={1.6} />
                        </span>
                      </span>

                      <span className="text-sm font-semibold text-[#0F172A]">
                        {isDragging
                          ? locale === 'nl'
                            ? 'Laat los om te uploaden'
                            : 'Drop to upload'
                          : t.mediaDrop}
                      </span>
                      <span className="flex flex-wrap items-center justify-center gap-1.5">
                        {uploadFormatChips.map((chip) => (
                          <span
                            key={chip}
                            className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/90 border border-[#D5E2EC] text-[#52637A]"
                          >
                            {chip}
                          </span>
                        ))}
                      </span>
                    </button>
                  )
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
                      setJustDropped(true);
                      void handleFileChosen(e.dataTransfer.files);
                    }}
                    className={`rounded-2xl border p-3.5 transition-all duration-200 space-y-3 ${
                      justDropped ? 'animate-drop-bounce' : ''
                    } ${
                      isDragging
                        ? 'border-[#0ABAB5] bg-[#E6F7F7]/90 ring-2 ring-[#0ABAB5]/25'
                        : 'border-[#D5E2EC] bg-[#EFF6FA]/75'
                    }`}
                  >
                    {/* Inline Upload Progress Card when replacing or adding slides */}
                    {(activeUpload || uploadingMedia) && (
                      <FileUploadProgressCard
                        compact
                        upload={
                          activeUpload || {
                            filename: uploadingLabel,
                            sizeLabel: '...',
                            progress: 40,
                            status: 'uploading',
                            fileKind: 'image',
                          }
                        }
                        locale={locale}
                      />
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                      {activeMedia.map((item, idx) => (
                        <div
                          key={item.id}
                          onClick={() =>
                            setSlideIdxByScope((prev) => ({ ...prev, [activeScope]: idx }))
                          }
                          className={`group relative rounded-xl border bg-white overflow-hidden cursor-pointer transition-all ${
                            activeSlideIndex === idx
                              ? 'border-[#0ABAB5] ring-1 ring-[#0ABAB5]'
                              : 'border-[#D5E2EC]'
                          }`}
                        >
                          <div className="h-24 bg-[#0E0F12] flex items-center justify-center overflow-hidden">
                            {item.mediaType === 'image' && item.previewUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.previewUrl}
                                alt={item.altText || item.filename}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                            ) : item.mediaType === 'video' ? (
                              <Film className="h-6 w-6 text-[#0ABAB5]" strokeWidth={1.5} />
                            ) : item.mediaType === 'document' ? (
                              <FileText className="h-6 w-6 text-[#0ABAB5]" strokeWidth={1.5} />
                            ) : (
                              <ImageIcon className="h-6 w-6 text-[#0ABAB5]" strokeWidth={1.5} />
                            )}
                          </div>

                          <span className="absolute top-1.5 left-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-black/75 text-white tabular-nums">
                            {idx + 1}
                          </span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeSlide(activeScope, item.id);
                            }}
                            aria-label="Remove media"
                            className="absolute top-1.5 right-1.5 h-6 w-6 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-red-600 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>

                          <div className="px-2 py-1.5 flex items-center justify-between gap-1 text-[11px] text-[#52637A]">
                            <span className="truncate font-medium">{item.filename}</span>
                            {activeMedia.length > 1 && (
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveSlide(activeScope, idx, -1);
                                  }}
                                  aria-label="Move slide left"
                                  className="p-0.5 rounded hover:bg-[#E8F1F6] disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowLeft className="h-3 w-3" strokeWidth={1.5} />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === activeMedia.length - 1}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveSlide(activeScope, idx, 1);
                                  }}
                                  aria-label="Move slide right"
                                  className="p-0.5 rounded hover:bg-[#E8F1F6] disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}

                      {canAddMoreSlides && (
                        <>
                          <button
                            type="button"
                            disabled={uploadingMedia}
                            onClick={() => fileInputRef.current?.click()}
                            className="min-h-[122px] rounded-xl border border-dashed border-[#C4D5E2] bg-white hover:border-[#0ABAB5] hover:bg-[#E6F7F7] flex flex-col items-center justify-center gap-1.5 p-2 text-center cursor-pointer transition-colors disabled:opacity-60"
                          >
                            {uploadingMedia ? (
                              <Loader2
                                className="h-5 w-5 text-[#0891B2] animate-spin"
                                strokeWidth={1.75}
                              />
                            ) : (
                              <Plus className="h-5 w-5 text-[#0891B2]" strokeWidth={1.5} />
                            )}
                            <span className="text-xs font-semibold text-[#0F172A]">
                              {uploadingMedia
                                ? uploadingLabel
                                : locale === 'nl'
                                ? 'Slide'
                                : 'Add slide'}
                            </span>
                            <span className="text-[11px] text-[#52637A] tabular-nums">
                              {activeMedia.length}/{MAX_CAROUSEL_SLIDES}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenMediaForScope(currentPickerContext)}
                            className="min-h-[122px] rounded-xl border border-dashed border-[#C4D5E2] bg-[#F8FBFD] hover:border-[#0ABAB5] hover:bg-[#E6F7F7] flex flex-col items-center justify-center gap-1.5 p-2 text-center cursor-pointer transition-colors"
                          >
                            <ImageIcon className="h-5 w-5 text-[#0891B2]" strokeWidth={1.5} />
                            <span className="text-xs font-semibold text-[#0F172A]">
                              {locale === 'nl' ? 'Uit bibliotheek' : 'From Library'}
                            </span>
                            <span className="text-[11px] text-[#52637A]">
                              {locale === 'nl' ? 'Meerdere kiezen' : 'Pick slides'}
                            </span>
                          </button>
                        </>
                      )}
                    </div>

                    {/* Per-Slide / Per-Photo Alt Text */}
                    {currentSlide && currentSlide.mediaType === 'image' && (
                      <div className="pt-2 border-t border-[#D5E2EC]">
                        <label
                          htmlFor={`slide-alt-${activeScope}`}
                          className="block text-xs font-semibold text-[#52637A] mb-1"
                        >
                          {t.igAlt} · #{activeSlideIndex + 1}
                        </label>
                        <input
                          id={`slide-alt-${activeScope}`}
                          type="text"
                          value={currentSlide.altText}
                          onChange={(e) =>
                            updateSlideAltText(activeScope, activeSlideIndex, e.target.value)
                          }
                          placeholder={
                            locale === 'nl'
                              ? 'Optionele fotobeschrijving...'
                              : 'Optional photo description...'
                          }
                          className="w-full min-h-[38px] px-3 rounded-xl border border-[#D5E2EC] bg-white text-xs text-[#0F172A]"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Document Title (shown when PDF is attached) */}
              {showDocumentTitle && (
                <div>
                  <label
                    htmlFor={`doc-title-${activeScope}`}
                    className="block text-xs font-semibold text-[#52637A] mb-1.5"
                  >
                    {locale === 'nl' ? 'Documenttitel' : 'Document Title'}
                  </label>
                  <input
                    id={`doc-title-${activeScope}`}
                    type="text"
                    value={isSharedScope ? shared.documentTitle : activePlatformState!.documentTitle}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (isSharedScope) {
                        setShared((prev) => ({ ...prev, documentTitle: val }));
                      } else {
                        updateOverride(activeScope, (cur) => ({ ...cur, documentTitle: val }));
                      }
                    }}
                    placeholder="Still RX20-16"
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D5E2EC] bg-white text-sm text-[#0F172A]"
                  />
                </div>
              )}

              {/* Caption & Extra Fields */}
              {!isStory ? (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label
                        htmlFor={`caption-${activeScope}`}
                        className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A]"
                      >
                        <span className="h-6 w-6 rounded-lg bg-[#E8F1F6] text-[#52637A] inline-flex items-center justify-center">
                          <AlignLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </span>
                        <span>{t.captionLabel}</span>
                      </label>
                      <span className="text-[11px] text-[#52637A] tabular-nums">
                        {(isSharedScope ? shared.caption : activePlatformState!.caption).length}
                        {!isSharedScope ? ` / ${CHAR_LIMITS[activeScope]}` : ''}
                      </span>
                    </div>
                    <textarea
                      id={`caption-${activeScope}`}
                      rows={5}
                      value={isSharedScope ? shared.caption : activePlatformState!.caption}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (isSharedScope) {
                          setShared((prev) => ({ ...prev, caption: val }));
                        } else {
                          updateOverride(activeScope, (cur) => ({ ...cur, caption: val }));
                        }
                      }}
                      className="w-full p-3.5 rounded-xl border border-[#D5E2EC] bg-white/95 text-sm text-[#0F172A] leading-relaxed"
                    />
                  </div>

                  {!isSharedScope && activePlatformState && (
                    <div>
                      <label
                        htmlFor={`extra-${activeScope}`}
                        className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] mb-2"
                      >
                        <span className="h-6 w-6 rounded-lg bg-[#E8F1F6] text-[#52637A] inline-flex items-center justify-center">
                          {activeScope === 'instagram' ? (
                            <Hash className="h-3.5 w-3.5" strokeWidth={1.5} />
                          ) : (
                            <Link2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          )}
                        </span>
                        <span>
                          {activeScope === 'instagram'
                            ? t.igTags
                            : activeScope === 'linkedin'
                            ? t.liExtra
                            : t.fbExtra}
                        </span>
                      </label>
                      <input
                        id={`extra-${activeScope}`}
                        type="text"
                        value={activePlatformState.extra}
                        onChange={(e) =>
                          updateOverride(activeScope, (cur) => ({ ...cur, extra: e.target.value }))
                        }
                        className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D5E2EC] bg-white text-sm text-[#0F172A]"
                      />
                    </div>
                  )}
                </>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#E8F1F6] border border-[#D5E2EC] text-xs text-[#52637A]">
                  {locale === 'nl'
                    ? 'Stories gebruiken enkel foto of video.'
                    : 'Stories publish media only.'}
                </div>
              )}

              {activeWarning && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  {activeWarning}
                </div>
              )}
            </div>
          </div>

          {/* 3. Schedule & Submit Bar (Defaults to Publish Now -> Toggle Shifts to Schedule) */}
          <div className="card-calm rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              {/* Sliding Publish Now <-> Schedule Pill Toggle */}
              <div className="relative grid grid-cols-2 bg-[#E8F1F6] border border-[#D5E2EC] rounded-xl p-1 min-w-[238px]">
                <div
                  aria-hidden="true"
                  className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white border border-[#D5E2EC]/80 shadow-xs transition-transform duration-250 ease-[cubic-bezier(0.34,1.28,0.64,1)] ${
                    pubMode === 'schedule' ? 'translate-x-full' : 'translate-x-0'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setPubMode('now')}
                  className={`relative z-10 min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    pubMode === 'now' ? 'text-[#0F172A]' : 'text-[#52637A] hover:text-[#0F172A]'
                  }`}
                >
                  <span
                    className={`h-5 w-5 rounded-full inline-flex items-center justify-center transition-colors ${
                      pubMode === 'now'
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-slate-900/[0.06] text-[#52637A]'
                    }`}
                  >
                    <Send className="h-2.5 w-2.5" strokeWidth={2} />
                  </span>
                  <span>{t.modeNow}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPubMode('schedule')}
                  className={`relative z-10 min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    pubMode === 'schedule'
                      ? 'text-[#0F172A]'
                      : 'text-[#52637A] hover:text-[#0F172A]'
                  }`}
                >
                  <span
                    className={`h-5 w-5 rounded-full inline-flex items-center justify-center transition-colors ${
                      pubMode === 'schedule'
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-slate-900/[0.06] text-[#52637A]'
                    }`}
                  >
                    <CalendarClock className="h-3 w-3" strokeWidth={1.8} />
                  </span>
                  <span>{t.modeSchedule}</span>
                </button>
              </div>

              {pubMode === 'schedule' && (
                <div className="animate-panel-pop flex items-center gap-2">
                  <GlassDatePicker
                    value={schedDate}
                    onChange={setSchedDate}
                    locale={locale}
                    ariaLabel="Date"
                  />
                  <div className="min-h-[40px] px-2.5 rounded-xl border border-[#D5E2EC] bg-white hover:border-[#0ABAB5]/60 inline-flex items-center gap-1.5 transition-colors">
                    <Clock className="h-3.5 w-3.5 text-[#0891B2] shrink-0" strokeWidth={1.6} />
                    <input
                      type="time"
                      value={schedTime}
                      onChange={(e) => setSchedTime(e.target.value)}
                      aria-label="Time"
                      className="bg-transparent text-sm text-[#0F172A] font-medium tabular-nums outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit('draft')}
                className="min-h-[44px] px-4 rounded-xl border border-[#D5E2EC] bg-white hover:bg-[#E8F1F6] text-sm font-semibold text-[#0F172A] cursor-pointer transition-all active:scale-[0.98]"
              >
                {t.saveDraft}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit(pubMode)}
                className="group min-h-[44px] pl-5 pr-3 rounded-xl bg-[#D94E00] hover:bg-[#BF4300] hover:shadow-[0_6px_18px_-6px_rgba(217,78,0,0.5)] text-white text-sm font-semibold shadow-xs inline-flex items-center gap-2.5 cursor-pointer disabled:opacity-60 transition-all active:scale-[0.98]"
              >
                <span>{pubMode === 'now' ? t.submitNow : t.submitSchedule}</span>
                <span className="h-6 w-6 rounded-full bg-white/20 inline-flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                  {pubMode === 'now' ? (
                    <Send className="h-3 w-3" strokeWidth={2} />
                  ) : (
                    <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.85} />
                  )}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Sticky Live Preview (no platform icons in header) */}
        <aside className="lg:sticky lg:top-20 card-calm rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              {locale === 'nl' ? 'Voorbeeld' : 'Preview'}
            </h2>
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#E8F1F6] border border-[#D5E2EC] text-[#52637A]">
              {previewPlatform.charAt(0).toUpperCase() + previewPlatform.slice(1)} ·{' '}
              {previewTypeLabel}
              {previewState.media.length > 1 ? ` · ${previewState.media.length} slides` : ''}
            </span>
          </div>

          {isSharedScope && enabledList.length > 1 && (
            <div className="inline-flex w-full bg-[#E8F1F6] p-1 rounded-xl border border-[#D5E2EC] mb-3.5 gap-1">
              {enabledList.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPreviewPlatInShared(p)}
                  className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                    previewPlatform === p
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#52637A] hover:text-[#0F172A]'
                  }`}
                >
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </button>
              ))}
            </div>
          )}

          <div
            key={previewPlatform}
            className="animate-view-enter border border-[#D5E2EC] rounded-xl overflow-hidden bg-white/95"
          >
            <div className="p-3.5 flex items-center gap-2.5 border-b border-[#D5E2EC]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/goossens-icon.jpg"
                alt="Goossens"
                className="h-9 w-9 rounded-full object-cover ring-1 ring-black/10"
              />
              <div>
                <div className="text-sm font-bold text-[#0F172A]">Goossens Heftrucks BV</div>
                <div className="text-xs text-[#52637A]">{t.previewSub}</div>
              </div>
            </div>

            {previewSlide && (
              <div
                className={`relative bg-[#0E0F12] text-white flex items-center justify-center overflow-hidden ${
                  previewIsVertical ? 'aspect-[9/12] max-h-[340px] w-full' : 'aspect-[4/3] w-full'
                }`}
              >
                {previewSlide.mediaType === 'image' && previewSlide.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewSlide.previewUrl}
                    alt={previewSlide.altText || previewSlide.filename}
                    className="h-full w-full object-cover"
                  />
                ) : previewSlide.mediaType === 'video' && previewSlide.previewUrl ? (
                  <video
                    src={previewSlide.previewUrl}
                    controls
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="p-6 text-center">
                    <FileText className="h-8 w-8 text-[#D94E00] mx-auto mb-2" strokeWidth={1.5} />
                    <div className="text-sm font-semibold">
                      {previewState.documentTitle || previewSlide.filename}
                    </div>
                  </div>
                )}

                {previewState.media.length > 1 && (
                  <>
                    <span className="absolute top-2.5 right-2.5 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-black/70 text-white tabular-nums">
                      {previewSlideIdx + 1} / {previewState.media.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const key = isSharedScope ? 'shared' : previewPlatform;
                        setSlideIdxByScope((prev) => ({
                          ...prev,
                          [key]: Math.max(0, previewSlideIdx - 1),
                        }));
                      }}
                      disabled={previewSlideIdx === 0}
                      aria-label="Previous slide"
                      className="absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const key = isSharedScope ? 'shared' : previewPlatform;
                        setSlideIdxByScope((prev) => ({
                          ...prev,
                          [key]: Math.min(previewState.media.length - 1, previewSlideIdx + 1),
                        }));
                      }}
                      disabled={previewSlideIdx === previewState.media.length - 1}
                      aria-label="Next slide"
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                    <div className="absolute bottom-2.5 left-0 right-0 flex justify-center gap-1.5">
                      {previewState.media.map((m, idx) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            const key = isSharedScope ? 'shared' : previewPlatform;
                            setSlideIdxByScope((prev) => ({ ...prev, [key]: idx }));
                          }}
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

            {!(previewPlatform === 'instagram' && previewState.postType === 'story') && (
              <>
                <div className="p-3.5 text-sm text-[#111318] whitespace-pre-wrap break-words">
                  {previewState.caption || (
                    <span className="text-gray-400">{t.previewEmpty}</span>
                  )}
                </div>

                {previewPlatform === 'instagram' && previewState.extra.trim() && (
                  <div className="px-3.5 pb-3 text-xs font-medium text-indigo-700">
                    {previewState.extra}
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
