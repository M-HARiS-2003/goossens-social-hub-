import { NextResponse } from 'next/server';
import { dispatchPostRow, type SocialPostRow } from '@/lib/posts/dispatch';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

function isAuthorizedCron(request: Request): boolean {
  const secret = (process.env.CRON_SECRET || '').trim();
  if (!secret) return true;

  const headerSecret = request.headers.get('x-cron-secret')?.trim();
  const url = new URL(request.url);
  const querySecret = url.searchParams.get('secret')?.trim();
  return headerSecret === secret || querySecret === secret;
}

async function runDueDispatcher(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: 'Unauthorized cron call.' }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ configured: false, processed: 0 });
  }

  const supabase = getSupabaseAdmin();
  const nowIso = new Date().toISOString();

  const { data: dueRows, error } = await supabase
    .from('social_posts')
    .select('*')
    .eq('status', 'scheduled')
    .lte('scheduled_at', nowIso)
    .order('scheduled_at', { ascending: true })
    .limit(10);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const processed: Array<{ id: string; status: string }> = [];
  for (const row of (dueRows || []) as SocialPostRow[]) {
    const { data: claimed } = await supabase
      .from('social_posts')
      .update({ status: 'publishing', updated_at: new Date().toISOString() })
      .eq('id', row.id)
      .eq('status', 'scheduled')
      .select('*')
      .single();

    if (!claimed) continue;

    const { updated } = await dispatchPostRow(claimed as SocialPostRow, false);
    processed.push({ id: updated.id, status: updated.status });
  }

  return NextResponse.json({
    configured: true,
    processed: processed.length,
    items: processed,
  });
}

export async function GET(request: Request) {
  return runDueDispatcher(request);
}

export async function POST(request: Request) {
  return runDueDispatcher(request);
}
