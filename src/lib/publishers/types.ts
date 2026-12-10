export type Platform = 'linkedin' | 'facebook' | 'instagram';

export type LinkedInPostType = 'standard' | 'document' | 'video';
export type FacebookPostType = 'post' | 'reel' | 'album';
export type InstagramPostType = 'post' | 'reel' | 'carousel' | 'story';

export type PlatformPostType = LinkedInPostType | FacebookPostType | InstagramPostType;

export interface MediaAssetInput {
  type: 'image' | 'video' | 'document';
  url?: string;
  bufferAssetId?: string;
  filename?: string;
  altText?: string;
  thumbnailUrl?: string;
}

export interface PublishPayload {
  postId: string;
  platform: Platform;
  channelId: string;
  postType: PlatformPostType;
  caption: string;
  media: MediaAssetInput[];
  firstComment?: string;
  hashtags?: string;
  altText?: string;
  scheduledAtIso?: string;
}

export interface PublishResult {
  success: boolean;
  platform: Platform;
  externalPostId?: string;
  externalPostUrl?: string;
  errorMessage?: string;
  authExpired?: boolean;
}

export interface BufferChannelInfo {
  id: string;
  name: string;
  displayName?: string | null;
  service: string;
  isDisconnected?: boolean;
  externalLink?: string | null;
  organizationId: string;
  organizationName: string;
}

export interface ChannelHealth {
  platform: Platform;
  connected: boolean;
  channelId?: string;
  accountName?: string;
  reason?: string;
}

export interface PostMetricItem {
  type: string;
  name: string;
  value: number;
  unit: 'count' | 'percentage' | string;
}

export interface PostAnalyticsItem {
  id: string;
  channelId: string;
  platform: Platform | string;
  text: string;
  dueAt: string | null;
  metricsUpdatedAt: string | null;
  impressions: number | null;
  reactions: number | null;
  comments: number | null;
  shares: number | null;
  clicks: number | null;
  engagementRate: number | null;
  rawMetrics: PostMetricItem[];
}

export interface SocialPublisherAdapter {
  readonly name: 'buffer' | 'direct';
  isConfigured(): boolean;
  discoverChannels(): Promise<BufferChannelInfo[]>;
  checkChannelHealth(platform: Platform, channelId: string): Promise<ChannelHealth>;
  publishPost(payload: PublishPayload): Promise<PublishResult>;
}
