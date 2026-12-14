import { NextResponse } from 'next/server';
import {
  getSupabaseAdmin,
  isSupabaseConfigured,
  MEDIA_BUCKET,
} from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const MAX_QR_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB max per mobile photo
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

interface UploadPresignBody {
  filename?: string;
  mimeType?: string;
  fileSizeBytes?: number;
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        error: 'Photo storage is not configured in this environment.',
      },
      { status: 503 }
    );
  }

  let body: UploadPresignBody;
  try {
    body = (await request.json()) as UploadPresignBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const rawName = String(body.filename || '').trim();
  const mimeType = String(body.mimeType || '').trim().toLowerCase();
  if (!rawName) {
    return NextResponse.json({ error: 'Missing filename.' }, { status: 400 });
  }
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return NextResponse.json(
      { error: 'Only JPEG, PNG, and WEBP photos are allowed.' },
      { status: 400 }
    );
  }
  if (typeof body.fileSizeBytes === 'number' && body.fileSizeBytes > MAX_QR_PHOTO_BYTES) {
    return NextResponse.json(
      { error: 'Photo exceeds maximum size of 5 MB.' },
      { status: 413 }
    );
  }

  const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `qr-uploads/${Date.now()}-${safeName}`;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.storage
      .from(MEDIA_BUCKET)
      .createSignedUploadUrl(storagePath);

    if (error || !data?.signedUrl) {
      return NextResponse.json(
        { error: error?.message || 'Failed to prepare photo upload.' },
        { status: 500 }
      );
    }

    const { data: pub } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(storagePath);
    return NextResponse.json({
      signedUrl: data.signedUrl,
      publicUrl: pub.publicUrl,
      storagePath,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to prepare photo upload.' },
      { status: 500 }
    );
  }
}
