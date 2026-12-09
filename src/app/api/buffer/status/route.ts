import { NextResponse } from 'next/server';
import { fetchBufferChannels, isBufferConfigured } from '@/lib/publishers/buffer';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isBufferConfigured()) {
    return NextResponse.json({
      configured: false,
      channels: [],
      envConfigured: {
        linkedin: Boolean(process.env.BUFFER_LINKEDIN_CHANNEL_ID),
        facebook: Boolean(process.env.BUFFER_FACEBOOK_CHANNEL_ID),
        instagram: Boolean(process.env.BUFFER_INSTAGRAM_CHANNEL_ID),
      },
    });
  }

  try {
    const channels = await fetchBufferChannels();
    return NextResponse.json({
      configured: true,
      channels,
      envConfigured: {
        linkedin: Boolean(process.env.BUFFER_LINKEDIN_CHANNEL_ID),
        facebook: Boolean(process.env.BUFFER_FACEBOOK_CHANNEL_ID),
        instagram: Boolean(process.env.BUFFER_INSTAGRAM_CHANNEL_ID),
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        configured: true,
        channels: [],
        error: err instanceof Error ? err.message : 'Failed to reach Buffer API',
      },
      { status: 502 }
    );
  }
}
