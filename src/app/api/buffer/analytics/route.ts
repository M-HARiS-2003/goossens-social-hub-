import { NextResponse } from 'next/server';
import {
  fetchBufferAnalytics,
  fetchBufferChannels,
  isBufferConfigured,
} from '@/lib/publishers/buffer';
import type { Platform } from '@/lib/publishers/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isBufferConfigured()) {
    // Never return bogus/mock analytics when Buffer is not connected.
    return NextResponse.json({
      configured: false,
      posts: [],
    });
  }

  try {
    const channels = await fetchBufferChannels();
    const orgId =
      process.env.BUFFER_ORGANIZATION_ID || channels[0]?.organizationId || '';

    const channelMap: Record<string, Platform | string> = {};
    for (const ch of channels) {
      const svc = ch.service.toLowerCase();
      if (svc.includes('linkedin')) channelMap[ch.id] = 'linkedin';
      else if (svc.includes('facebook')) channelMap[ch.id] = 'facebook';
      else if (svc.includes('instagram')) channelMap[ch.id] = 'instagram';
      else channelMap[ch.id] = svc;
    }

    const posts = await fetchBufferAnalytics(orgId, channelMap);
    return NextResponse.json({
      configured: true,
      organizationId: orgId,
      posts,
    });
  } catch (err) {
    return NextResponse.json(
      {
        configured: true,
        posts: [],
        error: err instanceof Error ? err.message : 'Failed to load Buffer analytics.',
      },
      { status: 502 }
    );
  }
}
