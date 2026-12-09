import { NextResponse } from 'next/server';
import { dispatchPostRow, type SocialPostRow } from '@/lib/posts/dispatch';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Supabase not configured.' }, { status: 503 });
  }

  const { id } = await context.params;
  let onlyFailed = false;
  try {
    const body = (await request.json()) as { onlyFailed?: boolean };
    onlyFailed = Boolean(body?.onlyFailed);
  } catch {
    onlyFailed = false;
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: row, error } = await supabase
      .from('social_posts')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !row) {
      return NextResponse.json({ error: 'Post not found.' }, { status: 404 });
    }

    const { updated, results } = await dispatchPostRow(row as SocialPostRow, onlyFailed);
    return NextResponse.json({ post: updated, results });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Dispatch failed' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Supabase not configured.' }, { status: 503 });
  }

  const { id } = await context.params;
  let scheduledAt = '';
  try {
    const body = (await request.json()) as { scheduledAt?: string };
    scheduledAt = String(body?.scheduledAt || '').trim();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (!scheduledAt || Number.isNaN(Date.parse(scheduledAt))) {
    return NextResponse.json({ error: 'Invalid scheduledAt timestamp.' }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: existing, error: fetchErr } = await supabase
      .from('social_posts')
      .select('id, status')
      .eq('id', id)
      .single();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: 'Post not found.' }, { status: 404 });
    }

    const nextStatus =
      existing.status === 'published' ? 'published' : 'scheduled';

    const { data: updated, error } = await supabase
      .from('social_posts')
      .update({
        scheduled_at: scheduledAt,
        status: nextStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error || !updated) {
      return NextResponse.json({ error: error?.message || 'Update failed.' }, { status: 500 });
    }

    return NextResponse.json({ post: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Update failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Supabase not configured.' }, { status: 503 });
  }

  const { id } = await context.params;
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('social_posts').delete().eq('id', id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Delete failed' },
      { status: 500 }
    );
  }
}
