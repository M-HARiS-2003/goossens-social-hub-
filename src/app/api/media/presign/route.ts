import { NextResponse } from 'next/server';
import {
  getSupabaseAdmin,
  isSupabaseConfigured,
  MEDIA_BUCKET,
} from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const MAX_SUPABASE_FREE_BYTES = 50 * 1024 * 1024; // 50 MB

interface PresignRequestBody {
  filename?: string;
  mimeType?: string;
  fileSizeBytes?: number;
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        error: 'Supabase is not configured yet.',
      },
      { status: 503 }
    );
  }

  let body: PresignRequestBody;
  try {
    body = (await request.json()) as PresignRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const rawName = String(body.filename || '').trim();
  if (!rawName) {
    return NextResponse.json({ error: 'Missing filename.' }, { status: 400 });
  }

  if (typeof body.fileSizeBytes === 'number' && body.fileSizeBytes > MAX_SUPABASE_FREE_BYTES) {
    return NextResponse.json(
      { error: 'Maximum file size on Supabase Free is 50 MB.' },
      { status: 413 }
    );
  }

  const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `uploads/${Date.now()}-${safeName}`;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.storage
      .from(MEDIA_BUCKET)
      .createSignedUploadUrl(storagePath);

    if (error || !data?.signedUrl) {
      return NextResponse.json(
        { error: error?.message || 'Failed to create signed upload URL.' },
        { status: 500 }
      );
    }

    const { data: pub } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(storagePath);

    return NextResponse.json({
      signedUrl: data.signedUrl,
      token: data.token,
      storagePath,
      publicUrl: pub.publicUrl,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Presign failed.' },
      { status: 500 }
    );
  }
}
