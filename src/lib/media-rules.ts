import type { Locale } from './i18n';
import type { Platform, PlatformPostType } from './publishers/types';

export type ComposerScope = 'shared' | Platform;
export type MediaKind = 'image' | 'video' | 'document';

export interface MediaRule {
  allowedKinds: MediaKind[];
  minItems: number;
  maxItems: number;
  allowMultiple: boolean;
  acceptAttr: string;
}

export interface MediaPickerContext {
  scope: ComposerScope;
  postType?: PlatformPostType;
  rule: MediaRule;
  existingIds: string[];
}

export function getMediaRule(
  scope: ComposerScope,
  postType?: PlatformPostType,
  opts?: { linkedinEnabled?: boolean }
): MediaRule {
  if (scope === 'shared') {
    const allowPdf = opts?.linkedinEnabled !== false;
    return {
      allowedKinds: allowPdf ? ['image', 'video', 'document'] : ['image', 'video'],
      minItems: 0,
      maxItems: 1,
      allowMultiple: false,
      acceptAttr: allowPdf
        ? 'image/*,video/mp4,video/quicktime,application/pdf,.pdf'
        : 'image/*,video/mp4,video/quicktime',
    };
  }

  if (scope === 'linkedin') {
    if (postType === 'document') {
      return {
        allowedKinds: ['document'],
        minItems: 1,
        maxItems: 1,
        allowMultiple: false,
        acceptAttr: 'application/pdf,.pdf',
      };
    }
    if (postType === 'video') {
      return {
        allowedKinds: ['video'],
        minItems: 1,
        maxItems: 1,
        allowMultiple: false,
        acceptAttr: 'video/mp4,video/quicktime',
      };
    }
    return {
      allowedKinds: ['image', 'video'],
      minItems: 0,
      maxItems: 1,
      allowMultiple: false,
      acceptAttr: 'image/*,video/mp4,video/quicktime',
    };
  }

  if (scope === 'facebook') {
    if (postType === 'album') {
      return {
        allowedKinds: ['image'],
        minItems: 2,
        maxItems: 10,
        allowMultiple: true,
        acceptAttr: 'image/*',
      };
    }
    if (postType === 'reel') {
      return {
        allowedKinds: ['video'],
        minItems: 1,
        maxItems: 1,
        allowMultiple: false,
        acceptAttr: 'video/mp4,video/quicktime',
      };
    }
    return {
      allowedKinds: ['image', 'video'],
      minItems: 0,
      maxItems: 1,
      allowMultiple: false,
      acceptAttr: 'image/*,video/mp4,video/quicktime',
    };
  }

  // Instagram
  if (postType === 'carousel') {
    return {
      allowedKinds: ['image'],
      minItems: 2,
      maxItems: 10,
      allowMultiple: true,
      acceptAttr: 'image/*',
    };
  }
  if (postType === 'reel') {
    return {
      allowedKinds: ['video'],
      minItems: 1,
      maxItems: 1,
      allowMultiple: false,
      acceptAttr: 'video/mp4,video/quicktime',
    };
  }
  if (postType === 'story') {
    return {
      allowedKinds: ['image', 'video'],
      minItems: 1,
      maxItems: 1,
      allowMultiple: false,
      acceptAttr: 'image/*,video/mp4,video/quicktime',
    };
  }
  return {
    allowedKinds: ['image'],
    minItems: 1,
    maxItems: 1,
    allowMultiple: false,
    acceptAttr: 'image/*',
  };
}

export function isMediaKindAllowed(rule: MediaRule, kind: MediaKind): boolean {
  return rule.allowedKinds.includes(kind);
}

export function sanitizeMediaForRule<T extends { id: string; mediaType: MediaKind }>(
  items: T[],
  rule: MediaRule
): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (!isMediaKindAllowed(rule, item.mediaType)) continue;
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
    if (out.length >= rule.maxItems) break;
  }
  return out;
}

export function getDefaultFolderFilter(rule: MediaRule): 'all' | MediaKind {
  return rule.allowedKinds.length === 1 ? rule.allowedKinds[0] : 'all';
}

export function getMediaRuleSummary(rule: MediaRule, locale: Locale): string {
  const kindsKey = rule.allowedKinds.join(',');
  if (rule.allowMultiple) {
    return locale === 'nl'
      ? `${rule.minItems}–${rule.maxItems} foto’s`
      : `${rule.minItems}–${rule.maxItems} photos`;
  }
  if (kindsKey === 'image') {
    return locale === 'nl' ? '1 foto' : '1 photo';
  }
  if (kindsKey === 'video') {
    return locale === 'nl' ? '1 video (MP4/MOV)' : '1 video (MP4/MOV)';
  }
  if (kindsKey === 'document') {
    return '1 PDF';
  }
  if (kindsKey === 'image,video') {
    return locale === 'nl' ? '1 foto of video' : '1 photo or video';
  }
  return locale === 'nl' ? '1 foto, video of PDF' : '1 photo, video, or PDF';
}

export function getIncompatibleMediaMessage(rule: MediaRule, locale: Locale): string {
  const kindsKey = rule.allowedKinds.join(',');
  if (kindsKey === 'image') {
    return locale === 'nl'
      ? 'Dit berichttype ondersteunt enkel foto’s (JPG/PNG/WEBP).'
      : 'This post type only accepts photos (JPG/PNG/WEBP).';
  }
  if (kindsKey === 'video') {
    return locale === 'nl'
      ? 'Dit berichttype vereist een MP4- of MOV-video.'
      : 'This post type requires an MP4 or MOV video.';
  }
  if (kindsKey === 'document') {
    return locale === 'nl'
      ? 'Dit berichttype vereist een .pdf document.'
      : 'This post type requires a .pdf document.';
  }
  if (kindsKey === 'image,video') {
    return locale === 'nl'
      ? 'Dit berichttype ondersteunt enkel 1 foto of video (geen PDF).'
      : 'This post type only accepts 1 photo or video (no PDF).';
  }
  return locale === 'nl'
    ? 'Dit bestandstype wordt hier niet ondersteund.'
    : 'This file type is not supported here.';
}
