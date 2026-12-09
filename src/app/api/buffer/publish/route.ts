import { NextResponse } from 'next/server';
import {
  isBufferConfigured,
  publishViaBuffer,
  resolveChannelIdMap,
} from '@/lib/publishers/buffer';
import type { MediaAssetInput, Platform, PlatformPostType, PublishResult } from '@/lib/publishers/types';

interface PlatformDispatchRequest {
  platform: Platform;
  postType: PlatformPostType;
  caption: string;
  firstComment?: string;
  hashtags?: string;
  altText?: string;
}

interface PublishRequestBody {
  postId: string;
  scheduledAtIso?: string;
  targets: PlatformDispatchRequest[];
  media?: MediaAssetInput[];
}

export async function POST(request: Request) {
  if (!isBufferConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        error:
          'Buffer API is not connected yet. Add BUFFER_API_KEY in .env.local to enable live publishing.',
      },
      { status: 503 }
    );
  }

  let body: PublishRequestBody;
  try {
    body = (await request.json()) as PublishRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!body.targets || body.targets.length === 0) {
    return NextResponse.json({ error: 'Select at least one target platform.' }, { status: 400 });
  }

  const channelMap = await resolveChannelIdMap();

  const results: PublishResult[] = [];
  for (const target of body.targets) {
    const result = await publishViaBuffer({
      postId: body.postId,
      platform: target.platform,
      channelId: channelMap[target.platform] || '',
      postType: target.postType,
      caption: target.caption,
      firstComment: target.firstComment,
      hashtags: target.hashtags,
      altText: target.altText,
      scheduledAtIso: body.scheduledAtIso,
      media: body.media || [],
    });

    results.push(result);
  }

  const allSucceeded = results.every((r) => r.success);
  return NextResponse.json(
    {
      configured: true,
      allSucceeded,
      results,
    },
    { status: allSucceeded ? 200 : 207 }
  );
}
