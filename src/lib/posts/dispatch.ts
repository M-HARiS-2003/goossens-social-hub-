import { getMediaRule, isMediaKindAllowed } from '@/lib/media-rules';
import {
  isBufferConfigured,
  publishViaBuffer,
  resolveChannelIdMap,
} from '@/lib/publishers/buffer';
import type { MediaAssetInput, Platform, PlatformPostType } from '@/lib/publishers/types';
import { getSupabaseAdmin } from '@/lib/supabase/server';

export interface StoredSlide {
  url: string;
  filename?: string;
  altText?: string;
  thumbnailUrl?: string;
}

export interface StoredPlatformTarget {
  platform: Platform;
  postType: PlatformPostType;
  caption: string;
  extra?: string;
  altText?: string;
  mediaType?: 'none' | 'image' | 'carousel' | 'video' | 'document';
  mediaUrls?: string[];
  slides?: StoredSlide[];
  documentTitle?: string;
  thumbnailUrl?: string;
}

export interface SocialPostRow {
  id: string;
  title: string;
  media_type: 'none' | 'image' | 'carousel' | 'video' | 'document';
  media_urls: string[];
  media_label: string | null;
  platforms: StoredPlatformTarget[];
  status: 'draft' | 'scheduled' | 'publishing' | 'published' | 'partial' | 'failed';
  scheduled_at: string | null;
  published_at: string | null;
  external_post_ids: Record<string, string>;
  error_log: Record<string, string>;
  created_at: string;
  updated_at: string;
}

function findFallbackThumbnailUrl(row: SocialPostRow): string | undefined {
  for (const target of row.platforms) {
    if (target.mediaType === 'image' || target.mediaType === 'carousel') {
      const slideUrl = target.slides?.[0]?.url;
      if (slideUrl && slideUrl.startsWith('https://')) return slideUrl;
      const mediaUrl = target.mediaUrls?.[0];
      if (mediaUrl && mediaUrl.startsWith('https://')) return mediaUrl;
    }
  }
  return undefined;
}

function buildMediaInputsForTarget(
  target: StoredPlatformTarget,
  fallbackType: SocialPostRow['media_type'],
  fallbackUrls: string[],
  fallbackLabel: string | null,
  fallbackThumbnailUrl?: string
): MediaAssetInput[] {
  const effectiveType = target.mediaType ?? fallbackType;
  if (effectiveType === 'none') return [];

  const assetType: MediaAssetInput['type'] =
    effectiveType === 'video'
      ? 'video'
      : effectiveType === 'document'
      ? 'document'
      : 'image';

  const rule = getMediaRule(target.platform, target.postType);

  if (target.slides && target.slides.length > 0) {
    return target.slides
      .filter((s) => Boolean(s.url))
      .map((s) => ({
        type: assetType,
        url: s.url,
        filename:
          assetType === 'document'
            ? target.documentTitle?.trim() || s.filename || 'Document.pdf'
            : s.filename,
        altText: s.altText,
        ...(assetType === 'document'
          ? { thumbnailUrl: s.thumbnailUrl || target.thumbnailUrl || fallbackThumbnailUrl }
          : {}),
      }))
      .filter((item) => isMediaKindAllowed(rule, item.type))
      .slice(0, rule.maxItems);
  }

  const urls = target.mediaUrls && target.mediaUrls.length > 0 ? target.mediaUrls : fallbackUrls;
  if (!urls || urls.length === 0) return [];

  return urls
    .map((url) => ({
      type: assetType,
      url,
      filename:
        assetType === 'document'
          ? target.documentTitle?.trim() || fallbackLabel || 'Document.pdf'
          : fallbackLabel || undefined,
      altText: target.altText,
      ...(assetType === 'document'
        ? { thumbnailUrl: target.thumbnailUrl || fallbackThumbnailUrl }
        : {}),
    }))
    .filter((item) => isMediaKindAllowed(rule, item.type))
    .slice(0, rule.maxItems);
}

export async function dispatchPostRow(
  row: SocialPostRow,
  onlyFailed = false
): Promise<{
  updated: SocialPostRow;
  results: Array<{ platform: Platform; success: boolean; externalPostId?: string; errorMessage?: string }>;
}> {
  const supabase = getSupabaseAdmin();
  const existingIds = { ...(row.external_post_ids || {}) };
  const existingErrors: Record<string, string> = {};

  if (!isBufferConfigured()) {
    const updatedRow: SocialPostRow = {
      ...row,
      status: 'failed',
      error_log: { system: 'BUFFER_API_KEY is not configured in .env.local.' },
    };
    await supabase
      .from('social_posts')
      .update({
        status: 'failed',
        error_log: updatedRow.error_log,
        updated_at: new Date().toISOString(),
      })
      .eq('id', row.id);
    return { updated: updatedRow, results: [] };
  }

  const channelMap = await resolveChannelIdMap();
  const fallbackThumbnailUrl = findFallbackThumbnailUrl(row);
  const results: Array<{
    platform: Platform;
    success: boolean;
    externalPostId?: string;
    errorMessage?: string;
  }> = [];

  for (const target of row.platforms) {
    if (onlyFailed && existingIds[target.platform]) {
      continue;
    }

    const mediaInputs = buildMediaInputsForTarget(
      target,
      row.media_type,
      row.media_urls,
      row.media_label,
      fallbackThumbnailUrl
    );

    const res = await publishViaBuffer({
      postId: row.id,
      platform: target.platform,
      channelId: channelMap[target.platform] || '',
      postType: target.postType,
      caption: target.caption,
      firstComment: target.platform !== 'instagram' ? target.extra : undefined,
      hashtags: target.platform === 'instagram' ? target.extra : undefined,
      altText: target.altText,
      media: mediaInputs,
    });

    results.push({
      platform: target.platform,
      success: res.success,
      externalPostId: res.externalPostId,
      errorMessage: res.errorMessage,
    });

    if (res.success && res.externalPostId) {
      existingIds[target.platform] = res.externalPostId;
    } else if (res.errorMessage) {
      existingErrors[target.platform] = res.errorMessage;
    }
  }

  const totalCount = row.platforms.length;
  const okCount = row.platforms.filter((p) => Boolean(existingIds[p.platform])).length;
  const finalStatus: SocialPostRow['status'] =
    okCount === totalCount ? 'published' : okCount > 0 ? 'partial' : 'failed';

  const nowIso = new Date().toISOString();
  const { data: saved, error } = await supabase
    .from('social_posts')
    .update({
      status: finalStatus,
      external_post_ids: existingIds,
      error_log: existingErrors,
      published_at: okCount > 0 ? nowIso : row.published_at,
      updated_at: nowIso,
    })
    .eq('id', row.id)
    .select('*')
    .single();

  if (error || !saved) {
    throw new Error(error?.message || 'Failed to update social_posts status');
  }

  return {
    updated: saved as SocialPostRow,
    results,
  };
}
