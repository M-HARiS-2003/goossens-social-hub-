import type {
  BufferChannelInfo,
  ChannelHealth,
  Platform,
  PostAnalyticsItem,
  PostMetricItem,
  PublishPayload,
  PublishResult,
  SocialPublisherAdapter,
} from './types';

const BUFFER_GRAPHQL_ENDPOINT = 'https://api.buffer.com';
const FALLBACK_DOCUMENT_THUMBNAIL_URL =
  'https://goossens-social-hub.vercel.app/brand/goossens-icon.jpg';

function resolveDefaultDocumentThumbnailUrl(): string {
  const explicit = (process.env.DOCUMENT_THUMBNAIL_URL || '').trim();
  if (explicit.startsWith('https://')) return explicit;

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || '').trim().replace(/\/$/, '');
  if (appUrl.startsWith('https://') && !appUrl.includes('localhost')) {
    return `${appUrl}/brand/goossens-icon.jpg`;
  }

  const vercelProd = (process.env.VERCEL_PROJECT_PRODUCTION_URL || '').trim();
  if (vercelProd && !vercelProd.includes('localhost')) {
    return `https://${vercelProd}/brand/goossens-icon.jpg`;
  }

  return FALLBACK_DOCUMENT_THUMBNAIL_URL;
}

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

function getBufferApiKey(): string {
  return (process.env.BUFFER_API_KEY || '').trim();
}

export function isBufferConfigured(): boolean {
  return getBufferApiKey().length > 0;
}

