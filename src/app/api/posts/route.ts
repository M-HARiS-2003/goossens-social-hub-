import { NextResponse } from 'next/server';
import { dispatchPostRow, type SocialPostRow, type StoredPlatformTarget } from '@/lib/posts/dispatch';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

interface CreatePostBody {
  title: string;
  mediaType: 'none' | 'image' | 'carousel' | 'video' | 'document';
  mediaUrls: string[];
  mediaLabel: string;
  platforms: StoredPlatformTarget[];
  mode: 'draft' | 'schedule' | 'now';
  scheduledAt: string | null;
}

function mapPostRow(row: SocialPostRow) {
  return {
    id: row.id,
    title: row.title,
    scheduledAt: row.scheduled_at,
    status: row.status === 'publishing' ? 'scheduled' : row.status,
    platforms: row.platforms || [],
    mediaLabel: row.media_label || 'Text only',
    mediaUrls: row.media_urls || [],
    externalPostIds: row.external_post_ids || {},
    errorLog: row.error_log || {},
    createdAt: row.created_at,
  };
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ configured: false, posts: [] });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('social_posts')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ configured: true, posts: [], error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      configured: true,
      posts: ((data || []) as SocialPostRow[]).map(mapPostRow),
    });
  } catch (err) {
    return NextResponse.json(
      { configured: true, posts: [], error: err instanceof Error ? err.message : 'Supabase error' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        error:
          'Supabase is not configured yet. Add SUPABASE_SERVICE_ROLE_KEY in .env.local.',
      },
      { status: 503 }
    );
  }

  let body: CreatePostBody;
  try {
    body = (await request.json()) as CreatePostBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (!body.platforms || body.platforms.length === 0) {
    return NextResponse.json({ error: 'Select at least one platform.' }, { status: 400 });
  }

  const initialStatus: SocialPostRow['status'] =
    body.mode === 'draft' ? 'draft' : body.mode === 'now' ? 'publishing' : 'scheduled';

  try {
    const supabase = getSupabaseAdmin();
    const { data: inserted, error: insertError } = await supabase
      .from('social_posts')
      .insert({
        title: body.title || 'Goossens bericht',
        media_type: body.mediaType || 'none',
        media_urls: body.mediaUrls || [],
        media_label: body.mediaLabel || null,
        platforms: body.platforms,
        status: initialStatus,
        scheduled_at: body.scheduledAt,
      })
      .select('*')
      .single();

    if (insertError || !inserted) {
      return NextResponse.json(
        { error: insertError?.message || 'Failed to save post to Supabase.' },
        { status: 500 }
      );
    }

    let row = inserted as SocialPostRow;
    let results: Array<{
      platform: string;
      success: boolean;
      externalPostId?: string;
      errorMessage?: string;
    }> = [];

    if (body.mode === 'now') {
      const dispatched = await dispatchPostRow(row, false);
      row = dispatched.updated;
      results = dispatched.results;
    }

    return NextResponse.json(
      {
        configured: true,
        post: mapPostRow(row),
        results,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create post' },
      { status: 500 }
    );
  }
}