async function bufferGraphQL<T>(
  query: string,
  variables: Record<string, unknown> = {},
  timeoutMs = 20000
): Promise<T> {
  const apiKey = getBufferApiKey();
  if (!apiKey) {
    throw new Error('BUFFER_API_KEY is not configured.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(BUFFER_GRAPHQL_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
      cache: 'no-store',
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Buffer HTTP ${res.status}: ${text.slice(0, 240)}`);
    }

    const json = (await res.json()) as GraphQLResponse<T>;
    if (json.errors && json.errors.length > 0) {
      throw new Error(json.errors.map((e) => e.message).join(' | '));
    }
    if (!json.data) {
      throw new Error('Empty GraphQL response from Buffer.');
    }
    return json.data;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchBufferChannels(): Promise<BufferChannelInfo[]> {
  const acctQuery = `
    query GetOrganizations {
      account {
        id
        organizations {
          id
          name
        }
      }
    }
  `;

  const acctData = await bufferGraphQL<{
    account: {
      id: string;
      organizations: Array<{ id: string; name: string }>;
    };
  }>(acctQuery);

  const channelsQuery = `
    query GetChannels($input: ChannelsInput!) {
      channels(input: $input) {
        id
        name
        displayName
        service
        isDisconnected
        externalLink
      }
    }
  `;

  const flat: BufferChannelInfo[] = [];
  for (const org of acctData.account?.organizations || []) {
    const chData = await bufferGraphQL<{
      channels: Array<{
        id: string;
        name: string;
        displayName?: string | null;
        service: string;
        isDisconnected?: boolean;
        externalLink?: string | null;
      }>;
    }>(channelsQuery, { input: { organizationId: org.id } });

    for (const ch of chData.channels || []) {
      flat.push({
        id: ch.id,
        name: ch.displayName || ch.name,
        displayName: ch.displayName,
        service: ch.service,
        isDisconnected: ch.isDisconnected,
        externalLink: ch.externalLink,
        organizationId: org.id,
        organizationName: org.name,
      });
    }
  }
  return flat;
}

function buildPlatformMetadata(payload: PublishPayload): Record<string, unknown> {
  if (payload.platform === 'instagram') {
    const igType =
      payload.postType === 'reel'
        ? 'reel'
        : payload.postType === 'story'
        ? 'story'
        : 'post';

    return {
      instagram: {
        type: igType,
        shouldShareToFeed: igType !== 'story',
      },
    };
  }

  if (payload.platform === 'facebook') {
    const fbType = payload.postType === 'reel' ? 'reel' : 'post';
    return {
      facebook: {
        type: fbType,
      },
    };
  }

  // LinkedIn: Free plan does not allow paid firstComment metadata; extra text is appended to caption.
  return {};
}

export async function resolveChannelIdMap(): Promise<Record<Platform, string>> {
  const map: Record<Platform, string> = {
    linkedin: (process.env.BUFFER_LINKEDIN_CHANNEL_ID || '').trim(),
    facebook: (process.env.BUFFER_FACEBOOK_CHANNEL_ID || '').trim(),
    instagram: (process.env.BUFFER_INSTAGRAM_CHANNEL_ID || '').trim(),
  };

  if (map.linkedin && map.facebook && map.instagram) {
    return map;
  }

  try {
    const discovered = await fetchBufferChannels();
    for (const p of ['linkedin', 'facebook', 'instagram'] as Platform[]) {
      if (!map[p]) {
        const hit = discovered.find((c) => c.service.toLowerCase().includes(p));
        if (hit) map[p] = hit.id;
      }
    }
  } catch {
    // Return env map if discovery fails
  }

  return map;
}

export async function publishViaBuffer(payload: PublishPayload): Promise<PublishResult> {
  if (!isBufferConfigured()) {
    return {
      success: false,
      platform: payload.platform,
      errorMessage: 'BUFFER_API_KEY is missing in .env.local.',
    };
  }

  if (!payload.channelId) {
    return {
      success: false,
      platform: payload.platform,
      errorMessage: `No Buffer channel ID configured for ${payload.platform}.`,
    };
  }

  const assets = payload.media
    .filter((m) => Boolean(m.url || m.bufferAssetId))
    .map((m) => {
      if (m.type === 'video') {
        return {
          video: m.bufferAssetId ? { id: m.bufferAssetId } : { url: m.url },
        };
      }
      if (m.type === 'document') {
        const docTitle = (m.filename || 'Document.pdf').trim() || 'Document.pdf';
        const thumb =
          m.thumbnailUrl && m.thumbnailUrl.startsWith('https://')
            ? m.thumbnailUrl
            : resolveDefaultDocumentThumbnailUrl();
        return {
          document: m.bufferAssetId
            ? { id: m.bufferAssetId, title: docTitle }
            : { url: m.url, title: docTitle, thumbnailUrl: thumb },
        };
      }
      const slideAlt = (m.altText || payload.altText || '').trim();
      return {
        image: m.bufferAssetId
          ? { id: m.bufferAssetId }
          : {
              url: m.url,
              ...(slideAlt ? { metadata: { altText: slideAlt } } : {}),
            },
      };
    });

  let combinedText = payload.caption.trim();
  if (payload.platform === 'instagram' && payload.hashtags?.trim()) {
    combinedText = `${combinedText}\n\n${payload.hashtags.trim()}`;
  } else if (payload.platform !== 'instagram' && payload.firstComment?.trim()) {
    combinedText = `${combinedText}\n\n${payload.firstComment.trim()}`;
  }

  const metadata = buildPlatformMetadata(payload);
  const input: Record<string, unknown> = {
    channelId: payload.channelId,
    text: combinedText,
    assets,
    needsApproval: false,
    schedulingType: 'automatic',
    mode: payload.scheduledAtIso ? 'customScheduled' : 'shareNow',
  };

  if (payload.scheduledAtIso) {
    input.dueAt = payload.scheduledAtIso;
  }
  if (Object.keys(metadata).length > 0) {
    input.metadata = metadata;
  }

  const mutation = `
    mutation CreateSocialPost($input: CreatePostInput!) {
      createPost(input: $input) {
        ... on PostActionSuccess {
          post {
            id
            text
            status
          }
        }
        ... on MutationError {
          message
        }
      }
    }
  `;

  try {
    const data = await bufferGraphQL<{
      createPost: {
        post?: { id: string; text?: string; status?: string };
        message?: string;
      };
    }>(mutation, { input });

    if (data.createPost?.post?.id) {
      return {
        success: true,
        platform: payload.platform,
        externalPostId: data.createPost.post.id,
      };
    }

    return {
      success: false,
      platform: payload.platform,
      errorMessage: data.createPost?.message || 'Buffer rejected the post.',
    };
  } catch (err) {
    return {
      success: false,
      platform: payload.platform,
      errorMessage: err instanceof Error ? err.message : 'Unknown Buffer API error',
    };
  }
}

function readMetric(metrics: PostMetricItem[], ...types: string[]): number | null {
  for (const t of types) {
    const hit = metrics.find((m) => m.type?.toLowerCase() === t.toLowerCase());
    if (hit && typeof hit.value === 'number' && !Number.isNaN(hit.value)) {
      return hit.value;
    }
  }
  return null;
}

export async function fetchBufferAnalytics(
  organizationId: string,
  channelMap: Record<string, Platform | string>
): Promise<PostAnalyticsItem[]> {
  const channelIds = Object.keys(channelMap).filter(Boolean);
  if (!organizationId || channelIds.length === 0) {
    return [];
  }

  const query = `
    query FetchSentPostMetrics($orgId: OrganizationId!, $channelIds: [ChannelId!]) {
      posts(
        first: 30
        input: {
          organizationId: $orgId
          filter: { status: [sent], channelIds: $channelIds }
        }
      ) {
        edges {
          node {
            id
            text
            dueAt
            sentAt
            channelId
            metricsUpdatedAt
            metrics {
              type
              name
              value
              unit
            }
          }
        }
      }
    }
  `;

  const data = await bufferGraphQL<{
    posts: {
      edges: Array<{
        node: {
          id: string;
          text?: string;
          dueAt?: string | null;
          sentAt?: string | null;
          channelId: string;
          metricsUpdatedAt?: string | null;
          metrics?: PostMetricItem[];
        };
      }>;
    };
  }>(query, { orgId: organizationId, channelIds });

  return (data.posts?.edges || []).map(({ node }) => {
    const metrics = node.metrics || [];
    return {
      id: node.id,
      channelId: node.channelId,
      platform: channelMap[node.channelId] || 'unknown',
      text: node.text || '',
      dueAt: node.sentAt ?? node.dueAt ?? null,
      metricsUpdatedAt: node.metricsUpdatedAt ?? null,
      impressions: readMetric(metrics, 'impressions', 'reach', 'views'),
      reactions: readMetric(metrics, 'reactions', 'likes'),
      comments: readMetric(metrics, 'comments'),
      shares: readMetric(metrics, 'shares', 'reposts'),
      clicks: readMetric(metrics, 'clicks', 'link_clicks'),
      engagementRate: readMetric(metrics, 'engagementRate', 'engagement_rate'),
      rawMetrics: metrics,
    };
  });
}

export class BufferPublisherAdapter implements SocialPublisherAdapter {
  readonly name = 'buffer' as const;

  isConfigured(): boolean {
    return isBufferConfigured();
  }

  async discoverChannels(): Promise<BufferChannelInfo[]> {
    return fetchBufferChannels();
  }

  async checkChannelHealth(platform: Platform, channelId: string): Promise<ChannelHealth> {
    if (!isBufferConfigured()) {
      return {
        platform,
        connected: false,
        reason: 'BUFFER_API_KEY missing',
      };
    }
    try {
      const channels = await fetchBufferChannels();
      const matched = channels.find(
        (c) => (channelId && c.id === channelId) || c.service.toLowerCase().includes(platform)
      );
      if (!matched) {
        return {
          platform,
          connected: false,
          reason: 'Channel not connected in Buffer',
        };
      }
      return {
        platform,
        connected: true,
        channelId: matched.id,
        accountName: matched.name,
      };
    } catch (err) {
      return {
        platform,
        connected: false,
        reason: err instanceof Error ? err.message : 'Buffer check failed',
      };
    }
  }

  async publishPost(payload: PublishPayload): Promise<PublishResult> {
    return publishViaBuffer(payload);
  }
}
